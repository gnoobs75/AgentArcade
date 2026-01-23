// Duck Hunt: Code Debugger - Entry Point
import { DuckHuntGame } from './DuckHuntGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class CodeDebuggerApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.helpSystem = null;
        this.lastTime = 0;

        this.init();
    }

    async init() {
        this.game = new DuckHuntGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
        this.updateStats();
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
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
                    this.showNotification('Connected!');
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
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
        // Demo mode handled internally by game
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
