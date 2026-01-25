// Tetris: Code Blocks - Entry Point
// Watch as tools become tetrominos building your code structure

import { TetrisGame } from './TetrisGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CodeBlocksApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.demoMode = null;
        this.gameUI = null;
        this.helpSystem = null;
        this.animationId = null;
        this.lastTime = 0;
        this.isLiveMode = false;

        this.init();
    }

    async init() {
        this.game = new TetrisGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.setupGameUI();
        this.setupLayoutManager();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
        this.updateStatus();
    }

    setupLayoutManager() {
        // Layout manager - Z key to edit panel positions
        this.layoutManager = new LayoutManager('tetris-layout', {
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
            title: 'CODE BLOCKS - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Code Blocks',
            'A Tetris-style visualization where Claude Code tool invocations become falling tetrominos. Each tool type maps to a different shape. Watch your code structure build block by block!',
            [
                {
                    title: 'Tool to Tetromino Mapping',
                    type: 'metrics',
                    metrics: [
                        { name: 'Read', description: 'I-piece (long reads)' },
                        { name: 'Write', description: 'O-piece (solid writes)' },
                        { name: 'Edit', description: 'T-piece (versatile edits)' },
                        { name: 'Grep', description: 'S-piece (search patterns)' },
                        { name: 'Glob', description: 'Z-piece (file patterns)' },
                        { name: 'Bash', description: 'J-piece (commands)' },
                        { name: 'Task', description: 'L-piece (tasks)' }
                    ]
                },
                {
                    title: 'Scoring',
                    type: 'metrics',
                    metrics: [
                        { name: '1 Line', description: '100 x level' },
                        { name: '2 Lines', description: '300 x level' },
                        { name: '3 Lines', description: '500 x level' },
                        { name: 'TETRIS (4)', description: '800 x level' },
                        { name: 'Hard Drop', description: '2 points per cell' }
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

        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            connectBtn.addEventListener('click', () => this.tryConnect());
        }

        const demoBtn = document.getElementById('demoBtn');
        if (demoBtn) {
            demoBtn.addEventListener('click', () => {
                if (this.demoMode && this.demoMode.isRunning) {
                    return;
                }
                this.startDemoMode();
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
    }

    setupGameUI() {
        // Initialize GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'default'
        });

        // Connect GameUI to game events
        // The game already extends BaseGame which has event emitter functionality
        // GameUI listens to 'taskQueued', 'companyRegistered', 'celebration', 'newError'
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
                    this.showNotification('Connected to live session!');

                    // Stop demo mode if it was running
                    if (this.demoMode && this.demoMode.isRunning) {
                        this.demoMode.stop();
                        this.demoMode = null;
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    this.isLiveMode = false;
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.showNotification('Disconnected - switching to demo mode');

                    // Start demo mode when disconnected
                    this.startDemoMode();
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    // Update GameUI with session metrics if available
                    if (event.sessionMetrics && this.gameUI) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }

                    // Log the event for timeline
                    if (this.gameUI) {
                        this.gameUI.logEvent(task, 'incoming');
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    this.showNotification(`Achievement: ${event.title || 'New achievement!'}`, 'achievement');
                    if (this.gameUI) {
                        this.gameUI.onCelebration({ type: 'achievement', data: event });
                    }
                });

                this.connector.onEvent('scoring', (event) => {
                    // Scoring updates are handled by connector updating game.score
                    if (event.scoring && event.scoring.comboMultiplier > 1) {
                        this.showNotification(`Combo x${event.scoring.comboMultiplier}!`);
                    }
                });

                this.connector.onEvent('git', (event) => {
                    // Git events trigger shields in the game
                    this.showNotification(`Git: ${event.gitType || 'operation'}`);
                });

                await this.connector.connect();

                // Fetch initial game state
                const state = await this.connector.fetchGameState();
                if (state && this.gameUI) {
                    this.gameUI.updateSessionMetrics(null, state.metrics?.global);
                }
            } else {
                if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
                this.startDemoMode();
            }
        } catch (e) {
            console.warn('Connection failed, starting demo mode:', e);
            if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';
            this.startDemoMode();
        }
    }

    startDemoMode() {
        if (this.demoMode && this.demoMode.isRunning) {
            return; // Already running
        }

        // Initialize DemoMode with game-specific options
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false, // Continuous spawning for Tetris
            projectCount: 4,
            gitCommandFrequency: 0.15,
            errorFrequency: 0.03,
            baseSpawnDelay: 3000, // Slower for Tetris pacing
            minSpawnDelay: 1500
        });

        this.demoMode.start();
        this.showNotification('Demo mode active');

        // Register demo projects with GameUI
        if (this.gameUI) {
            this.demoMode.demoProjects.forEach(project => {
                this.gameUI.addRepository({ name: project.name, color: project.color });
            });
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.game.update(deltaTime);
        this.game.render();

        this.animationId = requestAnimationFrame(() => this.gameLoop());
    }

    updateStatus() {
        setInterval(() => {
            const scoreEl = document.getElementById('score');
            const levelEl = document.getElementById('level');
            const linesEl = document.getElementById('lines');

            if (scoreEl) scoreEl.textContent = `SCORE: ${this.game.formatNumber(this.game.score)}`;
            if (levelEl) levelEl.textContent = `LEVEL: ${this.game.level}`;
            if (linesEl) linesEl.textContent = `LINES: ${this.game.linesCleared}`;

            // Update mode indicator
            const statusEl = document.getElementById('connectionStatus');
            if (statusEl && this.demoMode && this.demoMode.isRunning && !this.isLiveMode) {
                const stats = this.demoMode.getStats();
                // Could show demo stats here if desired
            }
        }, 100);
    }

    showNotification(message, type = 'info') {
        // Use GameUI notification if available
        if (this.gameUI) {
            this.gameUI.showNotification(message, type);
            return;
        }

        // Fallback to simple notification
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
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.connector) {
            this.connector.disconnect();
        }
        if (this.demoMode) {
            this.demoMode.stop();
        }
        if (this.gameUI) {
            this.gameUI.destroy();
        }
    }
}

document.addEventListener('DOMContentLoaded', () => new CodeBlocksApp());
