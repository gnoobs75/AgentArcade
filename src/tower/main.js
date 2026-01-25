// Tower Defense: Repo Guardian - Entry Point
// Uses shared DemoMode and GameUI classes for consistent behavior

import { TowerGame } from './TowerGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class RepoGuardianApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Core components
        this.game = null;
        this.connector = null;
        this.demoMode = null;
        this.ui = null;
        this.helpSystem = null;

        // App state
        this.mode = 'idle'; // 'idle', 'demo', 'live'
        this.isRunning = false;
        this.lastTime = 0;

        this.init();
    }

    init() {
        // Initialize the game engine
        this.game = new TowerGame(this.canvas, this.ctx);

        // Initialize UI manager with telemetry
        this.ui = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'default'
        });

        // Initialize demo mode
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false,
            projectCount: 6,
            gitCommandFrequency: 0.15,
            errorFrequency: 0.08,
            baseSpawnDelay: 3000,
            minSpawnDelay: 1000
        });

        // Initialize live connector
        this.connector = new GameConnector(this.game);

        // Setup systems
        this.setupHelp();
        this.setupControls();
        this.setupUIButtons();
        this.setupGameEvents();
        this.setupLayoutManager();

        // Show title screen initially
        this.showTitleScreen();
    }

    setupLayoutManager() {
        this.layoutManager = new LayoutManager('tower-layout', {
            selectors: ['#stats', '#controls', '#connectionStatus', '#towerPanel'],
            onEditModeChange: (isEditing) => {
                if (isEditing) {
                    this.game.pause();
                    this.showNotification('Layout Edit Mode - Drag panels, Z to save');
                } else {
                    this.game.resume();
                    this.showNotification('Layout saved!');
                }
            }
        });

        // Try to detect live server
        this.tryLiveConnect();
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
                },
                {
                    title: 'Controls',
                    type: 'list',
                    items: [
                        'SPACE / P - Pause/Resume game',
                        'M - Toggle sound on/off',
                        'H / ? - Show/hide this help',
                        'ESC - Return to arcade menu'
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
                    this.ui.showNotification(enabled ? 'Sound ON' : 'Sound OFF', 'info');
                    break;
                case ' ':
                case 'p':
                    if (this.isRunning) {
                        if (this.game.isPaused) {
                            this.game.resume();
                            this.ui.showNotification('RESUMED', 'info');
                        } else {
                            this.game.pause();
                            this.ui.showNotification('PAUSED', 'warning');
                        }
                    }
                    e.preventDefault();
                    break;
                case 'escape':
                    window.location.href = 'index.html';
                    break;
            }
        });
    }

    setupUIButtons() {
        // Help button
        const helpBtn = document.getElementById('helpBtn');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => this.helpSystem.toggle());
        }

        // Sound button
        const soundBtn = document.getElementById('soundBtn');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const enabled = this.game.sounds.toggle();
                soundBtn.textContent = enabled ? '🔊' : '🔇';
            });
        }

        // Demo button
        const demoBtn = document.getElementById('demoBtn');
        if (demoBtn) {
            demoBtn.addEventListener('click', () => this.startDemoMode());
        }

        // Connect button
        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            connectBtn.addEventListener('click', () => this.connectLive());
        }

        // Metrics button
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => {
                if (this.ui) {
                    this.ui.toggleMetrics();
                }
            });
        }
    }

    setupGameEvents() {
        // Tower placed events
        this.game.on('towerPlaced', (data) => {
            this.ui.logEvent(data.task, 'success');
        });

        // Enemy killed events
        this.game.on('enemyKilled', (data) => {
            // Update repository card if applicable
            if (data.project) {
                this.ui.updateRepositoryCard(data.project);
            }
        });

        // Wave events
        this.game.on('waveStart', (wave) => {
            this.ui.showNotification(`Wave ${wave} incoming!`, 'warning');
        });

        // Company/project registered
        this.game.on('companyRegistered', (data) => {
            this.ui.addRepository(data);
        });

        // Stats update
        this.game.on('statsUpdate', (stats) => {
            this.updateStatsDisplay();
        });

        // New error detected
        this.game.on('newError', (count) => {
            this.ui.showNotification(`${count} error(s) detected - spawning enemies!`, 'error');
        });
    }

    showTitleScreen() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear and draw background
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, '#0a0a1a');
        gradient.addColorStop(0.5, '#1a1a3a');
        gradient.addColorStop(1, '#0a1a2a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        // Draw stars
        for (let i = 0; i < 100; i++) {
            const x = (i * 137.5) % width;
            const y = (i * 73.3) % (height - 100);
            ctx.fillStyle = `rgba(255, 255, 255, ${0.2 + Math.random() * 0.5})`;
            ctx.fillRect(x, y, 2, 2);
        }

        // Draw grid lines
        ctx.strokeStyle = 'rgba(50, 100, 150, 0.15)';
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        for (let y = 0; y < height; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        // Title with glow
        ctx.save();
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 30;
        ctx.fillStyle = '#00ffff';
        ctx.font = '28px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('REPO GUARDIAN', width / 2, 130);
        ctx.restore();

        // Subtitle
        ctx.fillStyle = '#ff6644';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText('Tower Defense', width / 2, 165);

        // Draw sample tower and enemy
        this.drawTitleAnimation(width / 2, 300);

        // Instructions
        ctx.fillStyle = '#888';
        ctx.font = '10px "Press Start 2P", monospace';
        const instructions = [
            'TOOL INVOCATIONS = TOWERS',
            'BUGS & ERRORS = ENEMIES',
            'DEFEND YOUR REPOSITORY!',
            '',
            'Click CONNECT or DEMO to begin'
        ];
        instructions.forEach((line, i) => {
            ctx.fillText(line, width / 2, 420 + i * 22);
        });

        // Connection status
        ctx.fillStyle = this.connector?.connected ? '#00ff88' : '#666';
        ctx.font = '9px "Press Start 2P", monospace';
        ctx.fillText(
            this.connector?.connected ? '● LIVE CONNECTED' : '○ AWAITING CONNECTION',
            width / 2, 530
        );
    }

    drawTitleAnimation(x, y) {
        const ctx = this.ctx;
        const time = Date.now() / 500;

        // Draw a sample tower
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(x - 80, y, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x - 80, y, 18, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating turret
        ctx.save();
        ctx.translate(x - 80, y);
        ctx.rotate(time * 0.5);
        ctx.fillStyle = '#00ff88';
        ctx.fillRect(0, -4, 25, 8);
        ctx.restore();

        // Draw projectile
        const projX = x - 50 + Math.sin(time * 2) * 30;
        ctx.fillStyle = '#00ff88';
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(projX, y, 5, 0, Math.PI * 2);
        ctx.fill();

        // Draw enemy bug
        const enemyX = x + 60 + Math.cos(time) * 10;
        ctx.fillStyle = '#ff4444';
        ctx.shadowColor = '#ff4444';
        ctx.beginPath();
        ctx.ellipse(enemyX, y, 16, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bug antennae
        ctx.strokeStyle = '#ff4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(enemyX - 5, y - 8);
        ctx.lineTo(enemyX - 8, y - 16);
        ctx.moveTo(enemyX + 5, y - 8);
        ctx.lineTo(enemyX + 8, y - 16);
        ctx.stroke();

        // Path line
        ctx.strokeStyle = 'rgba(200, 150, 100, 0.3)';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(x - 120, y + 50);
        ctx.lineTo(x + 120, y + 50);
        ctx.stroke();
        ctx.setLineDash([]);

        // Repository at end
        ctx.fillStyle = '#ff4444';
        ctx.shadowBlur = 0;
        ctx.fillRect(x + 100, y + 35, 30, 30);
        ctx.fillStyle = '#ffffff';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('REPO', x + 115, y + 55);

        ctx.shadowBlur = 0;
    }

    startGame() {
        this.isRunning = true;
        this.game.start();
        this.gameLoop();
        this.updateStats();
    }

    startDemoMode() {
        if (this.mode !== 'idle') return;

        this.mode = 'demo';
        this.updateConnectionStatus('DEMO');
        this.startGame();
        this.demoMode.start();
        this.ui.showNotification('Demo Mode - Simulated attacks', 'info');
    }

    async tryLiveConnect() {
        try {
            const serverAvailable = await GameConnector.checkServer();
            if (serverAvailable) {
                this.ui.showNotification('Live server detected!', 'success');
            }
        } catch (e) {
            // Server not running
        }
    }

    async connectLive() {
        this.ui.showNotification('Connecting to Command Center...', 'info');

        try {
            // Setup connector event handlers
            this.connector.onEvent('connected', () => {
                this.updateConnectionStatus('LIVE');
                this.ui.showNotification('Connected to live feed!', 'success');
            });

            this.connector.onEvent('disconnected', () => {
                this.updateConnectionStatus('OFFLINE');
                this.ui.showNotification('Disconnected from server', 'warning');
            });

            this.connector.onEvent('tool', (data) => {
                // Log the event
                this.ui.logEvent(data.task, 'incoming');

                // Update session metrics if available
                if (data.event?.globalMetrics) {
                    this.ui.updateSessionMetrics(data.event.sessionMetrics, data.event.globalMetrics);
                }
            });

            this.connector.onEvent('achievement', (data) => {
                this.ui.showNotification(`Achievement: ${data.achievement?.name || 'Unlocked!'}`, 'success');
            });

            this.connector.onEvent('scoring', (data) => {
                if (data.scoring?.comboMultiplier >= 3) {
                    this.ui.showNotification(`Combo x${data.scoring.comboMultiplier}!`, 'success');
                }
            });

            await this.connector.connect();
            this.mode = 'live';
            this.startGame();

        } catch (error) {
            this.updateConnectionStatus('OFFLINE');
            this.ui.showNotification('Server not found - try Demo mode', 'warning');
        }
    }

    updateConnectionStatus(status) {
        const statusEl = document.getElementById('connectionStatus');
        if (!statusEl) return;

        const statusConfig = {
            'LIVE': { class: 'connected', text: 'LIVE' },
            'DEMO': { class: 'demo', text: 'DEMO' },
            'OFFLINE': { class: 'disconnected', text: 'OFFLINE' }
        };

        const config = statusConfig[status] || statusConfig['OFFLINE'];
        statusEl.innerHTML = `<span class="status-dot ${config.class}"></span> ${config.text}`;
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        if (this.isRunning) {
            this.game.update(deltaTime);
            this.game.render();
        } else {
            this.showTitleScreen();
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    updateStats() {
        setInterval(() => {
            this.updateStatsDisplay();
        }, 100);
    }

    updateStatsDisplay() {
        const scoreEl = document.getElementById('score');
        const waveEl = document.getElementById('wave');
        const livesEl = document.getElementById('lives');
        const towersEl = document.getElementById('towers');
        const killsEl = document.getElementById('kills');

        if (scoreEl) scoreEl.textContent = this.game.formatNumber(this.game.score);
        if (waveEl) waveEl.textContent = this.game.wave;
        if (livesEl) livesEl.textContent = this.game.lives;
        if (towersEl) towersEl.textContent = this.game.towers.length;
        if (killsEl) killsEl.textContent = this.game.enemiesKilled;
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.repoGuardian = new RepoGuardianApp();

    // Animate title screen until game starts
    function animateTitle() {
        if (!window.repoGuardian.isRunning) {
            window.repoGuardian.showTitleScreen();
        }
        requestAnimationFrame(animateTitle);
    }
    animateTitle();
});
