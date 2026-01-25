// 1942: Code Squadron - Entry Point
// Uses shared DemoMode, GameUI, and GameConnector for consistent functionality

import { ShooterGame } from './ShooterGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CodeSquadronApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.demoMode = null;
        this.gameUI = null;
        this.helpSystem = null;
        this.lastTime = 0;
        this.isLiveMode = false;

        this.init();
    }

    async init() {
        this.game = new ShooterGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.initGameUI();
        this.setupLayoutManager();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
        this.updateStats();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('shooter-layout', {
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
    }

    initGameUI() {
        // Initialize GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'default'
        });

        // Connect GameUI to game events
        this.game.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
        });

        this.game.on('enemyDestroyed', (data) => {
            this.gameUI.logEvent(data.task, 'intercepted');
        });

        this.game.on('scoreUpdate', (score) => {
            // Score tracked internally by game
        });
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'CODE SQUADRON - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Code Squadron',
            'A 1942-style vertical shooter where Claude Code tool invocations spawn enemy planes. Watch as your coding activity becomes an aerial combat mission!',
            [
                {
                    title: 'Enemy Types',
                    type: 'metrics',
                    metrics: [
                        { name: 'Scout (Green)', description: 'Read, Grep - 100 pts' },
                        { name: 'Fighter (Yellow)', description: 'Glob, Edit - 200 pts' },
                        { name: 'Bomber (Red)', description: 'Write, Bash - 300 pts' },
                        { name: 'Ace (Crimson)', description: 'Task - 500 pts' }
                    ]
                },
                {
                    title: 'Gameplay',
                    type: 'list',
                    items: [
                        'Auto-pilot dodges bullets and tracks enemies',
                        'Collect P powerups for spread shots',
                        'Boss appears every 5000 points',
                        'Loop maneuver grants invincibility',
                        'Wave difficulty increases over time'
                    ]
                },
                {
                    title: 'Power Levels',
                    type: 'metrics',
                    metrics: [
                        { name: 'Level 1', description: 'Single shot' },
                        { name: 'Level 2', description: '3-way spread' },
                        { name: 'Level 3', description: '5-way spread' }
                    ]
                },
                {
                    title: 'Connection Modes',
                    type: 'list',
                    items: [
                        'LIVE: Real Claude Code tool invocations spawn enemies',
                        'DEMO: Simulated coding activity for demonstration',
                        'Press D to toggle between modes when server available'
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
                case 'd':
                    // Toggle demo/live mode
                    this.toggleMode();
                    break;
                case ' ':
                case 'p':
                    if (this.game.isPaused) {
                        this.game.resume();
                        this.showNotification('RESUMED');
                    } else {
                        this.game.pause();
                        this.showNotification('PAUSED');
                    }
                    e.preventDefault();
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
                const enabled = this.game.sounds.toggle();
                soundBtn.textContent = enabled ? '🔊' : '🔇';
            });
        }

        // Add mode toggle button if it exists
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

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    this.isLiveMode = true;
                    this.showNotification('Connected to Claude Code!');

                    // Stop demo mode when live connection established
                    if (this.demoMode && this.demoMode.isRunning) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.isLiveMode = false;
                    // Auto-start demo mode on disconnect
                    this.startDemoMode();
                });

                // Listen for tool events and update GameUI
                this.connector.onEvent('tool', ({ task, event }) => {
                    // GameUI is updated via game.queueTask which triggers taskQueued event
                    // Update session metrics if available
                    if (event.sessionMetrics || event.globalMetrics) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                // Listen for achievement events
                this.connector.onEvent('achievement', (data) => {
                    this.game.triggerCelebration('achievement', data);
                    this.gameUI.onCelebration({ type: 'achievement', data });
                });

                // Listen for scoring updates
                this.connector.onEvent('scoring', (data) => {
                    if (data.scoring) {
                        this.game.score = data.scoring.score || this.game.score;
                    }
                });

                // Listen for git events (trigger shield effects)
                this.connector.onEvent('git', (data) => {
                    this.showNotification(`Git: ${data.gitType || 'command'}`);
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

        // Initialize DemoMode with game reference
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: true,
            projectCount: 6,
            gitCommandFrequency: 0.15,
            errorFrequency: 0.03,
            baseSpawnDelay: 1500,
            minSpawnDelay: 400
        });

        // Register demo projects as repositories in GameUI
        this.demoMode.demoProjects.forEach(project => {
            this.gameUI.addRepository({
                name: project.name,
                color: project.color
            });
        });

        this.demoMode.start();
        this.isLiveMode = false;
        this.showNotification('Demo Mode Active');

        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
        }
    }

    toggleMode() {
        if (this.isLiveMode) {
            // Switch to demo mode
            this.startDemoMode();
            this.showNotification('Switched to DEMO mode');
        } else if (this.connector && this.connector.connected) {
            // Switch back to live mode
            this.stopDemoMode();
            this.isLiveMode = true;
            const statusEl = document.getElementById('connectionStatus');
            if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
            this.showNotification('Switched to LIVE mode');
        } else {
            // Try to reconnect
            this.showNotification('Attempting to connect...');
            this.tryConnect();
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.game.update(deltaTime);
        this.game.render();

        requestAnimationFrame(() => this.gameLoop());
    }

    updateStats() {
        setInterval(() => {
            const scoreEl = document.getElementById('score');
            const waveEl = document.getElementById('wave');
            const killsEl = document.getElementById('kills');
            const powerEl = document.getElementById('power');

            if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
            if (waveEl) waveEl.textContent = this.game.wave;
            if (killsEl) killsEl.textContent = this.game.enemiesKilled;
            if (powerEl) powerEl.textContent = '*'.repeat(this.game.player.powerLevel);

            // Update demo mode metrics display if in demo mode
            if (this.demoMode && this.demoMode.isRunning) {
                const metrics = this.demoMode.getSessionMetrics();
                this.gameUI.updateSessionMetrics(null, {
                    totalInputTokens: metrics.totalInputTokens,
                    totalOutputTokens: metrics.totalOutputTokens,
                    totalCacheReadTokens: metrics.totalCacheReadTokens,
                    totalTokens: metrics.totalTokens,
                    totalCostUsd: metrics.estimatedCostUsd,
                    totalDurationMs: metrics.durationMs
                });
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
}

document.addEventListener('DOMContentLoaded', () => new CodeSquadronApp());
