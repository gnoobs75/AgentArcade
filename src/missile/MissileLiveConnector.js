// Agent Command - Live Connector
// Connects to tapper-server.js for real-time Claude Code events

export class MissileLiveConnector {
    constructor(game, ui) {
        this.game = game;
        this.ui = ui;
        this.ws = null;
        this.connected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;

        this.wsUrl = 'ws://localhost:8765/game';
    }

    async connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.wsUrl);

                const timeout = setTimeout(() => {
                    this.ws.close();
                    reject(new Error('Connection timeout'));
                }, 3000);

                this.ws.onopen = () => {
                    clearTimeout(timeout);
                    this.connected = true;
                    this.reconnectAttempts = 0;
                    console.log('🎯 Connected to Command Center - LIVE MODE!');
                    resolve(true);
                };

                this.ws.onmessage = (event) => {
                    this.handleMessage(event.data);
                };

                this.ws.onclose = () => {
                    this.connected = false;
                    console.log('🎯 Disconnected from Command Center');
                    this.attemptReconnect();
                };

                this.ws.onerror = (error) => {
                    clearTimeout(timeout);
                    this.connected = false;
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

            switch (event.type) {
                case 'tool_invoked':
                case 'task_started':
                    this.handleToolEvent(event);
                    break;

                case 'history':
                    // Process recent history
                    if (event.events) {
                        event.events.slice(-10).forEach(e => this.handleToolEvent(e));
                    }
                    break;

                case 'achievement_unlocked':
                    this.handleAchievementUnlock(event);
                    break;

                case 'challenge_completed':
                    this.handleChallengeComplete(event);
                    break;

                default:
                    console.log('Unknown event:', event.type);
            }
        } catch (e) {
            console.error('Failed to parse message:', e);
        }
    }

    handleToolEvent(event) {
        const session = event.session || {};
        const task = event.task || {};

        // Build task object for missile with full event data
        const missileTask = {
            id: task.id || `task-${Date.now()}-${Math.random()}`,
            name: task.name || event.tool || 'Unknown Task',
            tool: task.tool || event.tool || 'Unknown',
            icon: task.icon || this.getToolIcon(event.tool),
            project: session.project || task.project || 'Unknown',
            session: session.id,
            details: task.details || '',
            priority: task.priority || 'normal',
            // Include full event data for detailed stats
            metrics: event.metrics || {},
            fileInfo: event.fileInfo || {},
            tool_input: event.tool_input,
            tool_response: event.tool_response,
            sessionMetrics: event.sessionMetrics,
            globalMetrics: event.globalMetrics
        };

        // Queue as incoming missile
        this.game.queueTask(missileTask);

        // Update UI with session metrics if available
        if (event.sessionMetrics && this.ui) {
            this.ui.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
        }

        // Check for git commands and trigger shield effect
        if (missileTask.tool === 'Bash') {
            const command = event.tool_input?.command || '';
            const gitMatch = this.detectGitCommand(command);
            if (gitMatch) {
                this.game.triggerShield(missileTask.project, gitMatch);
                console.log(`🛡️ Shield activated: [${missileTask.project}] git ${gitMatch}`);
            }
        }

        console.log(`🚀 Incoming: [${missileTask.project}] ${missileTask.tool}`);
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
            'AskUserQuestion': '❓'
        };
        return icons[tool] || '📋';
    }

    // Detect git commands and return the type
    detectGitCommand(command) {
        if (!command || typeof command !== 'string') return null;

        const cmd = command.toLowerCase();

        // Check if it's a git command
        if (!cmd.includes('git ') && !cmd.startsWith('git')) return null;

        // Detect specific git operations
        if (cmd.includes('commit')) return 'commit';
        if (cmd.includes('push')) return 'push';
        if (cmd.includes('pull')) return 'pull';
        if (cmd.includes('merge')) return 'merge';
        if (cmd.includes('checkout')) return 'git';
        if (cmd.includes('branch')) return 'git';
        if (cmd.includes('stash')) return 'git';
        if (cmd.includes('rebase')) return 'merge';
        if (cmd.includes('fetch')) return 'pull';
        if (cmd.includes('clone')) return 'git';
        if (cmd.includes('init')) return 'git';
        if (cmd.includes('add')) return 'git';
        if (cmd.includes('status')) return 'git';
        if (cmd.includes('diff')) return 'git';
        if (cmd.includes('log')) return 'git';

        // Generic git command
        return 'git';
    }

    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('🎯 Max reconnection attempts reached');
            return;
        }

        this.reconnectAttempts++;
        console.log(`🎯 Reconnecting... (attempt ${this.reconnectAttempts})`);

        setTimeout(() => {
            this.connect().catch(() => {
                // Will retry
            });
        }, this.reconnectDelay);
    }

    handleAchievementUnlock(event) {
        const achievement = event.achievement || {};
        console.log(`🏆 Achievement Unlocked: ${achievement.name}`);

        // Show notification via UI if available
        if (this.ui && this.ui.gamificationPanel) {
            this.ui.gamificationPanel.showNotification('achievement', achievement);
        }

        // Log to intel panel
        if (this.ui) {
            this.ui.logIntel(`🏆 ACHIEVEMENT: ${achievement.name} - ${achievement.desc || ''}`);
        }

        // Trigger visual celebration effect
        if (this.game) {
            this.game.triggerCelebration('achievement', achievement);
        }
    }

    handleChallengeComplete(event) {
        const challenge = event.challenge || {};
        console.log(`🎯 Challenge Completed: ${challenge.name}`);

        // Show notification via UI if available
        if (this.ui && this.ui.gamificationPanel) {
            this.ui.gamificationPanel.showNotification('challenge', challenge);
        }

        // Log to intel panel
        if (this.ui) {
            this.ui.logIntel(`🎯 CHALLENGE COMPLETE: ${challenge.name} (+${challenge.reward || 0} pts)`);
        }

        // Trigger visual celebration effect
        if (this.game) {
            this.game.triggerCelebration('challenge', challenge);
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
    }
}
