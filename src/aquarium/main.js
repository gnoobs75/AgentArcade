// Pixel Aquarium Dashboard - Entry Point
import { AquariumDashboard } from './AquariumDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class AquariumApp {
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
        this.dashboard = new AquariumDashboard(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'AQUARIUM - Help',
            theme: 'aqua'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'Pixel Aquarium',
            'A relaxing pixel art aquarium where Claude Code activity spawns colorful fish. Watch your codebase swim by!',
            [
                { name: 'Read/Grep/Glob', description: 'Small fish' },
                { name: 'Write/Edit', description: 'Medium fish' },
                { name: 'Bash/Task', description: 'Large fish' }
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
                    this.dashboard.sounds.toggle();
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
            if (!this.dashboard.isRunning) return;
            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task', 'Glob'];
            const tool = tools[Math.floor(Math.random() * tools.length)];
            this.dashboard.queueTask({ id: Date.now(), tool, project: 'Demo' });
        }, 3000 + Math.random() * 4000);
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;
        this.dashboard.update(deltaTime);
        this.dashboard.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

document.addEventListener('DOMContentLoaded', () => new AquariumApp());
