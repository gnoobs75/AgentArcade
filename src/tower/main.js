// Tower Defense: Repo Guardian - Entry Point
import { TowerGame } from './TowerGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class RepoGuardianApp {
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
        this.game = new TowerGame(this.canvas, this.ctx);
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
            title: 'REPO GUARDIAN - Help',
            theme: 'default'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'Repo Guardian',
            'A tower defense visualization where Claude Code tool invocations create defensive towers. Bugs and errors march toward your repository - defend it with the power of your tools!',
            [
                {
                    title: 'Tower Types',
                    type: 'metrics',
                    metrics: [
                        { name: 'Read (Scanner)', description: 'Fast fire rate, long range' },
                        { name: 'Write (Writer)', description: 'High damage, slow fire' },
                        { name: 'Edit (Editor)', description: 'Balanced stats' },
                        { name: 'Bash (Executor)', description: 'Massive damage, very slow' },
                        { name: 'Grep (Searcher)', description: 'Longest range' },
                        { name: 'Task (Tasker)', description: 'AOE damage' }
                    ]
                },
                {
                    title: 'Enemy Types',
                    type: 'metrics',
                    metrics: [
                        { name: 'Bug (Red)', description: 'Standard enemy' },
                        { name: 'Error (Orange)', description: '1.5x health' },
                        { name: 'Warning (Yellow)', description: 'Fast movement' },
                        { name: 'Virus (Purple)', description: '2x health, slow' }
                    ]
                },
                {
                    title: 'How It Works',
                    type: 'list',
                    items: [
                        'Each Claude tool invocation places a tower',
                        'Towers auto-target and fire at enemies',
                        'Enemies follow the path to your repo',
                        'Survive waves to earn higher scores!'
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
        }, 3000 + Math.random() * 5000);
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
            const livesEl = document.getElementById('lives');
            const towersEl = document.getElementById('towers');

            if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
            if (waveEl) waveEl.textContent = this.game.wave;
            if (livesEl) livesEl.textContent = this.game.lives;
            if (towersEl) towersEl.textContent = this.game.towers.length;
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

document.addEventListener('DOMContentLoaded', () => new RepoGuardianApp());
