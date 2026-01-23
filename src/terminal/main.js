// 80s Hacker Terminal Dashboard - Entry Point
import { TerminalDashboard } from './TerminalDashboard.js';
import { GameConnector } from '../shared/GameConnector.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class TerminalApp {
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
        this.dashboard = new TerminalDashboard(this.canvas, this.ctx);
        this.setupHelp();
        this.setupControls();
        this.setupUI();
        await this.tryConnect();
        this.dashboard.start();
        this.gameLoop();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'TERMINAL - Help',
            theme: 'retro'
        });

        this.helpSystem.setContent(HelpSystem.createDashboardHelp(
            '80s Hacker Terminal',
            'A retro green-screen terminal dashboard showing Claude Code activity as hacker commands. Each tool invocation generates authentic-looking system commands!',
            [
                { name: 'Read/Grep/Glob', description: 'File access commands' },
                { name: 'Write/Edit', description: 'Injection commands' },
                { name: 'Bash/Task', description: 'Remote exploits' }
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
                    this.showNotification(enabled ? 'AUDIO: ON' : 'AUDIO: OFF');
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
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot connected"></span> LINKED';
                    this.dashboard.addLine('[NET] CONNECTION ESTABLISHED', '#00ff00');
                });

                this.connector.onEvent('disconnected', () => {
                    if (statusEl) statusEl.innerHTML = '<span class="status-dot disconnected"></span> OFFLINE';
                    this.dashboard.addLine('[NET] CONNECTION LOST', '#ff0000');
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
            if (!this.dashboard.isRunning || !this.dashboard.booted) return;

            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task', 'Glob'];
            const tool = tools[Math.floor(Math.random() * tools.length)];

            this.dashboard.queueTask({
                id: Date.now(),
                tool: tool,
                project: 'Demo'
            });
        }, 1500 + Math.random() * 2000);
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
        this.dashboard.addLine(`[SYS] ${message}`, '#ffcc00');
    }
}

document.addEventListener('DOMContentLoaded', () => new TerminalApp());
