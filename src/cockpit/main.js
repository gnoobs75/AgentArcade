// Spaceship Cockpit Dashboard - Entry Point
import { CockpitDashboard } from './CockpitDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class CockpitApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.dashboard = null;
        this.connector = null;
        this.helpSystem = null;
        this.lastTime = 0;

        this.init();
    }

    async init() {
        this.dashboard = new CockpitDashboard(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'COCKPIT - Help',
            theme: 'scifi'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'Spaceship Cockpit',
            'A sci-fi cockpit dashboard showing Claude Code activity as ship systems. Watch as your coding activity powers up the USS Claude!',
            [
                { name: 'Read/Grep/Glob', description: 'Powers SENSORS' },
                { name: 'Write/Edit', description: 'Powers ENGINE' },
                { name: 'Bash', description: 'Powers WEAPONS' },
                { name: 'Task', description: 'Engages WARP drive' }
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
                    const enabled = this.dashboard.sounds.toggle();
                    this.showNotification(enabled ? 'Sound ON' : 'Sound OFF');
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
                const enabled = this.dashboard.sounds.toggle();
                soundBtn.textContent = enabled ? '🔊' : '🔇';
            });
        }
    }

    async tryConnect() {
        const statusEl = document.getElementById('connectionStatus');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.dashboard);

                this.connector.onEvent('connected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> ONLINE';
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
            if (!this.dashboard.isRunning) return;

            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task', 'Glob'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.dashboard.queueTask({
                id: Date.now(),
                tool: tool,
                project: 'Demo'
            });
        }, 2000 + Math.random() * 3000);
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.dashboard.update(deltaTime);
        this.dashboard.render();

        requestAnimationFrame(() => this.gameLoop());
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

document.addEventListener('DOMContentLoaded', () => new CockpitApp());
