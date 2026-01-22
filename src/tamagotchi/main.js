// Tamagotchi Cabinet - Main Entry Point

import { TamagotchiGame } from './TamagotchiGame.js';

class TamagotchiApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize game
        this.game = new TamagotchiGame(this.canvas, this.ctx);

        // WebSocket connection
        this.ws = null;
        this.connected = false;

        // UI elements
        this.statusEl = document.getElementById('status');
        this.statsEl = document.getElementById('stats');

        this.setupEventListeners();
        this.connectWebSocket();
        this.startGameLoop();

        // Update stats display
        this.updateStatsDisplay();
        setInterval(() => this.updateStatsDisplay(), 1000);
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

        // Connect button
        document.getElementById('connectBtn')?.addEventListener('click', () => {
            this.connectWebSocket();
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
    }

    connectWebSocket() {
        if (this.ws) {
            this.ws.close();
        }

        this.ws = new WebSocket('ws://localhost:8765/game');

        this.ws.onopen = () => {
            this.connected = true;
            this.updateStatus('Connected - Live Mode');
            console.log('Connected to server');
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleEvent(data);
            } catch (e) {
                console.error('Parse error:', e);
            }
        };

        this.ws.onclose = () => {
            this.connected = false;
            this.updateStatus('Disconnected');
            // Try to reconnect after 5 seconds
            setTimeout(() => this.connectWebSocket(), 5000);
        };

        this.ws.onerror = () => {
            this.connected = false;
            this.updateStatus('Connection Error');
        };
    }

    handleEvent(event) {
        // Feed pet with task
        if (event.type === 'tool_invoked' || event.task) {
            const task = event.task || {
                tool: event.tool,
                name: event.description || 'Task'
            };
            this.game.feedTask(task);

            // Check for errors
            if (event.sessionMetrics?.errors?.length > 0) {
                this.game.handleError(event.sessionMetrics.errors[0]);
            }

            // Check for git commit
            if (event.tool === 'Bash') {
                const cmd = event.tool_input?.command || '';
                if (cmd.includes('git commit')) {
                    const match = cmd.match(/-m\s+["']([^"']+)["']/);
                    this.game.handleCommit(match ? match[1] : 'Commit');
                }
            }
        }

        // Handle history (replay recent events)
        if (event.type === 'history' && event.events) {
            event.events.slice(-5).forEach(e => this.handleEvent(e));
        }
    }

    updateStatus(text) {
        if (this.statusEl) {
            this.statusEl.textContent = text;
            this.statusEl.className = this.connected ? 'connected' : 'disconnected';
        }
    }

    updateStatsDisplay() {
        if (!this.statsEl) return;

        const pet = this.game.pet;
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
                <span>Deaths:</span>
                <span>${pet.deathCount}</span>
            </div>
        `;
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
