// Dr. Mario: Bug Exterminator - Entry Point
// Uses shared DemoMode, GameUI, and GameConnector for consistent functionality

import { DoctorGame } from './DoctorGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class BugExterminatorApp {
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
        this.game = new DoctorGame(this.canvas, this.ctx);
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
        // Layout manager - Z key to edit panel positions
        this.layoutManager = new LayoutManager('doctor-layout', {
            selectors: [
                '#stats',
                '#controls',
                '#connectionStatus',
                '.game-notification'
            ],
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

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'BUG EXTERMINATOR - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Bug Exterminator',
            'A Dr. Mario-style puzzle game where Claude Code tool invocations create colored pills. Match 4 or more of the same color to clear bugs from your codebase!',
            [
                {
                    title: 'Tool to Color Mapping',
                    type: 'metrics',
                    metrics: [
                        { name: 'Red Pills', description: 'Read, Grep, Bash tools' },
                        { name: 'Green Pills', description: 'Write, Glob, Task tools' },
                        { name: 'Yellow Pills', description: 'Edit, TodoWrite tools' }
                    ]
                },
                {
                    title: 'How to Play',
                    type: 'list',
                    items: [
                        'Pills auto-fall and auto-place',
                        'Match 4+ same colors horizontally or vertically',
                        'Clear all bugs to advance to next level',
                        'Combos multiply your score!',
                        'Speed increases with each level'
                    ]
                },
                {
                    title: 'Scoring',
                    type: 'metrics',
                    metrics: [
                        { name: 'Bug Clear', description: '100 points per bug' },
                        { name: 'Combo', description: 'Points x combo multiplier' },
                        { name: 'Level Clear', description: '1000 x level bonus' }
                    ]
                },
                {
                    title: 'Connection Modes',
                    type: 'list',
                    items: [
                        'LIVE: Connected to Claude Code sessions',
                        'DEMO: Simulated tool events for demonstration',
                        'Press D to toggle between Demo and Live modes'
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
                    // Toggle between demo and live modes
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

        // Add mode toggle button if container exists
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

        this.game.on('bugKilled', (data) => {
            this.gameUI.logEvent(data.task, 'success');
        });

        this.game.on('levelUp', (level) => {
            this.gameUI.showNotification(`Level ${level} Complete!`, 'success');
        });

        this.game.on('gameOver', () => {
            this.gameUI.showNotification('Game Over!', 'error');
        });
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    this.showNotification('Connected to Claude Code!');

                    // Stop demo mode if running
                    if (this.demoMode) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.showNotification('Disconnected - Starting Demo Mode');
                    this.startDemoMode();
                });

                // Listen for tool events to update GameUI metrics
                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update session metrics in GameUI
                    if (event.sessionMetrics && this.gameUI) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                // Listen for scoring updates
                this.connector.onEvent('scoring', (event) => {
                    if (this.gameUI && this.gameUI.gamificationPanel) {
                        this.gameUI.gamificationPanel.update({
                            score: event.scoring.score || 0,
                            combo: event.scoring.combo || 0,
                            multiplier: event.scoring.multiplier || 1
                        });
                    }
                });

                // Listen for achievements
                this.connector.onEvent('achievement', (event) => {
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'achievement', data: event });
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
        if (this.demoMode && this.demoMode.isRunning) {
            return; // Already running
        }

        this.isLiveMode = false;

        // Create DemoMode instance with game-specific options
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false,        // Continuous spawning for puzzle game
            projectCount: 4,           // Track 4 repositories
            gitCommandFrequency: 0.1,  // 10% git commands
            errorFrequency: 0.02,      // 2% errors
            baseSpawnDelay: 3000,      // 3 seconds between spawns
            minSpawnDelay: 1500        // Minimum 1.5 seconds
        });

        // Register demo projects in GameUI
        this.demoMode.demoProjects.forEach(project => {
            if (this.gameUI) {
                this.gameUI.addRepository({
                    name: project.name,
                    color: project.color
                });
            }
        });

        this.demoMode.start();
        this.showNotification('Demo Mode Active');
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
        }
    }

    toggleMode() {
        if (this.isLiveMode) {
            // Switch to demo mode
            if (this.connector) {
                this.connector.disconnect();
            }
            this.startDemoMode();
            const statusEl = document.getElementById('connectionStatus');
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            this.showNotification('Switched to Demo Mode');
        } else {
            // Try to connect to live mode
            this.stopDemoMode();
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
            const levelEl = document.getElementById('level');
            const bugsEl = document.getElementById('bugs');
            const killedEl = document.getElementById('killed');

            if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
            if (levelEl) levelEl.textContent = this.game.level;
            if (bugsEl) bugsEl.textContent = this.game.bugsRemaining;
            if (killedEl) killedEl.textContent = this.game.bugsKilled;

            // Update GameUI with demo mode metrics if in demo mode
            if (this.demoMode && this.demoMode.isRunning && this.gameUI) {
                const metrics = this.demoMode.getSessionMetrics();
                this.gameUI.updateSessionMetrics(metrics, metrics);
            }
        }, 100);
    }

    showNotification(message, type = 'info') {
        // Use GameUI notification if available
        if (this.gameUI) {
            this.gameUI.showNotification(message, type);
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

document.addEventListener('DOMContentLoaded', () => new BugExterminatorApp());
