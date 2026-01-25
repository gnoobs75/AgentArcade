// Agent Tapper - Main Entry Point
// Updated to use shared DemoMode, GameUI, and GameConnector classes
import { Game } from './game/Game.js';
import { DemoMode } from './shared/DemoMode.js';
import { GameUI } from './shared/GameUI.js';
import { GameConnector } from './shared/GameConnector.js';
import { UIManager } from './ui/UIManager.js';
import { Dashboard } from './ui/Dashboard.js';
import { TavernConfig } from './tavern/TavernConfig.js';
import { ControlPanel } from './tavern/ControlPanel.js';

class AgentTapper {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize tavern configuration
        this.tavernConfig = new TavernConfig();

        // Initialize game with config
        this.game = new Game(this.canvas, this.ctx, this.tavernConfig);
        this.uiManager = new UIManager();
        this.dashboard = new Dashboard();

        // Use shared GameUI for telemetry display and repository tracking
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'retro'
        });

        // Use shared GameConnector for live WebSocket connection
        this.gameConnector = new GameConnector(this.game, {
            wsUrl: 'ws://localhost:8765/game',
            maxReconnectAttempts: 10,
            reconnectDelay: 2000
        });

        // Use shared DemoMode for demonstration
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: true,
            projectCount: 6,
            gitCommandFrequency: 0.2,
            errorFrequency: 0.05,
            baseSpawnDelay: 2000,
            minSpawnDelay: 500
        });

        // Initialize control panel
        this.controlPanel = new ControlPanel(this.tavernConfig, (effect) => {
            this.handleConfigUpdate(effect);
        });

        this.isRunning = false;
        this.mode = 'idle'; // 'idle', 'demo', 'connected', 'live'

        this.setupEventListeners();
        this.setupConnectorCallbacks();
        this.showTitleScreen();

        // Auto-connect to live server if available
        this.tryLiveConnect();
    }

    setupEventListeners() {
        // Button controls
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('demoBtn').addEventListener('click', () => this.startDemoMode());
        document.getElementById('connectBtn').addEventListener('click', () => this.connectLive());

        // Keyboard controls
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));

        // Game events - use Dashboard for task logging and GameUI for telemetry
        this.game.on('taskCompleted', (task) => this.onTaskEvent(task, 'completed'));
        this.game.on('taskFailed', (task) => this.onTaskEvent(task, 'failed'));
        this.game.on('taskStarted', (task) => this.onTaskEvent(task, 'in_progress'));
        this.game.on('scoreChanged', (score) => this.uiManager.updateScore(score));
        this.game.on('levelChanged', (level) => this.uiManager.updateLevel(level));
        this.game.on('gameOver', () => this.handleGameOver());
    }

    setupConnectorCallbacks() {
        // Listen for connector events
        this.gameConnector.onEvent('connected', () => {
            this.gameUI.showNotification('Connected to live agent feed!', 'success');
        });

        this.gameConnector.onEvent('disconnected', () => {
            this.gameUI.showNotification('Disconnected from server', 'warning');
        });

        this.gameConnector.onEvent('reconnecting', (attempt) => {
            this.gameUI.showNotification(`Reconnecting... (${attempt})`, 'info');
        });

        this.gameConnector.onEvent('tool', ({ task, event }) => {
            // Update GameUI with session metrics if available
            if (event.globalMetrics) {
                this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
            }

            // Track the event in Dashboard
            if (this.dashboard) {
                this.dashboard.trackTool(event);
            }
        });

        this.gameConnector.onEvent('achievement', (data) => {
            this.gameUI.showNotification(`Achievement: ${data.name}`, 'success');
            if (this.gameUI.gamificationPanel) {
                this.gameUI.gamificationPanel.showNotification('achievement', data);
            }
        });

        this.gameConnector.onEvent('scoring', (data) => {
            // Update game score from server
            if (data.scoring) {
                this.game.score = data.scoring.score || this.game.score;
            }
        });

        this.gameConnector.onEvent('git', (data) => {
            // Handle git events - trigger shields if supported
            this.gameUI.showNotification(`Git: ${data.gitType}`, 'info');
        });
    }

    onTaskEvent(task, status) {
        // Log to Dashboard task log
        const taskLog = document.getElementById('task-log');
        if (taskLog && this.dashboard) {
            const taskEntry = {
                ...task,
                timestamp: Date.now(),
                status: status
            };
            const entry = this.dashboard.renderTaskEntry(taskEntry);
            entry.classList.add(status);
            taskLog.insertBefore(entry, taskLog.firstChild);

            // Limit entries
            while (taskLog.children.length > 50) {
                taskLog.removeChild(taskLog.lastChild);
            }
        }

        // Track via GameUI for telemetry and repository metrics
        this.gameUI.logEvent(task, status);

        // Update token dashboard if metrics available (from demo mode)
        if (task?.sessionMetrics && this.gameUI.tokenDashboard) {
            this.gameUI.tokenDashboard.update({
                inputTokens: task.sessionMetrics.totalInputTokens || 0,
                outputTokens: task.sessionMetrics.totalOutputTokens || 0,
                cacheReadTokens: task.sessionMetrics.totalCacheReadTokens || 0,
                totalTokens: task.sessionMetrics.totalTokens || 0,
                estimatedCostUsd: task.sessionMetrics.estimatedCostUsd || 0,
                durationMs: task.sessionMetrics.durationMs || 0
            });
        }
    }

    handleKeyDown(e) {
        // Global shortcuts
        if (e.code === 'Escape') {
            this.controlPanel.toggle();
            return;
        }

        if (!this.isRunning) {
            // Start on any key from title screen
            if (e.code === 'Space' || e.code === 'Enter') {
                this.startDemoMode();
            }
            return;
        }

        switch (e.code) {
            case 'ArrowUp':
            case 'KeyW':
                this.game.moveBartender(-1);
                e.preventDefault();
                break;
            case 'ArrowDown':
            case 'KeyS':
                this.game.moveBartender(1);
                e.preventDefault();
                break;
            case 'Space':
            case 'KeyD':
                this.game.serveBeer();
                e.preventDefault();
                break;
            case 'ArrowLeft':
            case 'KeyA':
                this.game.catchMug();
                e.preventDefault();
                break;
        }
    }

    handleKeyUp(e) {
        // Can be used for continuous actions if needed
    }

    handleConfigUpdate(effect) {
        // Apply theme changes
        this.game.applyConfig(this.tavernConfig);

        // Handle special effects
        if (effect === 'partyMode') {
            this.game.triggerPartyMode();
        } else if (effect === 'rainbowBurst') {
            this.game.triggerRainbowBurst();
        } else if (effect === 'slowMo') {
            this.game.setTimeScale(0.3);
            setTimeout(() => this.game.setTimeScale(1), 5000);
        } else if (effect === 'turbo') {
            this.game.setTimeScale(2);
            setTimeout(() => this.game.setTimeScale(1), 5000);
        }
    }

    showTitleScreen() {
        const theme = this.tavernConfig.getTheme();

        this.ctx.fillStyle = theme.background;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw title with glow
        this.ctx.save();
        this.ctx.shadowColor = theme.accent;
        this.ctx.shadowBlur = 20;
        this.ctx.fillStyle = theme.accent;
        this.ctx.font = '28px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('AGENT TAPPER', this.canvas.width / 2, 140);
        this.ctx.restore();

        // Draw subtitle
        this.ctx.fillStyle = '#00ffff';
        this.ctx.font = '10px "Press Start 2P", monospace';
        this.ctx.fillText('Claude Agent Visualizer', this.canvas.width / 2, 175);

        // Draw animated beer mug
        this.drawAnimatedMug(this.canvas.width / 2, 280);

        // Draw instructions
        this.ctx.fillStyle = '#888';
        this.ctx.font = '8px "Press Start 2P", monospace';
        const instructions = [
            'W/S or Arrows  Move between lanes',
            'SPACE or D  Serve response',
            'A or Left  Catch results',
            '',
            'Press SPACE to start'
        ];

        instructions.forEach((line, i) => {
            this.ctx.fillText(line, this.canvas.width / 2, 370 + i * 18);
        });

        // Connection status
        this.ctx.fillStyle = this.gameConnector?.connected ? '#00ff00' : '#666';
        this.ctx.font = '7px "Press Start 2P", monospace';
        this.ctx.fillText(
            this.gameConnector?.connected ? '* LIVE CONNECTED' : 'o CLICK CONNECT FOR LIVE MODE',
            this.canvas.width / 2,
            460
        );
    }

    drawAnimatedMug(x, y) {
        const time = Date.now() / 500;
        const bounce = Math.sin(time) * 5;

        // Mug body
        this.ctx.fillStyle = '#d4a574';
        this.ctx.fillRect(x - 25, y + bounce, 50, 60);

        // Beer
        const theme = this.tavernConfig.getTheme();
        this.ctx.fillStyle = theme.beerColor;
        this.ctx.fillRect(x - 20, y + 15 + bounce, 40, 40);

        // Foam with animation
        this.ctx.fillStyle = theme.foamColor;
        this.ctx.fillRect(x - 20, y + 5 + bounce, 40, 15);

        // Foam bubbles
        this.ctx.beginPath();
        this.ctx.arc(x - 10 + Math.sin(time * 2) * 3, y + bounce, 8, 0, Math.PI * 2);
        this.ctx.arc(x + 10 + Math.cos(time * 2) * 3, y - 2 + bounce, 10, 0, Math.PI * 2);
        this.ctx.arc(x + Math.sin(time * 3) * 2, y + 5 + bounce, 6, 0, Math.PI * 2);
        this.ctx.fill();

        // Handle
        this.ctx.fillStyle = '#b8956e';
        this.ctx.fillRect(x + 25, y + 12 + bounce, 12, 36);
        this.ctx.fillRect(x + 32, y + 18 + bounce, 8, 24);

        // Shine
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.fillRect(x - 18, y + 20 + bounce, 6, 25);
    }

    startGame() {
        this.mode = 'game';
        this.isRunning = true;
        this.game.start();
        this.gameLoop();
    }

    startDemoMode() {
        this.mode = 'demo';
        this.isRunning = true;
        this.game.start();

        // Register demo projects via GameUI for repository tracking
        const demoProjects = [
            { name: 'AgentArcade', color: '#00ffff' },
            { name: 'WebApp', color: '#ff00ff' },
            { name: 'Backend', color: '#00ff88' },
            { name: 'MobileApp', color: '#ffff00' },
            { name: 'DevOps', color: '#ff6600' },
            { name: 'Analytics', color: '#6699ff' }
        ];

        demoProjects.forEach(project => {
            this.gameUI.addRepository(project);
        });

        this.demoMode.start();
        this.gameLoop();
        this.gameUI.showNotification('Demo Mode - Simulated agent activity', 'info');
    }

    async tryLiveConnect() {
        try {
            const serverAvailable = await GameConnector.checkServer();
            if (serverAvailable) {
                this.gameUI.showNotification('Live server detected!', 'success');
            }
        } catch (e) {
            // Server not running, that's fine
        }
    }

    async connectLive() {
        this.uiManager.showMessage('Connecting to Tapper server...');
        try {
            await this.gameConnector.connect();

            // Enable live mode on game - no NPC spawning
            this.game.setLiveMode(true);

            // Fetch initial game state
            const state = await this.gameConnector.fetchGameState();
            if (state) {
                // Update GameUI with initial metrics
                if (state.metrics) {
                    this.gameUI.updateSessionMetrics(null, state.metrics);
                }
                // Update gamification panel
                if (state.scoring && this.gameUI.gamificationPanel) {
                    this.gameUI.gamificationPanel.update({
                        score: state.scoring.score || 0,
                        highScore: state.scoring.highScore || 0,
                        combo: state.scoring.combo || 0,
                        multiplier: state.scoring.multiplier || 1,
                        streak: state.scoring.streak || 0,
                        achievements: state.achievements,
                        challenges: state.challenges
                    });
                }
            }

            this.mode = 'live';
            this.isRunning = true;
            this.game.start();
            this.gameLoop();
            this.uiManager.showMessage('LIVE MODE! Run Ralph Loop and watch the magic!');
            this.gameUI.showNotification('Connected to live agent feed!', 'success');
        } catch (error) {
            this.uiManager.showMessage('Start tapper-server.js first, then reconnect.');
            this.gameUI.showNotification('Server not found - run: node tapper-server.js', 'warning');
        }
    }

    gameLoop() {
        if (!this.isRunning) return;

        const gameMode = this.tavernConfig.getGameMode();

        // Handle zen mode (auto-play)
        if (gameMode.autoPlay) {
            this.autoPlay();
        }

        this.game.update();
        this.game.render();
        this.uiManager.updateTaskCount(this.game.getActiveTaskCount());

        // Update agent panel
        const agentInfo = this.game.lanes.map(lane => lane.getAgentInfo());
        this.uiManager.updateAgentList(agentInfo);

        // Show active sessions from connector
        if (this.mode === 'live' && this.gameConnector.connected) {
            const activeSessions = this.gameConnector.getActiveSessions();
            // Could display active session count somewhere
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    autoPlay() {
        // Simple AI to auto-serve
        this.game.lanes.forEach((lane, i) => {
            if (lane.patrons.length > 0 && lane.beers.length === 0) {
                // Move to this lane and serve
                while (this.game.currentLane !== i) {
                    this.game.moveBartender(this.game.currentLane < i ? 1 : -1);
                }
                this.game.serveBeer();
            }
            // Auto-catch mugs
            if (lane.mugs.length > 0 && lane.mugs[0].x < 100) {
                while (this.game.currentLane !== i) {
                    this.game.moveBartender(this.game.currentLane < i ? 1 : -1);
                }
                this.game.catchMug();
            }
        });
    }

    handleGameOver() {
        this.isRunning = false;
        if (this.mode === 'demo') {
            this.demoMode.stop();
        }

        const theme = this.tavernConfig.getTheme();

        // Show game over screen
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.save();
        this.ctx.shadowColor = '#ff0000';
        this.ctx.shadowBlur = 30;
        this.ctx.fillStyle = '#ff0000';
        this.ctx.font = '28px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('GAME OVER', this.canvas.width / 2, 180);
        this.ctx.restore();

        this.ctx.fillStyle = '#fff';
        this.ctx.font = '12px "Press Start 2P", monospace';
        this.ctx.fillText(`Final Score: ${this.game.score.toLocaleString()}`, this.canvas.width / 2, 250);
        this.ctx.fillText(`Tasks Completed: ${this.game.tasksCompleted}`, this.canvas.width / 2, 280);
        this.ctx.fillText(`Tasks Failed: ${this.game.tasksFailed}`, this.canvas.width / 2, 310);

        // Show demo mode stats if applicable
        if (this.mode === 'demo') {
            const demoStats = this.demoMode.getStats();
            this.ctx.fillStyle = '#888';
            this.ctx.font = '9px "Press Start 2P", monospace';
            this.ctx.fillText(`Waves: ${demoStats.waveNumber} | Tasks Spawned: ${demoStats.tasksSpawned}`, this.canvas.width / 2, 340);
        }

        // High score check (local storage)
        const highScore = parseInt(localStorage.getItem('tapperHighScore') || '0');
        if (this.game.score > highScore) {
            localStorage.setItem('tapperHighScore', this.game.score.toString());
            this.ctx.fillStyle = '#ffd700';
            this.ctx.font = '12px "Press Start 2P", monospace';
            this.ctx.fillText('NEW HIGH SCORE!', this.canvas.width / 2, 380);
        } else {
            this.ctx.fillStyle = '#888';
            this.ctx.font = '10px "Press Start 2P", monospace';
            this.ctx.fillText(`High Score: ${highScore.toLocaleString()}`, this.canvas.width / 2, 380);
        }

        this.ctx.fillStyle = '#888';
        this.ctx.font = '10px "Press Start 2P", monospace';
        this.ctx.fillText('Press START to play again', this.canvas.width / 2, 430);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.agentTapper = new AgentTapper();

    // Re-render title screen with animation
    function animateTitle() {
        if (!window.agentTapper.isRunning) {
            window.agentTapper.showTitleScreen();
        }
        requestAnimationFrame(animateTitle);
    }
    animateTitle();
});
