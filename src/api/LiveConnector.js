// Agent Tapper - Live Connector
// Connects to tapper-server.js for real-time Claude Code events

export class LiveConnector {
    constructor(game, ui, dashboard = null) {
        this.game = game;
        this.ui = ui;
        this.dashboard = dashboard;
        this.ws = null;
        this.connected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;

        this.wsUrl = 'ws://localhost:8765/game';

        // Track active sessions
        this.sessions = new Map();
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

                    // Enable live mode - no NPCs!
                    this.game.setLiveMode(true);

                    console.log('🎮 Connected to Tapper server - LIVE MODE enabled!');
                    resolve(true);
                };

                this.ws.onmessage = (event) => {
                    this.handleMessage(event.data);
                };

                this.ws.onclose = () => {
                    this.connected = false;
                    this.game.setLiveMode(false);
                    console.log('🎮 Disconnected from Tapper server');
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
                    if (event.events) {
                        event.events.forEach(e => this.handleToolEvent(e));
                    }
                    break;

                case 'settings':
                    break;

                default:
                    console.log('Unknown event type:', event.type);
            }
        } catch (e) {
            console.error('Failed to parse message:', e);
        }
    }

    handleToolEvent(event) {
        // Extract session info
        const session = event.session || {};
        const sessionId = session.id || 'unknown';
        const project = session.project || 'Unknown Project';

        // Track this session
        this.sessions.set(sessionId, {
            project: project,
            cwd: session.cwd,
            pid: session.pid,
            lastSeen: Date.now()
        });

        // Build task with full session info
        const task = event.task || {
            id: `${sessionId}-${Date.now()}`,
            name: event.tool || 'Task',
            icon: this.getToolIcon(event.tool),
            priority: 'normal'
        };

        // Attach session info to task
        task.session = sessionId;
        task.project = project;

        // Queue the task in the game
        this.game.queueTask(task);

        // Update Dashboard with full event data
        if (this.dashboard) {
            this.dashboard.trackTool(event);
        }

        // Update UI with session info
        if (this.ui) {
            this.ui.showNotification(`[${project}] ${task.icon} ${task.name}`, 'info');
        }

        console.log(`📨 [${project}] ${task.icon} ${task.name}`);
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

    getActiveSessions() {
        const now = Date.now();
        const active = [];
        this.sessions.forEach((info, sessionId) => {
            // Consider session active if seen in last 2 minutes
            if (now - info.lastSeen < 120000) {
                active.push({
                    id: sessionId,
                    project: info.project,
                    cwd: info.cwd,
                    lastSeen: info.lastSeen
                });
            }
        });
        return active;
    }

    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('🎮 Max reconnection attempts reached');
            return;
        }

        this.reconnectAttempts++;
        console.log(`🎮 Reconnecting... (attempt ${this.reconnectAttempts})`);

        setTimeout(() => {
            this.connect().catch(() => {
                // Will retry via onclose handler
            });
        }, this.reconnectDelay);
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
        this.game.setLiveMode(false);
    }

    send(data) {
        if (this.ws && this.connected) {
            this.ws.send(JSON.stringify(data));
        }
    }
}
