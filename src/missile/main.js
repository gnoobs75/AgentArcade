// Agent Command - Main Entry Point

import { MissileGame } from './MissileGame.js';
import { MissileUI } from './MissileUI.js';
import { MissileLiveConnector } from './MissileLiveConnector.js';
import { MissileDemoMode } from './MissileDemoMode.js';

class AgentCommand {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize game
        this.game = new MissileGame(this.canvas, this.ctx);
        this.ui = new MissileUI(this.game);
        this.liveConnector = new MissileLiveConnector(this.game, this.ui);
        this.demoMode = new MissileDemoMode(this.game);

        this.isRunning = false;
        this.mode = 'idle'; // 'idle', 'demo', 'live'

        this.setupEventListeners();
        this.showTitleScreen();

        // Auto-connect to live server
        this.tryLiveConnect();
    }

    setupEventListeners() {
        document.getElementById('connectBtn').addEventListener('click', () => this.connectLive());
        document.getElementById('demoBtn').addEventListener('click', () => this.startDemoMode());

        // Game events
        this.game.on('missileIntercepted', (data) => this.ui.logIntel(data.task, 'intercepted'));
        this.game.on('missileImpact', (data) => {
            this.ui.logIntel(data.missile.task, 'impact');
            // Update the affected city card
            if (data.city) {
                this.ui.updateCity(data.city);
            }
        });
        this.game.on('missileSpawned', (data) => this.ui.logIntel(data.task, 'incoming'));
        this.game.on('companyRegistered', (data) => this.ui.addCity(data.city));
        this.game.on('cityDestroyed', (city) => this.ui.cityDestroyed(city));
        this.game.on('statsUpdate', (stats) => {
            this.ui.updateStats(stats);
            // Refresh all city cards to show updated health/stats
            this.ui.refreshAllCities(this.game);
        });
    }

    showTitleScreen() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Background
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, '#000');
        gradient.addColorStop(0.5, '#0a0a2a');
        gradient.addColorStop(1, '#1a0a3a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        // Stars
        for (let i = 0; i < 100; i++) {
            const x = (i * 137.5) % width;
            const y = (i * 73.3) % (height - 100);
            ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.5})`;
            ctx.fillRect(x, y, 2, 2);
        }

        // Title
        ctx.save();
        ctx.shadowColor = '#ff0066';
        ctx.shadowBlur = 30;
        ctx.fillStyle = '#ff0066';
        ctx.font = '32px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('AGENT COMMAND', width / 2, 150);
        ctx.restore();

        // Subtitle
        ctx.fillStyle = '#00ffff';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText('Missile Defense Visualizer', width / 2, 190);

        // Draw sample missile and explosion
        this.drawTitleAnimation(width / 2, 320);

        // Instructions
        ctx.fillStyle = '#888';
        ctx.font = '10px "Press Start 2P", monospace';
        const instructions = [
            'INCOMING MISSILES = AGENT TASKS',
            'CITIES = YOUR PROJECTS',
            'AUTO-DEFENSE ENABLED',
            '',
            'Click CONNECT or DEMO to begin'
        ];
        instructions.forEach((line, i) => {
            ctx.fillText(line, width / 2, 420 + i * 22);
        });

        // Connection status
        ctx.fillStyle = this.liveConnector?.connected ? '#00ff88' : '#666';
        ctx.font = '9px "Press Start 2P", monospace';
        ctx.fillText(
            this.liveConnector?.connected ? '● LIVE CONNECTED' : '○ AWAITING CONNECTION',
            width / 2, 530
        );
    }

    drawTitleAnimation(x, y) {
        const ctx = this.ctx;
        const time = Date.now() / 500;

        // Animated missile
        const missileY = y - 80 + Math.sin(time) * 10;
        ctx.fillStyle = '#ff0066';
        ctx.shadowColor = '#ff0066';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(x, missileY, 6, 0, Math.PI * 2);
        ctx.fill();

        // Trail
        ctx.strokeStyle = '#ff0066';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(x - 30, missileY - 50);
        ctx.lineTo(x, missileY);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Explosion
        const expRadius = 20 + Math.sin(time * 2) * 10;
        const expGrad = ctx.createRadialGradient(x, y + 20, 0, x, y + 20, expRadius);
        expGrad.addColorStop(0, '#fff');
        expGrad.addColorStop(0.4, '#00ff88');
        expGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = expGrad;
        ctx.beginPath();
        ctx.arc(x, y + 20, expRadius, 0, Math.PI * 2);
        ctx.fill();

        // Ground
        ctx.fillStyle = '#2a1a3a';
        ctx.fillRect(x - 100, y + 50, 200, 30);

        // City
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(x - 20, y + 30, 10, 20);
        ctx.fillRect(x - 5, y + 25, 15, 25);
        ctx.fillRect(x + 15, y + 35, 8, 15);

        ctx.shadowBlur = 0;
    }

    startGame() {
        this.isRunning = true;
        this.game.start();
        this.gameLoop();
    }

    startDemoMode() {
        this.mode = 'demo';
        this.startGame();
        this.demoMode.start();
        this.ui.showNotification('Demo Mode - Simulated attacks', 'info');
    }

    async tryLiveConnect() {
        try {
            await this.liveConnector.connect();
            this.ui.showNotification('Live server detected!', 'success');
        } catch (e) {
            // Server not running
        }
    }

    async connectLive() {
        this.ui.showMessage('Connecting to Command Center...');
        try {
            await this.liveConnector.connect();
            this.mode = 'live';
            this.startGame();
            this.ui.showMessage('LIVE MODE - Defending against real agent tasks!');
            this.ui.showNotification('Connected to live feed!', 'success');
        } catch (error) {
            this.ui.showMessage('Start tapper-server.js first');
            this.ui.showNotification('Server not found', 'warning');
        }
    }

    gameLoop() {
        if (!this.isRunning) return;

        this.game.update();
        this.game.render();

        requestAnimationFrame(() => this.gameLoop());
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.agentCommand = new AgentCommand();

    // Animate title screen
    function animateTitle() {
        if (!window.agentCommand.isRunning) {
            window.agentCommand.showTitleScreen();
        }
        requestAnimationFrame(animateTitle);
    }
    animateTitle();
});
