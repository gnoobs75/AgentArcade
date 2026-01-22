// Agent Tapper - Core Game Engine
import { Lane } from './Lane.js';
import { Bartender } from './Bartender.js';
import { SpriteRenderer } from './SpriteRenderer.js';
import { SoundManager } from './SoundManager.js';

export class Game {
    constructor(canvas, ctx, tavernConfig = null) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.width = canvas.width;
        this.height = canvas.height;
        this.tavernConfig = tavernConfig;

        // Game state
        this.isRunning = false;
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.tasksCompleted = 0;
        this.tasksFailed = 0;

        // Live mode - only show real agent events, no NPCs
        this.liveMode = false;

        // Track connected sessions
        this.sessions = new Map();

        // Time control
        this.timeScale = 1;

        // Event listeners
        this.eventListeners = {};

        // Special effects
        this.particles = [];
        this.screenShake = 0;
        this.rainbowHue = 0;
        this.partyMode = false;

        // Initialize components
        this.sprites = new SpriteRenderer(ctx);
        this.sounds = new SoundManager();

        // Create lanes (4 bar counters like original Tapper)
        this.lanes = [];
        this.numLanes = 4;
        this.laneHeight = (this.height - 100) / this.numLanes;

        for (let i = 0; i < this.numLanes; i++) {
            this.lanes.push(new Lane(i, 50 + i * this.laneHeight, this.laneHeight, this.width));
        }

        // Create bartender
        this.bartender = new Bartender(this.lanes[0]);
        this.currentLane = 0;

        // Task queue for incoming agent tasks
        this.taskQueue = [];

