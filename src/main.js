// Agent Tapper - Main Entry Point
import { Game } from './game/Game.js';
import { AgentConnector } from './api/AgentConnector.js';
import { DemoMode } from './api/DemoMode.js';
import { LiveConnector } from './api/LiveConnector.js';
import { UIManager } from './ui/UIManager.js';
import { Dashboard } from './ui/Dashboard.js';
import { TavernConfig } from './tavern/TavernConfig.js';
import { ControlPanel } from './tavern/ControlPanel.js';
import { TokenDashboard } from './ui/components/TokenDashboard.js';
import { GamificationPanel } from './ui/components/GamificationPanel.js';
import { Timeline } from './ui/components/Timeline.js';

class AgentTapper {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize tavern configuration
        this.tavernConfig = new TavernConfig();

        // Initialize game with config
        this.game = new Game(this.canvas, this.ctx, this.tavernConfig);
        this.ui = new UIManager();
        this.dashboard = new Dashboard();
        this.agentConnector = new AgentConnector(this.game);
        this.liveConnector = new LiveConnector(this.game, this.ui, this.dashboard);
        this.demoMode = new DemoMode(this.game);

        // Initialize control panel
        this.controlPanel = new ControlPanel(this.tavernConfig, (effect) => {
            this.handleConfigUpdate(effect);
        });

        this.isRunning = false;
        this.mode = 'idle'; // 'idle', 'demo', 'connected', 'live'
        this.metricsVisible = false;

        // Initialize enhanced components
        this.initEnhancedComponents();

        this.setupEventListeners();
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

