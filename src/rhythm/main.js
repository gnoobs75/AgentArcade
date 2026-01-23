// Guitar Hero: Code Shred - Entry Point
import { RhythmGame } from './RhythmGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class CodeShredApp {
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
        this.game = new RhythmGame(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.game.start();
        this.gameLoop();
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
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);
                this.connector.onEvent('connected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LIVE';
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

            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Task', 'Grep', 'Glob'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.game.queueTask({ id: Date.now(), tool, project: 'Demo' });
        }, 800 + Math.random() * 400);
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
    }

    showNotification(msg) {
        const n = document.createElement('div');
        n.className = 'game-notification';
        n.textContent = msg;
        document.body.appendChild(n);
        setTimeout(() => { n.classList.add('fade-out'); setTimeout(() => n.remove(), 300); }, 1500);
    }
}

document.addEventListener('DOMContentLoaded', () => new CodeShredApp());
