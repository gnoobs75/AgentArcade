// Space Invaders: Bug Hunt - Entry Point
// Watch as bugs descend and get auto-destroyed by your ship

import { InvadersGame } from './InvadersGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class BugHuntApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.helpSystem = null;
        this.animationId = null;

        this.init();
    }

    async init() {
        // Initialize game
        this.game = new InvadersGame(this.canvas, this.ctx);

        // Setup help system
        this.setupHelp();

        // Setup keyboard controls
        this.setupControls();

        // Setup UI buttons
        this.setupUI();

        // Try to connect to server
        await this.tryConnect();

        // Start game loop
        this.game.start();
        this.gameLoop();

        // Update status
        this.updateStatus();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'BUG HUNT - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Bug Hunt',
            'A Space Invaders-style visualization where bugs (errors and tasks) descend from above. Your ship auto-targets and destroys them. Watch as your coding activity battles the invading bugs!',
            [
                {
                    title: 'Game Mechanics',
                    type: 'list',
                    items: [
                        'Bugs spawn from incoming Claude Code events',
                        'Red bugs indicate errors in the code',
                        'UFOs appear for bonus tasks',
                        'Shields protect your ship (destructible)',
                        'Wave difficulty increases over time',
                        'Tool icons show what type of operation each bug represents'
                    ]
                },
                {
                    title: 'Scoring',
                    type: 'metrics',
                    metrics: [
                        { name: 'Small Bug', description: '10 points x wave' },
                        { name: 'Medium Bug', description: '20 points x wave' },
                        { name: 'Boss Bug', description: '30 points x wave' },
                        { name: 'UFO', description: '100 points x wave' }
                    ]
                }
            ]
        ));

        this.helpSystem.create(document.body);
    }

    setupControls() {
        document.addEventListener('keydown', (e) => {
            switch (e.key.toLowerCase()) {
                case 'h':
                case '?':
                    this.helpSystem.toggle();
                    break;
                case 'm':
                    const enabled = this.game.sounds.toggle();
                    this.showNotification(enabled ? 'Sound ON' : 'Sound OFF');
                    break;
                case ' ':
                    if (this.game.isPaused) {
                        this.game.resume();
                        this.showNotification('RESUMED');
                    } else {
                        this.game.pause();
                        this.showNotification('PAUSED');
                    }
                    break;
                case 'escape':
                    window.location.href = 'index.html';
                    break;
            }
        });
    }

    setupUI() {
        // Help button
        const helpBtn = document.getElementById('helpBtn');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => this.helpSystem.toggle());
        }

        // Sound button
        const soundBtn = document.getElementById('soundBtn');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const enabled = this.game.sounds.toggle();
                soundBtn.textContent = enabled ? '🔊' : '🔇';
                this.showNotification(enabled ? 'Sound ON' : 'Sound OFF');
            });
        }

        // Connect button
        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            connectBtn.addEventListener('click', () => this.tryConnect());
        }
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            // Check if server is available
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    if (statusEl) {
                        statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    }
                    this.showNotification('Connected to server!');
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) {
                        statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    }
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    // Tool event received - game handles it via queueTask
                    console.log(`🐛 Bug spawned: ${task.tool}`);
                });

                await this.connector.connect();

                // Fetch initial state
                await this.connector.fetchGameState();
            } else {
                if (statusEl) {
                    statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
                }
                // Start demo mode
                this.startDemoMode();
            }
        } catch (e) {
            console.log('Server not available, running in demo mode');
            if (statusEl) {
                statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            }
            this.startDemoMode();
        }
    }

    startDemoMode() {
        // Spawn demo tasks periodically
        setInterval(() => {
            if (!this.game.isRunning || this.game.isPaused) return;

            const tools = ['Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash', 'Task'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.game.queueTask({
                id: Date.now(),
                tool: tool,
                name: tool,
                project: 'Demo Project',
                session: 'demo-session',
                eventData: {
                    sessionMetrics: {
                        errorCount: Math.random() > 0.9 ? 1 : 0
                    }
                }
            });
        }, 2000 + Math.random() * 3000);
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - (this.lastTime || now);
        this.lastTime = now;

        this.game.update(deltaTime);
        this.game.render();

        this.animationId = requestAnimationFrame(() => this.gameLoop());
    }

    updateStatus() {
        setInterval(() => {
            const stats = this.game.getStats();

            const scoreEl = document.getElementById('score');
            if (scoreEl) scoreEl.textContent = `SCORE: ${this.game.formatNumber(stats.score)}`;

            const waveEl = document.getElementById('wave');
            if (waveEl) waveEl.textContent = `WAVE: ${this.game.wave}`;

            const bugsEl = document.getElementById('bugs');
            if (bugsEl) bugsEl.textContent = `BUGS: ${this.game.bugsDestroyed}`;
        }, 100);
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.className = 'game-notification';
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 300);
        }, 1500);
    }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new BugHuntApp();
});
