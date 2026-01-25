// Space Invaders: Bug Hunt - Entry Point
// Watch as bugs descend and get auto-destroyed by your ship

import { InvadersGame } from './InvadersGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { GameUI } from '../shared/GameUI.js';
import { DemoMode } from '../shared/DemoMode.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class BugHuntApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.gameUI = null;
        this.demoMode = null;
        this.helpSystem = null;
        this.animationId = null;
        this.isLiveMode = false;

        this.init();
    }

    async init() {
        // Initialize game
        this.game = new InvadersGame(this.canvas, this.ctx);

        // Initialize GameUI for telemetry display
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'retro'  // Retro theme for Space Invaders style
        });

        // Initialize DemoMode with wave-based spawning for invaders
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false,          // Use continuous spawning for consistent invader flow
            projectCount: 6,
            gitCommandFrequency: 0.15,   // 15% chance for git commands (triggers UFO)
            errorFrequency: 0.08,        // 8% chance for error bugs
            baseSpawnDelay: 2500,        // Slightly slower spawn for invaders
            minSpawnDelay: 800
        });

        // Setup help system
        this.setupHelp();

        // Setup keyboard controls
        this.setupControls();

        // Setup UI buttons
        this.setupUI();

        // Connect game events to GameUI
        this.connectGameEvents();

        // Setup layout manager
        this.setupLayoutManager();

        // Try to connect to server
        await this.tryConnect();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('invaders-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus'],
            onEditModeChange: (isEditing) => {
                if (isEditing) {
                    this.game.pause();
                    this.showNotification('Layout Edit Mode - Drag panels, Z to save');
                } else {
                    this.game.resume();
                    this.showNotification('Layout saved!');
                }
            }
        });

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
                },
                {
                    title: 'Telemetry',
                    type: 'list',
                    items: [
                        'Token usage tracks input/output consumption',
                        'Repository cards show project activity',
                        'Cache efficiency shows optimization',
                        'Cost tracking for session expenses'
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
                case 'd':
                    // Toggle demo mode manually if in live mode
                    if (this.isLiveMode) {
                        this.startDemoMode();
                        this.showNotification('DEMO MODE');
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

        // Metrics button (toggle telemetry display)
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => {
                if (this.gameUI) {
                    this.gameUI.toggleMetrics();
                }
            });
        }
    }

    connectGameEvents() {
        // Forward game events to GameUI
        this.game.on('invaderDestroyed', (inv) => {
            if (this.gameUI) {
                this.gameUI.logEvent({
                    tool: inv.tool || 'Unknown',
                    project: inv.task?.project || 'Demo',
                    eventData: inv.task?.eventData
                }, 'intercepted');
            }
        });

        // Track when tasks are queued
        this.game.on('taskQueued', (task) => {
            if (this.gameUI) {
                // GameUI already handles this via its own listener
                // but we can add additional tracking here
            }
        });

        // Handle new errors
        this.game.on('newError', (count) => {
            if (this.gameUI) {
                this.gameUI.onNewError(count);
            }
        });

        // Handle celebrations
        this.game.on('celebration', (data) => {
            if (this.gameUI) {
                this.gameUI.onCelebration(data);
            }
        });
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            // Stop demo mode if running
            if (this.demoMode.isRunning) {
                this.demoMode.stop();
            }

            // Check if server is available
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    if (statusEl) {
                        statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    }
                    this.showNotification('Connected to server!');

                    // Stop demo mode when connected
                    if (this.demoMode.isRunning) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) {
                        statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    }
                    // Restart demo mode when disconnected
                    this.startDemoMode();
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    // Tool event received - game handles it via queueTask
                    console.log(`🐛 Bug spawned: ${task.tool}`);

                    // Update GameUI with session metrics
                    if (this.gameUI && event.sessionMetrics) {
                        this.gameUI.updateSessionMetrics(
                            event.sessionMetrics,
                            this.connector.lastMetrics
                        );
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    this.showNotification(`Achievement: ${event.achievement?.name || 'Unlocked!'}`);
                    if (this.game.triggerCelebration) {
                        this.game.triggerCelebration('achievement', event);
                    }
                });

                this.connector.onEvent('scoring', (event) => {
                    // Update game score from server
                    if (event.scoring) {
                        // Sync server score if higher
                        if (event.scoring.score > this.game.score) {
                            this.game.score = event.scoring.score;
                        }
                    }
                });

                this.connector.onEvent('git', (event) => {
                    // Git events could spawn special UFOs
                    if (event.gitType === 'commit' || event.gitType === 'push') {
                        this.game.spawnUFO({
                            tool: 'Git',
                            project: event.project,
                            eventData: event
                        });
                    }
                });

                await this.connector.connect();

                // Fetch initial state
                const gameState = await this.connector.fetchGameState();
                if (gameState && this.gameUI) {
                    this.gameUI.updateSessionMetrics(
                        gameState.metrics?.sessions,
                        gameState.metrics?.global
                    );
                }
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
        this.isLiveMode = false;

        // Stop if already running
        if (this.demoMode.isRunning) {
            this.demoMode.stop();
        }

        // Start demo mode with continuous spawning
        this.demoMode.start();

        // Also register demo projects with GameUI for repository tracking
        this.demoMode.demoProjects.forEach(project => {
            if (this.gameUI) {
                this.gameUI.addRepository({
                    name: project.name,
                    color: project.color
                });
            }
        });

        console.log('🎮 Demo mode started');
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

            // Update telemetry from demo mode if in demo mode
            if (!this.isLiveMode && this.demoMode) {
                const demoMetrics = this.demoMode.getSessionMetrics();
                if (this.gameUI && demoMetrics) {
                    this.gameUI.updateSessionMetrics(demoMetrics, demoMetrics);
                }
            }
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

    destroy() {
        // Cleanup
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.demoMode) {
            this.demoMode.stop();
        }
        if (this.connector) {
            this.connector.disconnect();
        }
        if (this.gameUI) {
            this.gameUI.destroy();
        }
        if (this.game) {
            this.game.stop();
        }
    }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.bugHuntApp = new BugHuntApp();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.bugHuntApp) {
        window.bugHuntApp.destroy();
    }
});
