// NASA Mission Control Dashboard - Entry Point
import { NasaDashboard } from './NasaDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class NasaApp {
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
        this.dashboard = new NasaDashboard(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.setupGameUI();
        this.setupLayoutManager();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('nasa-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus', '.telemetry-panel'],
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
            title: 'MISSION CONTROL - Help',
            theme: 'nasa'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'NASA Mission Control',
            'A mission control dashboard showing Claude Code activity as spacecraft telemetry. Track your orbital coding mission!',
            [
                { name: 'Tools', description: 'Generate telemetry data' },
                { name: 'Radar', description: 'Shows activity blips' },
                { name: 'Graphs', description: 'CPU/MEM/NET monitoring' }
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
                    this.dashboard.sounds.toggle();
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

        // Mode toggle button
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            modeBtn.addEventListener('click', () => this.toggleMode());
        }

        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            connectBtn.addEventListener('click', () => this.tryConnect());
        }

        const demoBtn = document.getElementById('demoBtn');
        if (demoBtn) {
            demoBtn.addEventListener('click', () => this.startDemoMode());
        }

        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => {
                if (this.gameUI) {
                    this.gameUI.toggleMetrics();
                }
            });
        }
    }

    setupGameUI() {
        // Initialize GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.dashboard, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'scifi' // NASA theme
        });

        // Connect GameUI to dashboard events
        this.dashboard.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
        });

        this.dashboard.on('taskCompleted', (task) => {
            this.gameUI.logEvent(task, 'completed');
        });

        this.dashboard.on('newError', (count) => {
            this.gameUI.onNewError(count);
        });

        this.dashboard.on('companyRegistered', (data) => {
            this.gameUI.addRepository(data);
        });
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.dashboard);

                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> UPLINK';
                    this.updateModeIndicator();

                    // Stop demo mode if running
                    if (this.demoMode) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> NO SIGNAL';
                    this.updateModeIndicator();

                    // Start demo mode as fallback
                    this.startDemoMode();
                });

                // Handle tool events for GameUI updates
                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update session metrics from connector
                    if (event.globalMetrics) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                // Handle scoring updates
                this.connector.onEvent('scoring', (event) => {
                    if (this.gameUI.gamificationPanel && event.scoring) {
                        this.gameUI.gamificationPanel.update({
                            score: event.scoring.score || 0,
                            highScore: event.scoring.highScore || 0,
                            combo: event.scoring.combo || 0,
                            multiplier: event.scoring.multiplier || 1,
                            streak: event.scoring.streak || 0
                        });
                    }
                });

                // Handle achievements
                this.connector.onEvent('achievement', (event) => {
                    this.gameUI.onCelebration({ type: 'achievement', data: event });
                });

                // Handle challenges
                this.connector.onEvent('challenge', (event) => {
                    this.gameUI.onCelebration({ type: 'challenge', data: event });
                });

                await this.connector.connect();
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
        if (this.demoMode && this.demoMode.isRunning) {
            return; // Already running
        }

        this.isLiveMode = false;
        this.updateModeIndicator();

        // Initialize DemoMode with NASA-appropriate settings
        this.demoMode = new DemoMode(this.dashboard, {
            waveEnabled: false,  // Continuous spawning for dashboard feel
            projectCount: 4,     // Track fewer projects for cleaner display
            gitCommandFrequency: 0.15,
            errorFrequency: 0.03,
            baseSpawnDelay: 3000,
            minSpawnDelay: 1000
        });

        this.demoMode.start();

        // Update GameUI with demo session metrics periodically
        this.demoMetricsInterval = setInterval(() => {
            if (this.demoMode && this.demoMode.isRunning) {
                const metrics = this.demoMode.getSessionMetrics();
                this.gameUI.updateSessionMetrics(metrics, metrics);
            }
        }, 2000);
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
        }
        if (this.demoMetricsInterval) {
            clearInterval(this.demoMetricsInterval);
            this.demoMetricsInterval = null;
        }
    }

    toggleMode() {
        if (this.isLiveMode) {
            // Switch to demo mode
            if (this.connector) {
                this.connector.disconnect();
            }
            this.startDemoMode();
            this.gameUI.showNotification('Switched to Demo Mode', 'info');
        } else {
            // Try to switch to live mode
            this.stopDemoMode();
            this.tryConnect().then(() => {
                if (this.isLiveMode) {
                    this.gameUI.showNotification('Connected to Live Mode', 'success');
                } else {
                    this.gameUI.showNotification('Server unavailable - Demo Mode active', 'warning');
                }
            });
        }
    }

    updateModeIndicator() {
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            if (this.isLiveMode) {
                modeBtn.textContent = '🛰️ LIVE';
                modeBtn.classList.add('live');
                modeBtn.classList.remove('demo');
            } else {
                modeBtn.textContent = '🎮 DEMO';
                modeBtn.classList.add('demo');
                modeBtn.classList.remove('live');
            }
        }

        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            if (this.isLiveMode) {
                statusEl.innerHTML = '<span class="status-dot connected"></span> UPLINK';
            } else {
                statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            }
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;
        this.dashboard.update(deltaTime);
        this.dashboard.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

document.addEventListener('DOMContentLoaded', () => new NasaApp());
