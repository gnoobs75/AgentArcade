// 80s Hacker Terminal Dashboard - Entry Point
import { TerminalDashboard } from './TerminalDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class TerminalApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.dashboard = null;
        this.connector = null;
        this.helpSystem = null;
        this.demoMode = null;
        this.gameUI = null;
        this.lastTime = 0;
        this.mode = 'demo'; // 'demo' or 'live'

        this.init();
    }

    async init() {
        this.dashboard = new TerminalDashboard(this.canvas, this.ctx);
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
        this.layoutManager = new LayoutManager('terminal-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus'],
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
            title: 'TERMINAL - Help',
            theme: 'retro'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            '80s Hacker Terminal',
            'A retro green-screen terminal dashboard showing Claude Code activity as hacker commands. Each tool invocation generates authentic-looking system commands!',
            [
                { name: 'Read/Grep/Glob', description: 'File access commands' },
                { name: 'Write/Edit', description: 'Injection commands' },
                { name: 'Bash/Task', description: 'Remote exploits' }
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
                    this.showNotification(enabled ? 'AUDIO: ON' : 'AUDIO: OFF');
                    break;
                case 'd':
                    // Toggle demo mode manually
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
            theme: 'retro'
        });

        // Connect GameUI to dashboard events
        this.dashboard.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
        });

        this.dashboard.on('companyRegistered', (data) => {
            this.gameUI.addRepository(data);
        });

        this.dashboard.on('celebration', (data) => {
            this.gameUI.onCelebration(data);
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
                this.mode = 'live';
                this.connector = new GameConnector(this.dashboard);

                this.connector.onEvent('connected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LINKED';
                    this.dashboard.addLine('[NET] CONNECTION ESTABLISHED', '#00ff00');
                    this.updateModeDisplay();
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.dashboard.addLine('[NET] CONNECTION LOST', '#ff0000');
                    // Fallback to demo mode on disconnect
                    if (!this.demoMode || !this.demoMode.isRunning) {
                        this.startDemoMode();
                    }
                });

                // Pass session metrics to GameUI when received
                this.connector.onEvent('tool', ({ task, event }) => {
                    if (event.globalMetrics) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                // Handle scoring updates
                this.connector.onEvent('scoring', (event) => {
                    if (this.gameUI && this.gameUI.gamificationPanel && event.scoring) {
                        this.gameUI.gamificationPanel.update({
                            score: event.scoring.score || 0,
                            highScore: event.scoring.highScore || 0,
                            combo: event.scoring.combo || 0,
                            multiplier: event.scoring.multiplier || 1,
                            streak: event.scoring.streak || 0
                        });
                    }
                });

                // Handle achievement notifications
                this.connector.onEvent('achievement', (event) => {
                    this.gameUI.onCelebration({ type: 'achievement', data: event });
                });

                // Handle challenge notifications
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
        this.mode = 'demo';
        this.updateModeDisplay();

        // Initialize DemoMode with terminal-appropriate options
        this.demoMode = new DemoMode(this.dashboard, {
            waveEnabled: false,           // Continuous spawning for terminal feel
            projectCount: 4,              // Fewer projects for simpler display
            gitCommandFrequency: 0.15,    // 15% git commands
            errorFrequency: 0.03,         // 3% errors
            baseSpawnDelay: 2500,         // Slower spawn for readability
            minSpawnDelay: 1000
        });

        this.demoMode.start();
        this.dashboard.addLine('[SYS] DEMO MODE ACTIVATED', '#ffcc00');

        // Register demo projects with GameUI
        this.demoMode.demoProjects.forEach(project => {
            this.gameUI.addRepository({
                name: project.name,
                color: project.color
            });
        });
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
            this.demoMode = null;
        }
    }

    toggleMode() {
        if (this.mode === 'demo') {
            // Try to connect to live server
            this.stopDemoMode();
            this.dashboard.addLine('[SYS] ATTEMPTING LIVE CONNECTION...', '#00ffff');
            this.tryConnect();
        } else {
            // Switch to demo mode
            if (this.connector) {
                this.connector.disconnect();
            }
            this.startDemoMode();
        }
    }

    updateModeDisplay() {
        const statusEl = document.getElementById('connectionStatus');
        const modeBtn = document.getElementById('modeBtn');

        if (this.mode === 'live') {
            if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LINKED';
            if (modeBtn) modeBtn.textContent = '🔴 LIVE';
        } else {
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            if (modeBtn) modeBtn.textContent = '🟡 DEMO';
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.dashboard.update(deltaTime);
        this.dashboard.render();

        // Update GameUI telemetry periodically in demo mode
        if (this.mode === 'demo' && this.demoMode && this.gameUI) {
            const demoMetrics = this.demoMode.getSessionMetrics();
            this.gameUI.updateSessionMetrics(demoMetrics, demoMetrics);
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    showNotification(message) {
        this.dashboard.addLine(`[SYS] ${message}`, '#ffcc00');

        // Also show via GameUI if available
        if (this.gameUI) {
            this.gameUI.showNotification(message, 'info');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => new TerminalApp());
