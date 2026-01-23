// 1942: Code Squadron - Entry Point
import { ShooterGame } from './ShooterGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class CodeSquadronApp {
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
        this.game = new ShooterGame(this.canvas, this.ctx);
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
            const waveEl = document.getElementById('wave');
            const killsEl = document.getElementById('kills');
            const powerEl = document.getElementById('power');

            if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
            if (waveEl) waveEl.textContent = this.game.wave;
            if (killsEl) killsEl.textContent = this.game.enemiesKilled;
            if (powerEl) powerEl.textContent = '*'.repeat(this.game.player.powerLevel);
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
