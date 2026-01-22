// Agent Tapper - Agent Connector
// Connects to Claude Code or other agent systems to visualize real tasks

export class AgentConnector {
    constructor(game) {
        this.game = game;
        this.connected = false;
        this.websocket = null;
        this.eventSource = null;
        this.pollingInterval = null;

        // Connection configuration
        this.config = {
            wsUrl: 'ws://localhost:8765/agent-events',
            sseUrl: 'http://localhost:8765/agent-stream',
            restUrl: 'http://localhost:8765/agent-status',
            pollInterval: 1000
        };

        // Event queue for batching
        this.eventQueue = [];
    }

    async connect() {
        // Try different connection methods
        try {
            // 1. Try WebSocket first (real-time)
            if (await this.tryWebSocket()) {
                return true;
            }

            // 2. Try Server-Sent Events
            if (await this.trySSE()) {
                return true;
            }

            // 3. Fall back to REST polling
            if (await this.tryPolling()) {
                return true;
            }

            throw new Error('No connection method available');
        } catch (error) {
            console.error('Agent connection failed:', error);
            throw error;
        }
    }

    async tryWebSocket() {
        return new Promise((resolve) => {
            try {
                this.websocket = new WebSocket(this.config.wsUrl);

                const timeout = setTimeout(() => {
                    this.websocket.close();
                    resolve(false);
                }, 3000);

                this.websocket.onopen = () => {
                    clearTimeout(timeout);
                    this.connected = true;
                    this.setupWebSocketHandlers();
                    console.log('Connected via WebSocket');
                    resolve(true);
                };

                this.websocket.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                };
            } catch (e) {
                resolve(false);
            }
        });
    }

    setupWebSocketHandlers() {
        this.websocket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleAgentEvent(data);
            } catch (e) {
                console.error('WebSocket message parse error:', e);
            }
        };

        this.websocket.onclose = () => {
            this.connected = false;
            console.log('WebSocket disconnected');
            // Attempt reconnection
            setTimeout(() => this.connect(), 5000);
        };
    }

    async trySSE() {
        return new Promise((resolve) => {
            try {
                this.eventSource = new EventSource(this.config.sseUrl);

                const timeout = setTimeout(() => {
                    this.eventSource.close();
                    resolve(false);
                }, 3000);

                this.eventSource.onopen = () => {
                    clearTimeout(timeout);
                    this.connected = true;
                    console.log('Connected via SSE');
                    resolve(true);
                };

                this.eventSource.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handleAgentEvent(data);
                    } catch (e) {
                        console.error('SSE message parse error:', e);
                    }
                };

                this.eventSource.onerror = () => {
                    clearTimeout(timeout);
                    resolve(false);
                };
            } catch (e) {
                resolve(false);
            }
        });
    }

    async tryPolling() {
        try {
            const response = await fetch(this.config.restUrl);
            if (response.ok) {
                this.connected = true;
                this.startPolling();
                console.log('Connected via REST polling');
                return true;
            }
        } catch (e) {
            // Server not available
        }
        return false;
    }

    startPolling() {
        this.pollingInterval = setInterval(async () => {
            try {
                const response = await fetch(this.config.restUrl);
                if (response.ok) {
                    const data = await response.json();
                    this.processPolledData(data);
                }
            } catch (e) {
                console.warn('Polling error:', e);
            }
        }, this.config.pollInterval);
    }

    processPolledData(data) {
        // Convert polled data to events
        if (data.tasks) {
            data.tasks.forEach(task => {
                if (!this.seenTasks.has(task.id)) {
                    this.seenTasks.add(task.id);
                    this.handleAgentEvent({
                        type: 'task_started',
                        task: task
                    });
                }
            });
        }
    }

    handleAgentEvent(event) {
        // Map agent events to game events
        switch (event.type) {
            case 'task_started':
            case 'task_created':
                this.game.queueTask({
                    id: event.task?.id || Date.now(),
                    name: this.mapToolToTaskName(event.task?.tool || event.task?.name),
                    icon: this.mapToolToIcon(event.task?.tool || event.task?.name),
                    priority: event.task?.priority || 'normal',
                    originalData: event.task
                });
                break;

            case 'task_completed':
                // Task completion is handled by game mechanics
                break;

            case 'task_failed':
                // Could trigger game penalty
                break;

            case 'agent_status':
                // Update agent lane status
                break;
        }
    }

    mapToolToTaskName(tool) {
        const toolMap = {
            'Read': 'Read file',
            'Write': 'Write file',
            'Edit': 'Edit code',
            'Grep': 'Search code',
            'Glob': 'Find files',
            'Bash': 'Run command',
            'Task': 'Sub-agent',
            'WebFetch': 'Fetch URL',
            'WebSearch': 'Web search'
        };
        return toolMap[tool] || tool || 'Task';
    }

    mapToolToIcon(tool) {
        const iconMap = {
            'Read': '📄',
            'Write': '✍️',
            'Edit': '✏️',
            'Grep': '🔍',
            'Glob': '📁',
            'Bash': '💻',
            'Task': '🤖',
            'WebFetch': '🌐',
            'WebSearch': '🔎'
        };
        return iconMap[tool] || '📋';
    }

    disconnect() {
        if (this.websocket) {
            this.websocket.close();
            this.websocket = null;
        }
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
        this.connected = false;
    }

    // Manual task injection for testing
    injectTask(taskData) {
        this.handleAgentEvent({
            type: 'task_started',
            task: taskData
        });
    }
}
