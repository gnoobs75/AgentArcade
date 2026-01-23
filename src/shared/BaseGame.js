// BaseGame - Shared base class for all Agent Arcade games
// Provides common functionality: event handling, WebSocket connection, metrics tracking

export class BaseGame {
    constructor(canvas, ctx, options = {}) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.width = canvas.width;
        this.height = canvas.height;

        // Game state
        this.isRunning = false;
        this.isPaused = false;
        this.score = 0;

        // Task queue from live events
        this.taskQueue = [];

        // Session tracking
        this.sessions = new Map();
        this.companies = new Map();

        // Event callbacks
        this.callbacks = {};

        // Metrics tracking
        this.metrics = {
            totalTasks: 0,
            tasksCompleted: 0,
            tasksFailed: 0,
            toolCounts: {},
            languageStats: {},
            sessionDuration: 0,
            tokens: { input: 0, output: 0, cache: 0, total: 0 },
            cost: 0
        };

        // Animation state
        this.lastTime = 0;
        this.deltaTime = 0;
        this.frame = 0;

        // Particles system (shared across games)
        this.particles = [];

        // Floating texts (for score popups, etc.)
        this.floatingTexts = [];

        // Screen effects
        this.screenFlash = null;
        this.screenShake = 0;

        // Colors for different tools
        this.toolColors = {
            'Read': '#4488ff',
            'Write': '#ff8844',
            'Edit': '#44ff88',
            'Grep': '#ff44ff',
            'Glob': '#ffff44',
            'Bash': '#ff4444',
            'Task': '#44ffff',
            'WebFetch': '#8844ff',
            'WebSearch': '#ff8888',
            'TodoWrite': '#88ff88',
            'AskUserQuestion': '#ffaa44'
        };

        // Tool icons
        this.toolIcons = {
            'Read': '📄',
            'Write': '✍️',
            'Edit': '✏️',
            'Grep': '🔍',
            'Glob': '📁',
            'Bash': '💻',
            'Task': '🤖',
            'WebFetch': '🌐',
            'WebSearch': '🔎',
            'TodoWrite': '📋',
            'AskUserQuestion': '❓'
        };

