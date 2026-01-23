// Tetris: Code Blocks - Entry Point
// Watch as tools become tetrominos building your code structure

import { TetrisGame } from './TetrisGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class CodeBlocksApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.helpSystem = null;
        this.animationId = null;
        this.lastTime = 0;

        this.init();
    }

    async init() {
        this.game = new TetrisGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
        this.updateStatus();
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
        setInterval(() => {
            if (!this.game.isRunning || this.game.isPaused) return;

            const tools = ['Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash', 'Task'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.game.queueTask({
                id: Date.now(),
                tool: tool,
                project: 'Demo'
            });
        }, 3000 + Math.random() * 4000);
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

document.addEventListener('DOMContentLoaded', () => new CodeBlocksApp());
