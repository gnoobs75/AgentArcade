// Guitar Hero: Code Shred - Entry Point
// Uses shared DemoMode, GameUI, and GameConnector for consistent functionality

import { RhythmGame } from './RhythmGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CodeShredApp {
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
        this.game = new RhythmGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.initGameUI();
        this.setupLayoutManager();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
    }

    setupLayoutManager() {
        // Layout manager - Z key to edit panel positions
        this.layoutManager = new LayoutManager('rhythm-layout', {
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

    initGameUI() {
        // Initialize GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'neon' // Rock concert neon theme
        });

        // Connect game events to GameUI
        this.game.on('noteHit', (data) => {
            this.gameUI.logEvent(data.note?.task, 'success');
        });

        this.game.on('noteMissed', (data) => {
            this.gameUI.logEvent(data.note?.task, 'failed');
        });

        this.game.on('taskQueued', (task) => {
            // GameUI handles this via its own listener, but we can add extra handling here
            this.updateModeIndicator();
        });
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'CODE SHRED - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Code Shred',
            'A Guitar Hero-style rhythm game where Claude Code tool invocations create notes on the highway. Watch as your coding activity becomes a rock concert!',
            [
                {
                    title: 'Lane Mapping',
                    type: 'metrics',
                    metrics: [
                        { name: 'Green (Read)', description: 'Read, Grep, Glob operations' },
                        { name: 'Red (Write)', description: 'Write operations' },
                        { name: 'Yellow (Edit)', description: 'Edit, TodoWrite operations' },
                        { name: 'Blue (Bash)', description: 'Bash commands' },
                        { name: 'Orange (Task)', description: 'Task, WebFetch, WebSearch' }
                    ]
                },
                {
                    title: 'Scoring',
                    type: 'list',
                    items: [
                        'Perfect hit: 100 points x multiplier',
                        'Good hit: 50 points x multiplier',
                        'Multiplier increases with combo (up to 4x)',
                        'Star Power doubles points when active',
                        'Build combo to fill the rock meter!'
                    ]
                },
                {
                    title: 'Modes',
                    type: 'list',
                    items: [
                        'DEMO: Simulated events when server offline',
                        'LIVE: Real Claude Code tool invocations',
                        'Press L to toggle between modes'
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
                case 'l':
                    // Toggle between live and demo mode
                    this.toggleMode();
                    break;
                case ' ':
                    if (this.game.isPaused) {
                        this.game.resume();
                    } else {
                        this.game.pause();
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

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                // Setup connector event handlers
                this.connector.onEvent('connected', () => {
                    this.isLiveMode = true;
                    this.updateConnectionStatus('LIVE', 'connected');
                    this.showNotification('Connected to Claude Code');

                    // Stop demo mode if running
                    if (this.demoMode) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.updateConnectionStatus('OFFLINE', 'disconnected');
                    this.showNotification('Disconnected - switching to Demo');
                    this.startDemoMode();
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update GameUI with session metrics if available
                    if (event.sessionMetrics && this.gameUI) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                this.connector.onEvent('achievement', (data) => {
                    this.showNotification(`Achievement: ${data.name || 'Unlocked!'}`, 'achievement');
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'achievement', data });
                    }
                });

                this.connector.onEvent('scoring', (data) => {
                    // Sync score from server
                    if (data.scoring && this.game) {
                        // Allow server to update game score
                    }
                });

                await this.connector.connect();
                this.isLiveMode = true;
            } else {
                this.updateConnectionStatus('DEMO', 'disconnected');
                this.startDemoMode();
            }
        } catch (e) {
            console.warn('Connection failed:', e);
            this.updateConnectionStatus('DEMO', 'disconnected');
            this.startDemoMode();
        }
    }

    startDemoMode() {
        if (this.demoMode && this.demoMode.isRunning) {
            return; // Already running
        }

        this.isLiveMode = false;

        // Initialize DemoMode with rhythm game-specific options
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false, // Continuous spawning for rhythm game
            projectCount: 6,
            gitCommandFrequency: 0.15,
            errorFrequency: 0.03,
            baseSpawnDelay: 1200,
            minSpawnDelay: 600
        });

        this.demoMode.start();
        this.updateConnectionStatus('DEMO', 'disconnected');
        this.showNotification('Demo Mode - Simulated events');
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
            this.showNotification('Switched to Demo Mode');
        } else {
            // Try to switch to live mode
            this.stopDemoMode();
            this.tryConnect();
            this.showNotification('Attempting Live connection...');
        }
    }

    updateConnectionStatus(text, state) {
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            statusEl.innerHTML = `<span class="status-dot ${state}"></span> ${text}`;
        }
    }

    updateModeIndicator() {
        const modeBtn = document.getElementById('modeBtn');
        if (modeBtn) {
            modeBtn.textContent = this.isLiveMode ? '📡 LIVE' : '🎮 DEMO';
            modeBtn.className = this.isLiveMode ? 'mode-live' : 'mode-demo';
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.game.update(deltaTime);
        this.game.render();
        this.updateStats();

        requestAnimationFrame(() => this.gameLoop());
    }

    updateStats() {
        const scoreEl = document.getElementById('score');
        const comboEl = document.getElementById('combo');
        const multiplierEl = document.getElementById('multiplier');
        const streakEl = document.getElementById('streak');
        const rockGlow = document.getElementById('rockGlow');

        if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
        if (comboEl) comboEl.textContent = this.game.combo;
        if (multiplierEl) multiplierEl.textContent = `${this.game.multiplier}x`;
        if (streakEl) streakEl.textContent = this.game.notesHit;

        // Rock meter glow effect
        if (rockGlow) {
            if (this.game.rockMeter > 70) {
                rockGlow.classList.add('active');
            } else {
                rockGlow.classList.remove('active');
            }
        }

        // Update telemetry display if in demo mode
        if (this.demoMode && this.demoMode.isRunning && this.gameUI) {
            const demoMetrics = this.demoMode.getSessionMetrics();
            this.gameUI.updateSessionMetrics(demoMetrics, demoMetrics);
        }
    }

    showNotification(msg, type = 'info') {
        if (this.gameUI) {
            this.gameUI.showNotification(msg, type);
        } else {
            // Fallback notification
            const n = document.createElement('div');
            n.className = 'game-notification';
            n.textContent = msg;
            document.body.appendChild(n);
            setTimeout(() => { n.classList.add('fade-out'); setTimeout(() => n.remove(), 300); }, 1500);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => new CodeShredApp());
