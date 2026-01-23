// NASA Mission Control Dashboard - Entry Point
import { NasaDashboard } from './NasaDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class NasaApp {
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
        this.dashboard = new NasaDashboard(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'MISSION CONTROL - Help',
            theme: 'nasa'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            'NASA Mission Control',
            'A mission control dashboard showing Claude Code activity as spacecraft telemetry. Track your orbital coding mission!',
            [
                { name: 'Tools', description: 'Generate telemetry data' },
                { name: 'Radar', description: 'Shows activity blips' },
                { name: 'Graphs', description: 'CPU/MEM/NET monitoring' }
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
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> UPLINK';
                });
                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> NO SIGNAL';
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
            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task'];
            const tool = tools[Math.floor(Math.random() * tools.length)];
            this.dashboard.queueTask({ id: Date.now(), tool, project: 'Demo' });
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
}

document.addEventListener('DOMContentLoaded', () => new NasaApp());
