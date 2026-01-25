// Pixel City Skyline Dashboard - Entry Point
import { CityDashboard } from './CityDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CityApp {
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
        this.dashboard = new CityDashboard(this.canvas, this.ctx);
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
        this.layoutManager = new LayoutManager('city-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus', '.time-display'],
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
            title: 'PIXEL CITY - Help',
            theme: 'pixel'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'Pixel City Skyline',
            'A dynamic pixel art cityscape that comes alive with Claude Code activity. Watch windows light up, cars drive by, and the city pulse with your coding!',
            [
                { name: 'Tool Activity', description: 'Lights up building windows' },
                { name: 'Task Commands', description: 'Major building activity' },
                { name: 'Time Cycle', description: 'Day/night changes automatically' }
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
            theme: 'neon' // City theme with neon colors
        });

        // Connect GameUI to dashboard events
        this.dashboard.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
        });

        this.dashboard.on('companyRegistered', (data) => {
            this.gameUI.addRepository(data);
        });

        this.dashboard.on('newError', (count) => {
            this.gameUI.onNewError(count);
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
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    this.showNotification('Connected to Claude Code');

                    // Stop demo mode if running
                    if (this.demoMode) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.showNotification('Disconnected - switching to demo mode');

                    // Start demo mode on disconnect
                    this.startDemoMode();
                });

                // Handle tool events for GameUI updates
                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update GameUI with session metrics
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
                    if (this.gameUI.gamificationPanel) {
                        this.gameUI.gamificationPanel.showNotification('achievement', event);
                    }
                });

                // Handle challenges
                this.connector.onEvent('challenge', (event) => {
                    if (this.gameUI.gamificationPanel) {
                        this.gameUI.gamificationPanel.showNotification('challenge', event);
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
        if (this.demoMode && this.demoMode.isRunning) return;

        this.isLiveMode = false;

        // Initialize DemoMode with city-appropriate settings
        this.demoMode = new DemoMode(this.dashboard, {
            waveEnabled: false,        // Continuous spawning for ambient city feel
            projectCount: 6,
            gitCommandFrequency: 0.15, // 15% git commands (traffic bursts)
            errorFrequency: 0.03,      // 3% errors (power outages)
            baseSpawnDelay: 2500,      // Slower for relaxed city atmosphere
            minSpawnDelay: 800
        });

        this.demoMode.start();

        // Update status
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';

        this.showNotification('Demo Mode Active');
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
        }
    }

    toggleMode() {
        if (this.isLiveMode) {
            // Already in live mode, try to reconnect
            this.showNotification('Already in Live Mode');
        } else {
            // Try to connect to live
            this.tryConnect();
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

    showNotification(message) {
        // Use GameUI notification if available
        if (this.gameUI) {
            this.gameUI.showNotification(message, 'info');
            return;
        }

        // Fallback notification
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

document.addEventListener('DOMContentLoaded', () => new CityApp());
