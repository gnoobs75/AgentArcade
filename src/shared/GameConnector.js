// GameConnector - Unified WebSocket connector for all Agent Arcade games
// Handles connection to tapper-server.js and event routing

export class GameConnector {
    constructor(game, options = {}) {
        this.game = game;
        this.ws = null;
        this.connected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
        this.reconnectDelay = options.reconnectDelay || 2000;
        this.wsUrl = options.wsUrl || 'ws://localhost:8765/game';

        // Track sessions
        this.sessions = new Map();

        // Callbacks for specific events
        this.eventCallbacks = {};

        // Metrics cache
        this.lastMetrics = null;
        this.lastScoring = null;
        this.lastAchievements = null;
        this.lastChallenges = null;
    }

    // Register callback for specific event types
    onEvent(eventType, callback) {
        if (!this.eventCallbacks[eventType]) {
            this.eventCallbacks[eventType] = [];
        }
        this.eventCallbacks[eventType].push(callback);
    }

    async connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.wsUrl);

                const timeout = setTimeout(() => {
                    this.ws.close();
                    reject(new Error('Connection timeout'));
                }, 5000);

                this.ws.onopen = () => {
                    clearTimeout(timeout);
                    this.connected = true;
                    this.reconnectAttempts = 0;
                    console.log('🎮 Connected to Agent Arcade server');
                    this.emit('connected');
                    resolve(true);
                };

                this.ws.onmessage = (event) => {
                    this.handleMessage(event.data);
                };

                this.ws.onclose = () => {
                    const wasConnected = this.connected;
                    this.connected = false;
                    console.log('🎮 Disconnected from Agent Arcade server');
                    this.emit('disconnected');
                    if (wasConnected) {
                        this.attemptReconnect();
                    }
                };

                this.ws.onerror = (error) => {
                    clearTimeout(timeout);
                    this.connected = false;
                    this.emit('error', error);
                    reject(error);
                };
            } catch (e) {
                reject(e);
            }
        });
    }

    handleMessage(data) {
        try {
            const event = JSON.parse(data);

            // Store metrics for later access
            if (event.globalMetrics) {
                this.lastMetrics = event.globalMetrics;
            }
            if (event.scoring) {
                this.lastScoring = event.scoring;
            }

            // Route based on event type
            switch (event.type) {
                case 'tool_invoked':
                case 'task_started':
                    this.handleToolEvent(event);
                    break;

                case 'history':
                    if (event.events) {
                        event.events.forEach(e => this.handleToolEvent(e));
                    }
                    break;

                case 'achievement_unlocked':
                    this.handleAchievement(event);
                    break;

                case 'challenge_completed':
                    this.handleChallenge(event);
                    break;

                case 'scoring_update':
                    this.handleScoringUpdate(event);
                    break;

                case 'git_event':
                    this.handleGitEvent(event);
                    break;

                case 'settings':
                    this.emit('settings', event);
                    break;

                default:
                    // Pass through any unknown events
                    this.emit(event.type, event);
            }
        } catch (e) {
            console.error('Failed to parse message:', e);
        }
    }

    handleToolEvent(event) {
        // Extract session info
        const session = event.session || {};
        const sessionId = session.id || 'unknown';
        const project = session.project || session.cwd?.split(/[/\\]/).pop() || 'Unknown';

        // Track session
        this.sessions.set(sessionId, {
            project: project,
            cwd: session.cwd,
            pid: session.pid,
            lastSeen: Date.now()
        });

        // Build task object
        const task = event.task || {
            id: `${sessionId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: event.tool || 'Task',
            tool: event.tool,
            icon: this.getToolIcon(event.tool),
            priority: 'normal'
        };

        // Attach session and project info
        task.session = sessionId;
        task.project = project;
        task.tool = event.tool;
        task.timestamp = event.timestamp || Date.now();

        // Attach full event data for rich info
        task.eventData = event;

        // Pass to game
        if (this.game && this.game.queueTask) {
            this.game.queueTask(task);
        }

        // Update game metrics if available
        if (this.game && this.game.updateMetrics) {
            this.game.updateMetrics(event);
        }

        // Emit tool event
        this.emit('tool', { task, event });
    }

    handleAchievement(event) {
        this.lastAchievements = event.achievements;
        this.emit('achievement', event);

        // Trigger celebration if game supports it
        if (this.game && this.game.triggerCelebration) {
            this.game.triggerCelebration('achievement', event);
        }
    }

    handleChallenge(event) {
        this.lastChallenges = event.challenges;
        this.emit('challenge', event);

        // Trigger celebration if game supports it
        if (this.game && this.game.triggerCelebration) {
            this.game.triggerCelebration('challenge', event);
        }
    }

    handleScoringUpdate(event) {
        this.lastScoring = event.scoring;
        this.emit('scoring', event);

        // Update game score if supported
        if (this.game && event.scoring) {
            this.game.score = event.scoring.score || this.game.score;
        }

        // Check for combo celebration
        if (event.scoring && event.scoring.comboMultiplier >= 3) {
            if (this.game && this.game.triggerCelebration) {
                this.game.triggerCelebration('combo', event.scoring.comboMultiplier);
            }
        }
    }

    handleGitEvent(event) {
        this.emit('git', event);

        // Trigger shield/special effect if game supports it
        if (this.game && this.game.triggerShield) {
            this.game.triggerShield(event.project, event.gitType);
        }
    }

    emit(eventType, data) {
        if (this.eventCallbacks[eventType]) {
            this.eventCallbacks[eventType].forEach(cb => cb(data));
        }
    }

    getToolIcon(tool) {
        const icons = {
            'Read': '📄',
            'Write': '✍️',
            'Edit': '✏️',
            'Grep': '🔍',
            'Glob': '📁',
            'Bash': '💻',
            'Task': '🤖',
            'WebFetch': '🌐',
            'WebSearch': '🔎',
            'TodoWrite': '📋',
            'AskUserQuestion': '❓',
            'NotebookEdit': '📓'
        };
        return icons[tool] || '📋';
    }

    getActiveSessions() {
        const now = Date.now();
        const active = [];
        this.sessions.forEach((info, sessionId) => {
            if (now - info.lastSeen < 120000) { // 2 minutes
                active.push({
                    id: sessionId,
                    ...info
                });
            }
        });
        return active;
    }

    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('🎮 Max reconnection attempts reached');
            this.emit('maxReconnectAttempts');
            return;
        }

        this.reconnectAttempts++;
        console.log(`🎮 Reconnecting... (attempt ${this.reconnectAttempts})`);
        this.emit('reconnecting', this.reconnectAttempts);

        setTimeout(() => {
            this.connect().catch(() => {
                // Will retry via onclose handler
            });
        }, this.reconnectDelay * Math.min(this.reconnectAttempts, 5));
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
    }

    send(data) {
        if (this.ws && this.connected) {
            this.ws.send(JSON.stringify(data));
        }
    }

    // Fetch initial state via HTTP
    async fetchGameState() {
        try {
            const response = await fetch('http://localhost:3001/gamestate');
            if (response.ok) {
                const state = await response.json();
                this.lastMetrics = state.metrics?.global;
                this.lastScoring = state.scoring;
                this.lastAchievements = state.achievements;
                this.lastChallenges = state.challenges;
                return state;
            }
        } catch (e) {
            console.warn('Could not fetch game state:', e);
        }
        return null;
    }

    // Check if server is available
    static async checkServer() {
        try {
            const response = await fetch('http://localhost:3001/stats', {
                method: 'GET',
                signal: AbortSignal.timeout(2000)
            });
            return response.ok;
        } catch (e) {
            return false;
        }
    }
}
