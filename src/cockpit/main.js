// Spaceship Cockpit Dashboard - Entry Point
import { CockpitDashboard } from './CockpitDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CockpitApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.dashboard = null;
        this.connector = null;
        this.demoMode = null;
        this.gameUI = null;
        this.helpSystem = null;
        this.lastTime = 0;
        this.isLiveMode = false;

        this.init();
    }

    async init() {
        this.dashboard = new CockpitDashboard(this.canvas, this.ctx);

        // Initialize GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.dashboard, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'scifi'
        });

        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.setupDashboardEvents();
        this.setupLayoutManager();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('cockpit-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus', '.hud-element'],
            onEditModeChange: (isEditing) => {
                if (isEditing) {
                    this.dashboard.pause();
                    this.showNotification('Layout Edit Mode - Drag panels, Z to save');
                } else {
                    this.dashboard.resume();
                    this.showNotification('Layout saved!');
                }
            }
        });
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'COCKPIT - Help',
            theme: 'scifi'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'Spaceship Cockpit',
            'A sci-fi cockpit dashboard showing Claude Code activity as ship systems. Watch as your coding activity powers up the USS Claude!',
            [
                { name: 'Read/Grep/Glob', description: 'Powers SENSORS' },
                { name: 'Write/Edit', description: 'Powers ENGINE' },
                { name: 'Bash', description: 'Powers WEAPONS' },
                { name: 'Task', description: 'Engages WARP drive' }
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
                    const enabled = this.dashboard.sounds.toggle();
                    this.showNotification(enabled ? 'Sound ON' : 'Sound OFF');
                    break;
                case 'd':
                    // Toggle between demo and live mode
                    this.toggleMode();
                    break;
                case 'escape':
                    window.location.href = 'index.html';
                    break;
            }
        });
    }

    setupUI() {
        const helpBtn = document.getElementById('helpBtn');
        if (helpBtn) helpBtn.addEventListener('click', () => this.helpSystem.toggle());

        const soundBtn = document.getElementById('soundBtn');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const enabled = this.dashboard.sounds.toggle();
                soundBtn.textContent = enabled ? '🔊' : '🔇';
            });
        }

        // Mode toggle button if exists
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            modeBtn.addEventListener('click', () => this.toggleMode());
        }

        // Metrics button
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => {
                if (this.gameUI) {
                    this.gameUI.toggleMetrics();
                }
            });
        }
    }

    setupDashboardEvents() {
        // Connect dashboard events to GameUI for telemetry tracking
        if (this.dashboard && this.gameUI) {
            // Override queueTask to also notify GameUI
            const originalQueueTask = this.dashboard.queueTask.bind(this.dashboard);
            this.dashboard.queueTask = (task) => {
                originalQueueTask(task);

                // Update GameUI with the task
                this.gameUI.onTaskQueued(task);

                // Update session metrics if available
                if (task.eventData?.sessionMetrics) {
                    this.gameUI.updateSessionMetrics(
                        task.eventData.sessionMetrics,
                        task.eventData.sessionMetrics
                    );
                }
            };

            // Register projects as repositories in GameUI
            this.dashboard.registerCompany = (name, color) => {
                this.gameUI.addRepository({ name, color });
            };
        }
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.dashboard);

                // Setup connector event handlers
                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> ONLINE';
                    this.showNotification('Connected to Claude Code');

                    // Stop demo mode if running
                    if (this.demoMode) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.showNotification('Disconnected from server');
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update GameUI with global metrics from connector
                    if (event.globalMetrics && this.gameUI) {
                        this.gameUI.updateSessionMetrics(
                            event.sessionMetrics,
                            event.globalMetrics
                        );
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'achievement', data: event });
                    }
                    this.showNotification(`Achievement: ${event.name || 'Unlocked!'}`);
                });

                this.connector.onEvent('challenge', (event) => {
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'challenge', data: event });
                    }
                    this.showNotification(`Challenge Complete: ${event.name || 'Done!'}`);
                });

                this.connector.onEvent('git', (event) => {
                    // Git events trigger shield effects in cockpit
                    if (event.gitType === 'commit' || event.gitType === 'push') {
                        this.dashboard.systems.shields.target = Math.min(100, this.dashboard.systems.shields.target + 15);
                        this.dashboard.sounds.play('shields');
                    }
                });

                await this.connector.connect();

                // Fetch initial game state for GameUI
                const state = await this.connector.fetchGameState();
                if (state && this.gameUI) {
                    this.gameUI.updateSessionMetrics(null, state.metrics?.global);
                }
            } else {
                if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
                this.startDemoMode();
            }
        } catch (e) {
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            this.startDemoMode();
        }
    }

    startDemoMode() {
        this.isLiveMode = false;

        // Initialize DemoMode with cockpit-specific options
        this.demoMode = new DemoMode(this.dashboard, {
            waveEnabled: false,  // Continuous spawning for dashboard feel
            projectCount: 6,
            gitCommandFrequency: 0.15,
            errorFrequency: 0.03,
            baseSpawnDelay: 2500,
            minSpawnDelay: 800
        });

        // Start the demo
        this.demoMode.start();

        this.showNotification('Demo Mode Active');
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
            this.demoMode = null;
        }
    }

    toggleMode() {
        const statusEl = document.getElementById('connectionStatus');

        if (this.isLiveMode) {
            // Switch to demo mode
            if (this.connector) {
                this.connector.disconnect();
            }
            this.startDemoMode();
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            this.showNotification('Switched to Demo Mode');
        } else {
            // Try to connect to live server
            this.stopDemoMode();
            if (statusEl) statusEl.innerHTML = '<span class="status-dot"></span> CONNECTING...';
            this.tryConnect();
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.dashboard.update(deltaTime);
        this.dashboard.render();

        // Periodically update telemetry display
        if (this.demoMode && this.gameUI && Math.random() < 0.01) {
            const metrics = this.demoMode.getSessionMetrics();
            this.gameUI.updateSessionMetrics(metrics, metrics);
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    showNotification(message) {
        // Use GameUI notification if available, otherwise fallback
        if (this.gameUI) {
            this.gameUI.showNotification(message, 'info');
        } else {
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
}

document.addEventListener('DOMContentLoaded', () => new CockpitApp());