        // Game events - use Dashboard for task logging
        this.game.on('taskCompleted', (task) => this.logTaskToDashboard(task, 'completed'));
        this.game.on('taskFailed', (task) => this.logTaskToDashboard(task, 'failed'));
        this.game.on('taskStarted', (task) => this.logTaskToDashboard(task, 'in_progress'));
        this.game.on('scoreChanged', (score) => this.ui.updateScore(score));
        this.game.on('levelChanged', (level) => this.ui.updateLevel(level));
        this.game.on('gameOver', () => this.handleGameOver());
    }

    logTaskToDashboard(task, status) {
        // Add task to dashboard task log with proper entry rendering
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

        // Add to timeline
        if (this.timeline) {
            this.timeline.addEvent({
                tool: task?.tool,
                task: task,
                status: status,
                timestamp: Date.now()
            });
        }

        // Update token dashboard if metrics available
        if (this.tokenDashboard && task?.sessionMetrics) {
            this.tokenDashboard.update({
                inputTokens: task.sessionMetrics.inputTokens || 0,
                outputTokens: task.sessionMetrics.outputTokens || 0,
                cacheReadTokens: task.sessionMetrics.cacheReadTokens || 0,
                totalTokens: task.sessionMetrics.totalTokens || 0,
                estimatedCostUsd: task.sessionMetrics.estimatedCostUsd || 0,
                durationMs: task.sessionMetrics.durationMs || 0
            });
        }

        // Periodically refresh gamification state
        if (this._taskCount === undefined) this._taskCount = 0;
        this._taskCount++;
        if (this._taskCount % 10 === 0) {
            this.fetchGameState();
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

    initEnhancedComponents() {
        // Add component styles to page
        const styleEl = document.createElement('style');
        styleEl.textContent = `
            ${TokenDashboard.getStyles()}
            ${GamificationPanel.getStyles()}
            ${Timeline.getStyles()}

            #metrics-row {
                display: flex;
                gap: 15px;
                padding: 15px;
                background: rgba(0, 0, 0, 0.5);
                margin: 10px 0;
            }

            #metrics-row.hidden {
                display: none;
            }

            #token-dashboard-container {
                flex: 1;
                max-width: 350px;
            }

            #timeline-container {
                flex: 2;
            }

            #gamification-container {
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #333;
            }

            #gamification-container.hidden {
                display: none;
            }

            #gamification-container h4 {
                color: #ff8800;
                font-size: 10px;
                margin-bottom: 10px;
            }

            .panel-section {
                margin-top: 10px;
            }
        `;
        document.head.appendChild(styleEl);

        // Initialize TokenDashboard
        const tokenContainer = document.getElementById('token-dashboard-container');
        if (tokenContainer) {
            this.tokenDashboard = new TokenDashboard(tokenContainer);
        }

        // Initialize Timeline
        const timelineContainer = document.getElementById('timeline-container');
        if (timelineContainer) {
            this.timeline = new Timeline(timelineContainer);
        }

        // Initialize GamificationPanel
        const gamificationContainer = document.getElementById('gamification-panel');
        if (gamificationContainer) {
            this.gamificationPanel = new GamificationPanel(gamificationContainer);
        }

        // Setup metrics button
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => this.toggleMetricsPanel());
        }

        // Fetch initial game state
        this.fetchGameState();
    }

    async fetchGameState() {
        try {
            const response = await fetch('http://localhost:3001/gamestate');
            if (response.ok) {
                const state = await response.json();

                // Update gamification panel
                if (this.gamificationPanel) {
                    this.gamificationPanel.update({
                        score: state.scoring?.score || 0,
                        highScore: state.scoring?.highScore || 0,
                        combo: state.scoring?.combo || 0,
                        multiplier: state.scoring?.multiplier || 1,
                        streak: state.scoring?.streak || 0,
                        achievements: state.achievements,
                        challenges: state.challenges
                    });
                }

                // Update token dashboard
                if (this.tokenDashboard && state.metrics) {
                    this.tokenDashboard.update({
                        inputTokens: state.metrics.totalInputTokens || 0,
                        outputTokens: state.metrics.totalOutputTokens || 0,
                        cacheReadTokens: state.metrics.totalCacheReadTokens || 0,
                        totalTokens: state.metrics.totalTokens || 0,
                        estimatedCostUsd: state.metrics.totalCostUsd || 0,
                        durationMs: state.metrics.totalDurationMs || 0
                    });
                }
            }
        } catch (e) {
            // Server not available
        }
    }

    toggleMetricsPanel() {
        this.metricsVisible = !this.metricsVisible;

        // Toggle metrics row
        const metricsRow = document.getElementById('metrics-row');
        if (metricsRow) {
            metricsRow.classList.toggle('hidden', !this.metricsVisible);
        }

        // Toggle gamification panel
        const gamificationContainer = document.getElementById('gamification-container');
        if (gamificationContainer) {
            gamificationContainer.classList.toggle('hidden', !this.metricsVisible);
        }

        // Refresh game state when showing
        if (this.metricsVisible) {
            this.fetchGameState();
        }

        // Update button text
        const btn = document.getElementById('metricsBtn');
        if (btn) {
            btn.textContent = this.metricsVisible ? '📊 HIDE METRICS' : '📊 METRICS';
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
            '↑↓ or W/S  Move between lanes',
            'SPACE or D  Serve response',
            '← or A  Catch results',
            '',
            'Press SPACE to start'
        ];

        instructions.forEach((line, i) => {
            this.ctx.fillText(line, this.canvas.width / 2, 370 + i * 18);
        });

        // Connection status
        this.ctx.fillStyle = this.liveConnector?.connected ? '#00ff00' : '#666';
        this.ctx.font = '7px "Press Start 2P", monospace';
        this.ctx.fillText(
            this.liveConnector?.connected ? '● LIVE CONNECTED' : '○ CLICK CONNECT FOR LIVE MODE',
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
        this.demoMode.start();
        this.gameLoop();
        this.ui.showNotification('Demo Mode - Simulated agent activity', 'info');
    }

    async tryLiveConnect() {
        try {
            await this.liveConnector.connect();
            this.ui.showNotification('Live server detected!', 'success');
        } catch (e) {
            // Server not running, that's fine
        }
    }

    async connectLive() {
        this.ui.showMessage('Connecting to Tapper server...');
        try {
            await this.liveConnector.connect();
            this.mode = 'live';
            this.isRunning = true;
            this.game.start();
            this.gameLoop();
            this.ui.showMessage('LIVE MODE! Run Ralph Loop and watch the magic!');
            this.ui.showNotification('Connected to live agent feed!', 'success');
        } catch (error) {
            this.ui.showMessage('Start tapper-server.js first, then reconnect.');
            this.ui.showNotification('Server not found - run: node tapper-server.js', 'warning');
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
        this.ui.updateTaskCount(this.game.getActiveTaskCount());

        // Update agent panel
        const agentInfo = this.game.lanes.map(lane => lane.getAgentInfo());
        this.ui.updateAgentList(agentInfo);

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

        // High score check (local storage)
        const highScore = parseInt(localStorage.getItem('tapperHighScore') || '0');
        if (this.game.score > highScore) {
            localStorage.setItem('tapperHighScore', this.game.score.toString());
            this.ctx.fillStyle = '#ffd700';
            this.ctx.fillText('NEW HIGH SCORE!', this.canvas.width / 2, 360);
        } else {
            this.ctx.fillStyle = '#888';
            this.ctx.font = '10px "Press Start 2P", monospace';
            this.ctx.fillText(`High Score: ${highScore.toLocaleString()}`, this.canvas.width / 2, 360);
        }

        this.ctx.fillStyle = '#888';
        this.ctx.font = '10px "Press Start 2P", monospace';
        this.ctx.fillText('Press START to play again', this.canvas.width / 2, 420);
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