        // Configuration
        this.config = {
            showParticles: true,
            showMetrics: true,
            soundEnabled: true,
            ...options
        };
    }

    // Event emitter methods
    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }

    emit(event, data) {
        if (this.callbacks[event]) {
            this.callbacks[event].forEach(cb => cb(data));
        }
    }

    // Lifecycle methods (to be overridden)
    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.emit('gameStarted');
    }

    stop() {
        this.isRunning = false;
        this.emit('gameStopped');
    }

    pause() {
        this.isPaused = true;
        this.emit('gamePaused');
    }

    resume() {
        this.isPaused = false;
        this.lastTime = performance.now();
        this.emit('gameResumed');
    }

    // Main game loop methods
    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        this.deltaTime = deltaTime;
        this.frame++;

        // Update particles
        this.updateParticles(deltaTime);

        // Update floating texts
        this.updateFloatingTexts(deltaTime);

        // Update screen effects
        this.updateScreenEffects(deltaTime);
    }

    render() {
        // Override in subclass
    }

    // Task handling
    queueTask(task) {
        this.taskQueue.push(task);
        this.metrics.totalTasks++;

        // Track tool usage
        const tool = task.tool || 'Unknown';
        this.metrics.toolCounts[tool] = (this.metrics.toolCounts[tool] || 0) + 1;

        // Track session
        if (task.session) {
            this.sessions.set(task.session, {
                project: task.project || 'Unknown',
                lastSeen: Date.now()
            });
        }

        // Track company/project
        if (task.project) {
            if (!this.companies.has(task.project)) {
                this.companies.set(task.project, {
                    name: task.project,
                    taskCount: 0,
                    color: this.getCompanyColor(task.project)
                });
            }
            this.companies.get(task.project).taskCount++;
        }

        this.emit('taskQueued', task);
    }

    processTaskQueue() {
        const tasks = [];
        while (this.taskQueue.length > 0) {
            tasks.push(this.taskQueue.shift());
        }
        return tasks;
    }

    // Update metrics from event
    updateMetrics(event) {
        if (event.sessionMetrics) {
            const m = event.sessionMetrics;
            this.metrics.tokens.input = m.totalInputTokens || 0;
            this.metrics.tokens.output = m.totalOutputTokens || 0;
            this.metrics.tokens.cache = m.totalCacheReadTokens || 0;
            this.metrics.tokens.total = m.totalTokens || 0;
            this.metrics.cost = m.estimatedCostUsd || 0;

            if (m.languageStats) {
                this.metrics.languageStats = { ...m.languageStats };
            }
        }

        if (event.globalMetrics) {
            const g = event.globalMetrics;
            this.metrics.tokens.input = g.totalInputTokens || this.metrics.tokens.input;
            this.metrics.tokens.output = g.totalOutputTokens || this.metrics.tokens.output;
            this.metrics.tokens.total = g.totalTokens || this.metrics.tokens.total;
            this.metrics.cost = g.totalCostUsd || this.metrics.cost;
        }
    }

    // Particle system
    spawnParticles(x, y, color, count = 10, options = {}) {
        if (!this.config.showParticles) return;

        const defaults = {
            speed: 3,
            size: 3,
            life: 1,
            gravity: 0.1,
            spread: 1
        };
        const opts = { ...defaults, ...options };

        for (let i = 0; i < count; i++) {
            this.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * opts.speed * opts.spread,
                vy: (Math.random() - 0.5) * opts.speed * opts.spread - opts.speed * 0.5,
                life: opts.life,
                maxLife: opts.life,
                color,
                size: opts.size + Math.random() * opts.size,
                gravity: opts.gravity
            });
        }
    }

    updateParticles(deltaTime) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity;
            p.life -= deltaTime * 0.001;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    renderParticles() {
        const ctx = this.ctx;
        this.particles.forEach(p => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        ctx.globalAlpha = 1;
    }

    // Floating text system
    addFloatingText(x, y, text, color = '#fff', options = {}) {
        const defaults = {
            size: 16,
            duration: 1500,
            rise: 30,
            font: '"Press Start 2P", monospace'
        };
        const opts = { ...defaults, ...options };

        this.floatingTexts.push({
            x,
            y,
            startY: y,
            text,
            color,
            alpha: 1,
            size: opts.size,
            font: opts.font,
            startTime: Date.now(),
            duration: opts.duration,
            rise: opts.rise
        });
    }

    updateFloatingTexts(deltaTime) {
        const now = Date.now();
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            const progress = (now - ft.startTime) / ft.duration;

            if (progress >= 1) {
                this.floatingTexts.splice(i, 1);
            } else {
                ft.y = ft.startY - ft.rise * progress;
                ft.alpha = 1 - progress;
            }
        }
    }

    renderFloatingTexts() {
        const ctx = this.ctx;
        this.floatingTexts.forEach(ft => {
            ctx.save();
            ctx.globalAlpha = ft.alpha;
            ctx.fillStyle = ft.color;
            ctx.font = `${ft.size}px ${ft.font}`;
            ctx.textAlign = 'center';
            ctx.shadowColor = ft.color;
            ctx.shadowBlur = 10;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        });
    }

    // Screen effects
    triggerScreenFlash(color = '#fff', alpha = 0.3, duration = 300) {
        this.screenFlash = {
            color,
            alpha,
            startTime: Date.now(),
            duration
        };
    }

    triggerScreenShake(intensity = 1) {
        this.screenShake = intensity;
    }

    updateScreenEffects(deltaTime) {
        if (this.screenShake > 0) {
            this.screenShake -= deltaTime * 0.005;
        }
    }

    applyScreenShake() {
        if (this.screenShake > 0) {
            const shakeX = (Math.random() - 0.5) * this.screenShake * 10;
            const shakeY = (Math.random() - 0.5) * this.screenShake * 10;
            this.ctx.translate(shakeX, shakeY);
        }
    }

    renderScreenFlash() {
        if (!this.screenFlash) return;

        const elapsed = Date.now() - this.screenFlash.startTime;
        if (elapsed > this.screenFlash.duration) {
            this.screenFlash = null;
            return;
        }

        const progress = elapsed / this.screenFlash.duration;
        const alpha = this.screenFlash.alpha * (1 - progress);

        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = this.screenFlash.color;
        this.ctx.fillRect(0, 0, this.width, this.height);
        this.ctx.restore();
    }

    // Utility methods
    getToolColor(tool) {
        return this.toolColors[tool] || '#888888';
    }

    getToolIcon(tool) {
        return this.toolIcons[tool] || '📋';
    }

    getCompanyColor(name) {
        // Generate consistent color from company name
        let hash = 0;
        for (let i = 0; i < name.length; i++) {
            hash = ((hash << 5) - hash) + name.charCodeAt(i);
            hash |= 0;
        }
        const hue = Math.abs(hash) % 360;
        return `hsl(${hue}, 70%, 60%)`;
    }

    // Format numbers
    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    formatCost(cost) {
        return '$' + cost.toFixed(4);
    }

    // Draw helpers
    drawRoundedRect(x, y, width, height, radius) {
        const ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    // Clear canvas with background
    clearCanvas(bgColor = '#000') {
        this.ctx.fillStyle = bgColor;
        this.ctx.fillRect(0, 0, this.width, this.height);
    }

    // Get stats for display
    getStats() {
        return {
            score: this.score,
            totalTasks: this.metrics.totalTasks,
            tasksCompleted: this.metrics.tasksCompleted,
            tasksFailed: this.metrics.tasksFailed,
            sessions: this.sessions.size,
            companies: this.companies.size,
            tokens: this.metrics.tokens,
            cost: this.metrics.cost
        };
    }
}
