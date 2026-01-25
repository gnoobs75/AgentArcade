// Tamagotchi Cabinet - Main Entry Point
// Claude-Gotchi: A virtual pet that thrives on your coding activity

import { TamagotchiGame } from './TamagotchiGame.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { GameConnector } from '../shared/GameConnector.js';
import { LayoutManager } from '../shared/LayoutManager.js';

class TamagotchiApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize game
        this.game = new TamagotchiGame(this.canvas, this.ctx);

        // Create a game adapter that bridges TamagotchiGame to shared class interfaces
        this.gameAdapter = this.createGameAdapter();

        // UI elements
        this.statusEl = document.getElementById('status');
        this.statsEl = document.getElementById('stats');

        // Mode state
        this.mode = 'connecting'; // 'connecting', 'live', 'demo'
        this.demoMode = null;
        this.connector = null;
        this.gameUI = null;

        // Repository tracking
        this.repositories = new Map();
        this.taskHistory = [];

        // Layout manager - Z key to edit positions
        this.layoutManager = new LayoutManager('tamagotchi-layout', {
            selectors: [
                '#stats',
                '#controls',
                '.notification',
                '#status'
            ],
            onEditModeChange: (isEditing) => {
                if (isEditing) {
                    this.showNotification('Layout Edit Mode - Drag panels, Z to save', 'info');
                } else {
                    this.showNotification('Layout saved!', 'success');
                }
            }
        });

        this.setupEventListeners();
        this.setupSharedClasses();
        this.startGameLoop();

        // Update stats display
        this.updateStatsDisplay();
        setInterval(() => this.updateStatsDisplay(), 1000);
    }

    // Create an adapter that makes TamagotchiGame compatible with shared class interfaces
    createGameAdapter() {
        const self = this;
        const callbacks = {};

        return {
            // Required by DemoMode - queue a task
            queueTask: (task) => {
                // Feed the pet with the task
                self.game.feedTask(task);

                // Track repository
                if (task.project) {
                    self.trackRepository(task.project, task);
                }

                // Store in history
                self.taskHistory.unshift({
                    task,
                    timestamp: Date.now()
                });
                if (self.taskHistory.length > 100) {
                    self.taskHistory.pop();
                }

                // Check for errors in event data
                if (task.isError || task.eventData?.sessionMetrics?.errorCount > 0) {
                    self.game.handleError(task.eventData?.sessionMetrics?.errors?.[0] || 'Error detected');
                }

                // Check for git commit
                const cmd = task.tool_input?.command || task.eventData?.tool_input?.command || '';
                if (cmd.includes('git commit')) {
                    const match = cmd.match(/-m\s+["']([^"']+)["']/);
                    self.game.handleCommit(match ? match[1] : 'Commit');
                }

                // Emit for GameUI
                this.emit('taskQueued', task);
            },

            // Required by DemoMode - register a company/repository
            registerCompany: (name, color) => {
                self.repositories.set(name, { name, color, taskCount: 0 });
                this.emit('companyRegistered', { name, color });
            },

            // Required by DemoMode - trigger shield (git operations)
            triggerShield: (project, type) => {
                // Git operations make the pet happy
                if (type === 'commit') {
                    self.game.handleCommit(`Git ${type}`);
                } else if (type === 'push' || type === 'merge') {
                    self.game.pet.happiness = Math.min(100, self.game.pet.happiness + 15);
                    self.game.pet.mood = 'celebrating';
                    setTimeout(() => {
                        if (self.game.pet.mood === 'celebrating') {
                            self.game.pet.mood = 'happy';
                        }
                    }, 3000);
                }
            },

            // Required by GameConnector - update metrics from server
            updateMetrics: (event) => {
                if (event.globalMetrics && self.gameUI) {
                    self.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                }
            },

            // Required by GameConnector - trigger celebration
            triggerCelebration: (type, data) => {
                if (type === 'achievement' || type === 'challenge') {
                    self.game.pet.mood = 'celebrating';
                    self.game.pet.happiness = Math.min(100, self.game.pet.happiness + 10);
                    setTimeout(() => {
                        if (self.game.pet.mood === 'celebrating') {
                            self.game.pet.mood = 'happy';
                        }
                    }, 3000);
                }
                this.emit('celebration', { type, data });
            },

            // Event system for GameUI
            on: (event, callback) => {
                if (!callbacks[event]) {
                    callbacks[event] = [];
                }
                callbacks[event].push(callback);
            },

            emit: (event, data = {}) => {
                if (callbacks[event]) {
                    callbacks[event].forEach(cb => cb(data));
                }
            }
        };
    }

    trackRepository(name, task) {
        if (!this.repositories.has(name)) {
            this.repositories.set(name, {
                name,
                color: this.getRandomColor(),
                taskCount: 0
            });
        }
        const repo = this.repositories.get(name);
        repo.taskCount++;
    }

    getRandomColor() {
        const colors = ['#00ffff', '#ff00ff', '#00ff88', '#ffff00', '#ff6600', '#6699ff'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    setupEventListeners() {
        // Click to revive dead pet
        this.canvas.addEventListener('click', () => {
            if (this.game.pet.isDead) {
                this.game.revive();
            }
        });

        // Rename button
        document.getElementById('renameBtn')?.addEventListener('click', () => {
            const newName = prompt('Enter new name for your pet:', this.game.pet.name);
            if (newName && newName.trim()) {
                this.game.rename(newName.trim());
            }
        });

        // Connect button - toggle between demo and live
        document.getElementById('connectBtn')?.addEventListener('click', () => {
            this.toggleMode();
        });

        // Demo button
        document.getElementById('demoBtn')?.addEventListener('click', () => {
            this.startDemoMode();
        });

        // Metrics button
        document.getElementById('metricsBtn')?.addEventListener('click', () => {
            if (this.gameUI) {
                this.gameUI.toggleMetrics();
            }
        });

        // Sound toggle with M key
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) {
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
                const mode = this.game.cycleSoundMode();
                const modeNames = { full: 'Sound: ON', minimal: 'Sound: Minimal', mute: 'Sound: OFF' };
                this.showNotification(modeNames[mode] || mode, 'info');
            }
        });

        // Game events
        this.game.on('evolution', (data) => {
            this.showNotification(`Evolved to ${this.game.getEvolutionName()}!`, 'evolution');
        });

        this.game.on('death', () => {
            this.showNotification('Your pet has died! Click to revive.', 'death');
        });

        this.game.on('revive', () => {
            this.showNotification('Pet revived!', 'revive');
        });

        this.game.on('commit', (data) => {
            this.showNotification(`Git commit: ${data.message}`, 'commit');
        });

        this.game.on('eating', (data) => {
            // Visual feedback when pet is fed
            if (this.gameUI) {
                this.gameUI.logEvent({ tool: data.tool }, 'success');
            }
        });
    }

    async setupSharedClasses() {
        // Initialize GameUI for telemetry display
        this.gameUI = new GameUI(this.gameAdapter, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'retro' // Game Boy style theme
        });

        // Try to connect to live server first
        await this.tryLiveConnect();
    }

    async tryLiveConnect() {
        this.updateStatus('Connecting...');

        try {
            // Check if server is available
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                await this.startLiveMode();
            } else {
                // No server - start demo mode automatically
                this.showNotification('Server not available - Starting Demo Mode', 'info');
                this.startDemoMode();
            }
        } catch (e) {
            console.log('Connection failed, starting demo mode:', e);
            this.startDemoMode();
        }
    }

    async startLiveMode() {
        // Stop demo mode if running
        this.stopDemoMode();

        // Create and connect GameConnector
        this.connector = new GameConnector(this.gameAdapter, {
            wsUrl: 'ws://localhost:8765/game'
        });

        // Setup connector event handlers
        this.connector.onEvent('connected', () => {
            this.mode = 'live';
            this.updateStatus('Live Mode - Connected');
            this.showNotification('Connected to Claude session!', 'success');
        });

        this.connector.onEvent('disconnected', () => {
            this.updateStatus('Disconnected');
        });

        this.connector.onEvent('reconnecting', (attempt) => {
            this.updateStatus(`Reconnecting (${attempt})...`);
        });

        this.connector.onEvent('maxReconnectAttempts', () => {
            this.showNotification('Lost connection - Starting Demo Mode', 'warning');
            this.startDemoMode();
        });

        this.connector.onEvent('tool', ({ task, event }) => {
            // Update GameUI with telemetry
            if (this.gameUI && event.globalMetrics) {
                this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
            }
        });

        this.connector.onEvent('achievement', (event) => {
            this.showNotification(`Achievement: ${event.name || 'Unlocked!'}`, 'achievement');
        });

        this.connector.onEvent('challenge', (event) => {
            this.showNotification(`Challenge Complete!`, 'challenge');
        });

        try {
            await this.connector.connect();
        } catch (e) {
            console.log('Failed to connect:', e);
            this.showNotification('Connection failed - Starting Demo Mode', 'warning');
            this.startDemoMode();
        }
    }

    startDemoMode() {
        // Stop any existing connections
        if (this.connector) {
            this.connector.disconnect();
            this.connector = null;
        }

        // Stop existing demo mode if any
        this.stopDemoMode();

        this.mode = 'demo';
        this.updateStatus('Demo Mode');

        // Create demo mode with wave-based spawning disabled for steady stream
        this.demoMode = new DemoMode(this.gameAdapter, {
            waveEnabled: false,
            projectCount: 4,
            gitCommandFrequency: 0.25,  // More git commits for pet happiness
            errorFrequency: 0.03,        // Low errors to keep pet healthy
            baseSpawnDelay: 3000,        // Steady feeding rate
            minSpawnDelay: 1500
        });

        this.demoMode.start();
        this.showNotification('Demo Mode started - Watch your pet grow!', 'demo');
    }

    stopDemoMode() {
        if (this.demoMode) {
            this.demoMode.stop();
            this.demoMode = null;
        }
    }

    toggleMode() {
        if (this.mode === 'demo') {
            // Try to connect to live
            this.tryLiveConnect();
        } else if (this.mode === 'live') {
            // Switch to demo
            this.startDemoMode();
        } else {
            // Connecting - try again
            this.tryLiveConnect();
        }
    }

    updateStatus(text) {
        if (this.statusEl) {
            this.statusEl.textContent = text;
            this.statusEl.className = this.mode === 'live' ? 'connected' :
                                      this.mode === 'demo' ? 'demo' : 'disconnected';
        }

        // Update connect button text
        const connectBtn = document.getElementById('connectBtn');
        if (connectBtn) {
            if (this.mode === 'live') {
                connectBtn.textContent = 'Switch to Demo';
            } else if (this.mode === 'demo') {
                connectBtn.textContent = 'Try Live Connect';
            } else {
                connectBtn.textContent = 'Reconnect';
            }
        }
    }

    updateStatsDisplay() {
        if (!this.statsEl) return;

        const pet = this.game.pet;

        // Get demo or live metrics
        let tokenInfo = '';
        if (this.mode === 'demo' && this.demoMode) {
            const metrics = this.demoMode.getSessionMetrics();
            tokenInfo = `
                <div class="stat-row">
                    <span>Tokens:</span>
                    <span>${this.formatNumber(metrics.totalTokens)}</span>
                </div>
                <div class="stat-row">
                    <span>Cost:</span>
                    <span>$${metrics.estimatedCostUsd.toFixed(4)}</span>
                </div>
            `;
        } else if (this.connector && this.connector.lastMetrics) {
            const metrics = this.connector.lastMetrics;
            tokenInfo = `
                <div class="stat-row">
                    <span>Tokens:</span>
                    <span>${this.formatNumber(metrics.totalTokens || 0)}</span>
                </div>
                <div class="stat-row">
                    <span>Cost:</span>
                    <span>$${(metrics.totalCostUsd || 0).toFixed(4)}</span>
                </div>
            `;
        }

        // Repository count
        const repoCount = this.repositories.size;

        this.statsEl.innerHTML = `
            <div class="stat-row">
                <span>Tasks Fed:</span>
                <span>${pet.totalTasksFed}</span>
            </div>
            <div class="stat-row">
                <span>Age:</span>
                <span>${pet.age} days</span>
            </div>
            <div class="stat-row">
                <span>Evolution:</span>
                <span>${this.game.getEvolutionName()}</span>
            </div>
            <div class="stat-row">
                <span>Personality:</span>
                <span>${pet.personality || 'Developing...'}</span>
            </div>
            <div class="stat-row">
                <span>Repos:</span>
                <span>${repoCount}</span>
            </div>
            <div class="stat-row">
                <span>Deaths:</span>
                <span>${pet.deathCount}</span>
            </div>
            ${tokenInfo}
        `;
    }

    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    showNotification(text, type) {
        const notif = document.getElementById('notification');
        if (notif) {
            notif.textContent = text;
            notif.className = `notification ${type}`;
            notif.classList.remove('hidden');

            setTimeout(() => {
                notif.classList.add('hidden');
            }, 3000);
        }
    }

    startGameLoop() {
        let lastTime = 0;

        const loop = (timestamp) => {
            const deltaTime = timestamp - lastTime;
            lastTime = timestamp;

            this.game.update(deltaTime);
            this.game.render();

            requestAnimationFrame(loop);
        };

        requestAnimationFrame(loop);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.tamagotchiApp = new TamagotchiApp();
});
