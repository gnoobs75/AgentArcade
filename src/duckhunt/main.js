// Duck Hunt: Code Debugger - Entry Point
import { DuckHuntGame } from './DuckHuntGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class CodeDebuggerApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.helpSystem = null;
        this.demoMode = null;
        this.gameUI = null;
        this.lastTime = 0;
        this.isLiveMode = false;

        this.init();
    }

    async init() {
        this.game = new DuckHuntGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.setupGameUI();
        this.setupLayoutManager();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
        this.updateStats();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('duckhunt-layout', {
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

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'CODE DEBUGGER - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Code Debugger',
            'A Duck Hunt-style game where Claude Code tool invocations spawn flying bugs to shoot down. Watch as your coding activity turns into a retro hunting game!',
            [
                {
                    title: 'Bug Types',
                    type: 'metrics',
                    metrics: [
                        { name: 'Green Bugs', description: 'Read, Grep, Glob (500 pts)' },
                        { name: 'Red Bugs', description: 'Write, Edit (800 pts)' },
                        { name: 'Blue Bugs', description: 'Bash, Task, WebFetch (1000 pts)' }
                    ]
                },
                {
                    title: 'Gameplay',
                    type: 'list',
                    items: [
                        'Bugs fly across the screen automatically',
                        'Auto-aim tracks and shoots bugs',
                        '3 shots per round of bugs',
                        'Hit 60% to advance to next round',
                        'Perfect rounds earn 10,000 bonus!'
                    ]
                },
                {
                    title: 'The Dog',
                    type: 'list',
                    items: [
                        'Retrieves shot bugs (good boy!)',
                        'Laughs when bugs escape (bad dog!)',
                        'Points multiply by round number'
                    ]
                },
                {
                    title: 'Modes',
                    type: 'list',
                    items: [
                        'DEMO: Simulated coding activity',
                        'LIVE: Connected to Claude Code',
                        'Press D to toggle demo mode'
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
                case 'd':
                    // Toggle between demo and live mode
                    this.toggleDemoMode();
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

        // Demo toggle button
        const demoBtn = document.getElementById('demoBtn');
        if (demoBtn) {
            demoBtn.addEventListener('click', () => this.toggleDemoMode());
        }

        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            connectBtn.addEventListener('click', () => this.tryConnect());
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
        // Initialize GameUI for telemetry and repository tracking
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'retro'
        });

        // Connect game events to GameUI
        this.game.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
        });

        this.game.on('duckHit', (data) => {
            this.gameUI.logEvent(data.task, 'success');
        });

        this.game.on('duckEscaped', (data) => {
            this.gameUI.logEvent(data.task, 'escaped');
        });

        this.game.on('roundComplete', (data) => {
            this.gameUI.logEvent({
                tool: 'Round',
                project: 'Game',
                details: `Round ${data.round} complete: ${data.hits}/${data.total}`
            }, data.perfect ? 'perfect' : 'completed');
        });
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

                    // Stop demo mode if running
                    if (this.demoMode && this.demoMode.isRunning) {
                        this.demoMode.stop();
                    }
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.isLiveMode = false;
                    this.showNotification('Disconnected - Starting demo mode');
                    this.startDemoMode();
                });

                this.connector.onEvent('tool_use', (data) => {
                    // Update GameUI with session metrics when available
                    if (data.sessionMetrics) {
                        this.gameUI.updateSessionMetrics(data.sessionMetrics, data.globalMetrics);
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

        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> DEMO';

        // Create DemoMode with game-specific options
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false, // Continuous spawning for Duck Hunt
            projectCount: 4,
            gitCommandFrequency: 0.1,
            errorFrequency: 0.08, // More errors = more red ducks
            baseSpawnDelay: 2500,
            minSpawnDelay: 800
        });

        this.demoMode.start();
        this.isLiveMode = false;
        this.showNotification('Demo Mode Active');
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
        }
    }

    toggleDemoMode() {
        if (this.isLiveMode && this.connector) {
            // Currently in live mode - switch to demo
            this.showNotification('Switching to Demo Mode');
            this.startDemoMode();
        } else if (this.demoMode && this.demoMode.isRunning) {
            // Currently in demo mode - try to reconnect
            this.demoMode.stop();
            this.showNotification('Attempting to connect...');
            this.tryConnect();
        } else {
            // Not running anything - start demo
            this.startDemoMode();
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
            const roundEl = document.getElementById('round');
            const hitsEl = document.getElementById('hits');

            if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
            if (roundEl) roundEl.textContent = this.game.round;
            if (hitsEl) hitsEl.textContent = `${this.game.ducksHit}/${this.game.ducksPerRound}`;

            // Update demo mode stats if active
            if (this.demoMode && this.demoMode.isRunning) {
                const stats = this.demoMode.getStats();
                const sessionMetrics = this.demoMode.getSessionMetrics();

                // Update GameUI with demo metrics
                if (this.gameUI) {
                    this.gameUI.updateSessionMetrics(sessionMetrics, sessionMetrics);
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
}

document.addEventListener('DOMContentLoaded', () => new CodeDebuggerApp());