        // Difficulty settings
        this.baseSpawnRate = 3000; // ms between spawns
        this.spawnTimer = 0;
        this.lastTime = 0;
    }

    // Event emitter methods
    on(event, callback) {
        if (!this.eventListeners[event]) {
            this.eventListeners[event] = [];
        }
        this.eventListeners[event].push(callback);
    }

    emit(event, data) {
        if (this.eventListeners[event]) {
            this.eventListeners[event].forEach(cb => cb(data));
        }
    }

    applyConfig(config) {
        this.tavernConfig = config;
        const gameMode = config.getGameMode();
        this.lives = gameMode.lives === Infinity ? 999 : gameMode.lives;
        this.sounds.setVolume(config.config.volume);
    }

    setTimeScale(scale) {
        this.timeScale = scale;
    }

    start() {
        this.isRunning = true;
        this.score = 0;
        this.level = 1;

        const gameMode = this.tavernConfig?.getGameMode() || { lives: 3 };
        this.lives = gameMode.lives === Infinity ? 999 : gameMode.lives;

        this.tasksCompleted = 0;
        this.tasksFailed = 0;
        this.lastTime = performance.now();
        this.particles = [];

        // Reset lanes
        this.lanes.forEach(lane => lane.reset());
        this.bartender.setLane(this.lanes[0]);
        this.currentLane = 0;

        this.emit('scoreChanged', this.score);
        this.emit('levelChanged', this.level);
    }

    stop() {
        this.isRunning = false;
    }

    update() {
        if (!this.isRunning) return;

        const now = performance.now();
        let dt = (now - this.lastTime) * this.timeScale;
        this.lastTime = now;

        // Apply game mode speed multiplier
        const gameMode = this.tavernConfig?.getGameMode() || { speed: 1 };
        dt *= gameMode.speed;

        // Update spawn timer
        this.spawnTimer += dt;
        const spawnRate = this.baseSpawnRate / (1 + this.level * 0.2);

        if (this.spawnTimer >= spawnRate) {
            this.spawnTimer = 0;
            this.spawnPatron();
        }

        // Update all lanes
        this.lanes.forEach(lane => {
            const result = lane.update(dt);

            if (result.patronReachedEnd) {
                this.handlePatronReachedEnd(result.patron);
            }

            if (result.mugMissed) {
                this.handleMugMissed(result.mug);
            }

            if (result.patronServed) {
                this.handlePatronServed(result.patron);
            }

            if (result.mugCaught) {
                this.handleMugCaught(result.mug);
            }
        });

        // Update bartender
        this.bartender.update(dt);

        // Update particles
        this.updateParticles(dt);

        // Update screen shake
        if (this.screenShake > 0) {
            this.screenShake -= dt * 0.01;
        }

        // Update rainbow mode
        if (this.partyMode || this.tavernConfig?.config?.rainbowMode) {
            this.rainbowHue = (this.rainbowHue + dt * 0.2) % 360;
        }

        // Check for level up
        if (this.tasksCompleted > 0 && this.tasksCompleted % 10 === 0 && this.level < Math.floor(this.tasksCompleted / 10) + 1) {
            this.level = Math.floor(this.tasksCompleted / 10) + 1;
            this.emit('levelChanged', this.level);
            this.sounds.play('levelUp');
            this.spawnLevelUpParticles();
        }
    }

    render() {
        const theme = this.tavernConfig?.getTheme() || {
            background: '#0a0a1a',
            barColor: '#4a3728',
            barTop: '#6b5344',
            accent: '#ffd700'
        };

        // Apply screen shake
        this.ctx.save();
        if (this.screenShake > 0) {
            const shakeX = (Math.random() - 0.5) * this.screenShake * 10;
            const shakeY = (Math.random() - 0.5) * this.screenShake * 10;
            this.ctx.translate(shakeX, shakeY);
        }

        // Clear canvas with theme background
        this.ctx.fillStyle = theme.background;
        this.ctx.fillRect(0, 0, this.width, this.height);

        // Apply rainbow filter if enabled
        if (this.partyMode || this.tavernConfig?.config?.rainbowMode) {
            this.ctx.save();
            this.ctx.globalCompositeOperation = 'hue';
            this.ctx.fillStyle = `hsl(${this.rainbowHue}, 100%, 50%)`;
            this.ctx.globalAlpha = 0.3;
            this.ctx.fillRect(0, 0, this.width, this.height);
            this.ctx.restore();
        }

        // Draw bar background
        this.drawBarBackground(theme);

        // Render lanes
        this.lanes.forEach(lane => lane.render(this.ctx, this.sprites));

        // Render particles
        this.renderParticles();

        // Render bartender
        this.bartender.render(this.ctx, this.sprites);

        // Draw HUD on canvas
        this.drawHUD();

        this.ctx.restore();
    }

    drawBarBackground(theme) {
        // Draw each bar counter
        this.lanes.forEach((lane, i) => {
            const y = lane.y;
            const h = lane.height;

            // Bar counter with theme colors
            const gradient = this.ctx.createLinearGradient(0, y, 0, y + h);
            gradient.addColorStop(0, theme.barColor);
            gradient.addColorStop(0.5, this.lightenColor(theme.barColor, 20));
            gradient.addColorStop(1, this.darkenColor(theme.barColor, 20));

            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(0, y + h * 0.6, this.width, h * 0.35);

            // Bar top shine
            this.ctx.fillStyle = theme.barTop;
            this.ctx.fillRect(0, y + h * 0.6, this.width, 3);

            // Bar rail
            this.ctx.fillStyle = this.lightenColor(theme.barTop, 20);
            this.ctx.fillRect(0, y + h * 0.55, this.width, 6);

            // Lane indicator on left
            this.ctx.fillStyle = i === this.currentLane ? '#00ff00' : '#333';
            this.ctx.fillRect(5, y + h * 0.3, 10, h * 0.4);
        });

        // Draw bar back (taps, bottles, etc.)
        this.ctx.fillStyle = this.darkenColor(theme.barColor, 40);
        this.ctx.fillRect(this.width - 80, 0, 80, this.height);

        // Beer taps
        for (let i = 0; i < this.numLanes; i++) {
            const y = this.lanes[i].y + this.lanes[i].height * 0.4;
            this.sprites.drawBeerTap(this.width - 50, y);
        }
    }

    drawHUD() {
        const theme = this.tavernConfig?.getTheme() || { accent: '#ffd700' };

        // Draw lives as beer mugs
        this.ctx.fillStyle = theme.accent;
        this.ctx.font = '10px "Press Start 2P", monospace';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('LIVES:', 10, 20);

        const displayLives = Math.min(this.lives, 10);
        for (let i = 0; i < displayLives; i++) {
            this.sprites.drawSmallMug(70 + i * 25, 8);
        }
        if (this.lives > 10) {
            this.ctx.fillText(`+${this.lives - 10}`, 70 + 10 * 25, 20);
        }

        // Time scale indicator
        if (this.timeScale !== 1) {
            this.ctx.fillStyle = this.timeScale > 1 ? '#ff0000' : '#00ffff';
            this.ctx.fillText(this.timeScale > 1 ? 'TURBO!' : 'SLOW-MO', this.width / 2, 20);
        }
    }

    // Particle system
    spawnParticles(x, y, color, count = 10) {
        if (!this.tavernConfig?.config?.showParticles) return;

        for (let i = 0; i < count; i++) {
            this.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * 5,
                vy: (Math.random() - 0.5) * 5 - 2,
                life: 1,
                color,
                size: 3 + Math.random() * 4
            });
        }
    }

    spawnLevelUpParticles() {
        const colors = ['#ffd700', '#ff0000', '#00ff00', '#00ffff', '#ff00ff'];
        for (let i = 0; i < 50; i++) {
            this.particles.push({
                x: Math.random() * this.width,
                y: this.height + 10,
                vx: (Math.random() - 0.5) * 3,
                vy: -5 - Math.random() * 5,
                life: 1,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: 4 + Math.random() * 6
            });
        }
    }

    updateParticles(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.1; // Gravity
            p.life -= dt * 0.002;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    renderParticles() {
        this.particles.forEach(p => {
            this.ctx.globalAlpha = p.life;
            this.ctx.fillStyle = p.color;
            this.ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        this.ctx.globalAlpha = 1;
    }

    // Special effects
    triggerPartyMode() {
        this.partyMode = true;
        setTimeout(() => {
            this.partyMode = false;
        }, 5000);
    }

    triggerRainbowBurst() {
        const colors = ['#ff0000', '#ff7f00', '#ffff00', '#00ff00', '#0000ff', '#8b00ff'];
        for (let i = 0; i < 100; i++) {
            this.particles.push({
                x: this.width / 2,
                y: this.height / 2,
                vx: (Math.random() - 0.5) * 15,
                vy: (Math.random() - 0.5) * 15,
                life: 1.5,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: 5 + Math.random() * 10
            });
        }
    }

    triggerScreenShake(intensity = 1) {
        if (this.tavernConfig?.config?.screenShake !== false) {
            this.screenShake = intensity;
        }
    }

    // Color utilities
    lightenColor(color, amount) {
        const hex = color.replace('#', '');
        const num = parseInt(hex, 16);
        const r = Math.min(255, (num >> 16) + amount);
        const g = Math.min(255, ((num >> 8) & 0x00FF) + amount);
        const b = Math.min(255, (num & 0x0000FF) + amount);
        return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
    }

    darkenColor(color, amount) {
        const hex = color.replace('#', '');
        const num = parseInt(hex, 16);
        const r = Math.max(0, (num >> 16) - amount);
        const g = Math.max(0, ((num >> 8) & 0x00FF) - amount);
        const b = Math.max(0, (num & 0x0000FF) - amount);
        return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
    }

    spawnPatron() {
        let taskData = this.taskQueue.shift();

        // In live mode, only spawn real agent tasks - no NPCs
        if (!taskData) {
            if (this.liveMode) {
                return; // Don't spawn NPCs in live mode
            }
            // Generate demo task only in demo mode
            taskData = this.generateDemoTask();
        }

        // Track session if present
        if (taskData.session) {
            this.sessions.set(taskData.session, {
                project: taskData.project,
                lastSeen: Date.now()
            });
        }

        // Pick lane based on session (same session = same lane for visual grouping)
        let laneIndex;
        if (taskData.session) {
            // Hash session ID to pick a consistent lane
            laneIndex = Math.abs(this.hashCode(taskData.session)) % this.numLanes;
        } else {
            laneIndex = Math.floor(Math.random() * this.numLanes);
        }

        const lane = this.lanes[laneIndex];
        lane.spawnPatron(taskData);
        this.emit('taskStarted', taskData);
    }

    hashCode(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = ((hash << 5) - hash) + str.charCodeAt(i);
            hash |= 0;
        }
        return hash;
    }

    setLiveMode(enabled) {
        this.liveMode = enabled;
        if (enabled) {
            // Clear any existing demo patrons
            this.lanes.forEach(lane => lane.reset());
        }
    }

    getActiveSessions() {
        const now = Date.now();
        const active = [];
        this.sessions.forEach((info, sessionId) => {
            if (now - info.lastSeen < 60000) { // Active in last minute
                active.push({ id: sessionId, ...info });
            }
        });
        return active;
    }

    generateDemoTask() {
        const taskTypes = [
            { name: 'Read file', icon: '📄' },
            { name: 'Search code', icon: '🔍' },
            { name: 'Edit code', icon: '✏️' },
            { name: 'Run tests', icon: '🧪' },
            { name: 'Build project', icon: '🔨' },
            { name: 'Git commit', icon: '📦' },
            { name: 'Analyze', icon: '🔬' },
            { name: 'Deploy', icon: '🚀' }
        ];

        const task = taskTypes[Math.floor(Math.random() * taskTypes.length)];
        return {
            id: Date.now() + Math.random(),
            name: task.name,
            icon: task.icon,
            priority: Math.random() > 0.7 ? 'high' : 'normal'
        };
    }

    queueTask(taskData) {
        this.taskQueue.push(taskData);
    }

    moveBartender(direction) {
        const newLane = this.currentLane + direction;
        if (newLane >= 0 && newLane < this.numLanes) {
            this.currentLane = newLane;
            this.bartender.setLane(this.lanes[this.currentLane]);
            this.sounds.play('move');
        }
    }

    serveBeer() {
        const lane = this.lanes[this.currentLane];
        if (lane.canServeBeer()) {
            this.bartender.serve();
            lane.serveBeer();
            this.sounds.play('serve');
        }
    }

    catchMug() {
        const lane = this.lanes[this.currentLane];
        const caught = lane.catchMug();
        if (caught) {
            this.sounds.play('catch');
            this.addScore(25);
            this.spawnParticles(80, lane.y + lane.height * 0.5, '#ffd700', 5);
        }
    }

    handlePatronServed(patron) {
        this.addScore(100);
        this.tasksCompleted++;
        this.sounds.play('served');
        this.emit('taskCompleted', patron.taskData);

        // Spawn celebration particles
        this.spawnParticles(patron.x, patron.y, '#00ff00', 15);
    }

    handlePatronReachedEnd(patron) {
        const gameMode = this.tavernConfig?.getGameMode() || {};
        if (gameMode.lives !== Infinity) {
            this.lives--;
        }
        this.tasksFailed++;
        this.sounds.play('fail');
        this.emit('taskFailed', patron.taskData);
        this.triggerScreenShake(1);

        // Spawn failure particles
        this.spawnParticles(80, patron.y, '#ff0000', 20);

        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    handleMugCaught(mug) {
        // Points already added in catchMug
    }

    handleMugMissed(mug) {
        const gameMode = this.tavernConfig?.getGameMode() || {};
        if (gameMode.lives !== Infinity) {
            this.lives--;
        }
        this.sounds.play('drop');
        this.triggerScreenShake(0.5);

        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    addScore(points) {
        this.score += points * this.level;
        this.emit('scoreChanged', this.score);
    }

    gameOver() {
        this.isRunning = false;
        this.sounds.play('gameOver');
        this.triggerScreenShake(2);
        this.emit('gameOver');
    }

    getActiveTaskCount() {
        let count = 0;
        this.lanes.forEach(lane => {
            count += lane.getPatronCount();
        });
        return count;
    }
}
