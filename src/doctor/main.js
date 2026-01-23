// Dr. Mario: Bug Exterminator - Entry Point
import { DoctorGame } from './DoctorGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class BugExterminatorApp {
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
        this.game = new DoctorGame(this.canvas, this.ctx);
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

            const tools = ['Read', 'Write', 'Edit', 'Grep', 'Bash', 'Task'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.game.queueTask({
                id: Date.now(),
                tool: tool,
                project: 'Demo'
            });
        }, 2000 + Math.random() * 2000);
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

document.addEventListener('DOMContentLoaded', () => new BugExterminatorApp());
