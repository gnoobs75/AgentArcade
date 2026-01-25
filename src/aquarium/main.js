// Pixel Aquarium Dashboard - Entry Point
// Uses shared DemoMode and GameUI for consistent functionality

import { AquariumDashboard } from './AquariumDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class AquariumApp {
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
        this.dashboard = new AquariumDashboard(this.canvas, this.ctx);

        // Initialize GameUI for telemetry and repository tracking
        this.gameUI = new GameUI(this.dashboard, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'default'
        });

        // Initialize DemoMode with aquarium-specific settings
        this.demoMode = new DemoMode(this.dashboard, {
            waveEnabled: false,        // Continuous spawning for relaxing aquarium
            projectCount: 6,
            gitCommandFrequency: 0.15, // Occasional git commands
            errorFrequency: 0.03,      // Low error rate for relaxing experience
            baseSpawnDelay: 4000,      // Slower spawns for calm aquarium
            minSpawnDelay: 2000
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
        this.layoutManager = new LayoutManager('aquarium-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus', '.fish-counter'],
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
            title: 'AQUARIUM - Help',
            theme: 'aqua'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'Pixel Aquarium',
            'A relaxing pixel art aquarium where Claude Code activity spawns colorful fish. Watch your codebase swim by!',
            [
                { name: 'Read/Grep/Glob', description: 'Small fish' },
                { name: 'Write/Edit', description: 'Medium fish' },
                { name: 'Bash/Task', description: 'Large fish' }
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
                case 't':
                    // Toggle telemetry/metrics display
                    if (this.gameUI) {
                        this.gameUI.toggleMetrics();
                    }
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

        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => {
                if (this.gameUI) {
                    this.gameUI.toggleMetrics();
                }
            });
        }

        // Mode toggle button
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            modeBtn.addEventListener('click', () => this.toggleMode());
        }
    }

    setupDashboardEvents() {
        // Connect dashboard events to GameUI for telemetry tracking
        if (this.dashboard && this.gameUI) {
            // Wrap queueTask to also notify GameUI
            const originalQueueTask = this.dashboard.queueTask.bind(this.dashboard);
            this.dashboard.queueTask = (task) => {
                originalQueueTask(task);

                // Update GameUI with task data
                if (this.gameUI) {
                    this.gameUI.onTaskQueued(task);

                    // Update session metrics if available
                    if (task.eventData?.sessionMetrics) {
                        this.gameUI.updateSessionMetrics(
                            task.eventData.sessionMetrics,
                            task.eventData.sessionMetrics
                        );
                    }
                }
            };

            // Track repository/project registration
            this.dashboard.registerCompany = (name, color) => {
                if (this.gameUI) {
                    this.gameUI.addRepository({ name, color });
                }
            };
        }
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.dashboard);

                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    this.demoMode.stop();
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    this.updateModeButton();
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    // Fall back to demo mode when disconnected
                    this.startDemoMode();
                });

                // Forward connector events to GameUI
                this.connector.onEvent('tool', (data) => {
                    if (this.gameUI && data.event) {
                        this.gameUI.updateSessionMetrics(
                            data.event.sessionMetrics,
                            data.event.globalMetrics
                        );
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'achievement', data: event });
                    }
                });

                this.connector.onEvent('scoring', (event) => {
                    if (this.gameUI && this.gameUI.gamificationPanel && event.scoring) {
                        this.gameUI.gamificationPanel.update({
                            score: event.scoring.score || 0,
                            combo: event.scoring.combo || 0,
                            multiplier: event.scoring.multiplier || 1
                        });
                    }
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
        if (!this.demoMode.isRunning) {
            this.isLiveMode = false;
            this.demoMode.start();
            this.updateModeButton();

            // Show notification
            if (this.gameUI) {
                this.gameUI.showNotification('Demo Mode Active - Press D to toggle', 'info');
            }
        }
    }

    stopDemoMode() {
        if (this.demoMode.isRunning) {
            this.demoMode.stop();
        }
    }

    toggleMode() {
        const statusEl = document.getElementById('connectionStatus');

        if (this.isLiveMode && this.connector?.connected) {
            // Switch to demo mode
            this.connector.disconnect();
            this.isLiveMode = false;
            this.startDemoMode();
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            if (this.gameUI) {
                this.gameUI.showNotification('Switched to Demo Mode', 'info');
            }
        } else {
            // Try to switch to live mode
            this.stopDemoMode();
            if (statusEl) statusEl.innerHTML = '<span class="status-dot connecting"></span> CONNECTING...';
            this.tryConnect();
        }
        this.updateModeButton();
    }

    updateModeButton() {
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            modeBtn.textContent = this.isLiveMode ? '🔴 LIVE' : '🎮 DEMO';
            modeBtn.title = this.isLiveMode ? 'Click to switch to Demo Mode' : 'Click to connect to Live Mode';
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

document.addEventListener('DOMContentLoaded', () => new AquariumApp());
