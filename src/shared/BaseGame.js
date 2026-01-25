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

        // Metrics tracking - enhanced with errors, files, languages
        this.metrics = {
            totalTasks: 0,
            tasksCompleted: 0,
            tasksFailed: 0,
            toolCounts: {},
            languageStats: {},
            sessionDuration: 0,
            tokens: { input: 0, output: 0, cache: 0, total: 0, thinking: 0 },
            cost: 0,
            // Enhanced telemetry
            errorCount: 0,
            recentErrors: [],
            topFiles: [],
            cacheEfficiency: 0,
            avgLatency: 0,
            combo: 0,
            comboMultiplier: 1,
            streak: 0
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

        // Sound mode: 'full' | 'minimal' | 'mute'
        this.soundMode = 'full';

        // HUD visibility
        this.showHUD = false;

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

        // Language colors for visual differentiation
        this.languageColors = {
            'javascript': '#f7df1e',
            'typescript': '#3178c6',
            'python': '#3572A5',
            'java': '#b07219',
            'go': '#00ADD8',
            'rust': '#dea584',
            'c': '#555555',
            'cpp': '#f34b7d',
            'csharp': '#178600',
            'ruby': '#701516',
            'php': '#4F5D95',
            'swift': '#ffac45',
            'kotlin': '#A97BFF',
            'html': '#e34c26',
            'css': '#563d7c',
            'json': '#292929',
            'yaml': '#cb171e',
            'markdown': '#083fa1',
            'shell': '#89e051',
            'sql': '#e38c00'
        };

        // Configuration
        this.config = {
            showParticles: true,
            showMetrics: true,
            soundEnabled: true,
            ...options
        };
    }

    // Sound mode cycling: full -> minimal -> mute -> full
    cycleSoundMode() {
        const modes = ['full', 'minimal', 'mute'];
        const currentIndex = modes.indexOf(this.soundMode);
        this.soundMode = modes[(currentIndex + 1) % modes.length];
        this.emit('soundModeChanged', this.soundMode);
        return this.soundMode;
    }

    getSoundMode() {
        return this.soundMode;
    }

    // Check if a sound type should play based on mode
    shouldPlaySound(soundType = 'event') {
        if (this.soundMode === 'mute') return false;
        if (this.soundMode === 'minimal') {
            // In minimal mode, only play important sounds
            const importantSounds = ['levelUp', 'gameOver', 'achievement', 'error', 'combo', 'boss'];
            return importantSounds.includes(soundType);
        }
        return true; // full mode plays everything
    }

    // Toggle HUD visibility
    toggleHUD() {
        this.showHUD = !this.showHUD;
        this.emit('hudToggled', this.showHUD);
        return this.showHUD;
    }

    // Get language color
    getLanguageColor(lang) {
        const normalized = (lang || '').toLowerCase();
        return this.languageColors[normalized] || '#888888';
    }

    // Get dominant language from stats
    getDominantLanguage() {
        const stats = this.metrics.languageStats;
        let maxLang = null;
        let maxCount = 0;
        for (const [lang, count] of Object.entries(stats)) {
            if (count > maxCount) {
                maxCount = count;
                maxLang = lang;
            }
        }
        return maxLang;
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

    // Update metrics from event - enhanced with full telemetry
    updateMetrics(event) {
        if (event.sessionMetrics) {
            const m = event.sessionMetrics;
            this.metrics.tokens.input = m.totalInputTokens || 0;
            this.metrics.tokens.output = m.totalOutputTokens || 0;
            this.metrics.tokens.cache = m.totalCacheReadTokens || 0;
            this.metrics.tokens.total = m.totalTokens || 0;
            this.metrics.tokens.thinking = m.thinkingTokens || 0;
            this.metrics.cost = m.estimatedCostUsd || 0;

            // Language stats
            if (m.languageStats) {
                this.metrics.languageStats = { ...m.languageStats };
            }

            // Error tracking
            if (m.errorCount !== undefined) {
                const prevErrors = this.metrics.errorCount;
                this.metrics.errorCount = m.errorCount;
                // Trigger error effect if new errors
                if (m.errorCount > prevErrors) {
                    this.onNewError(m.errorCount - prevErrors);
                }
            }
            if (m.errors) {
                this.metrics.recentErrors = m.errors.slice(0, 5);
            }

            // File activity
            if (m.topFiles) {
                this.metrics.topFiles = m.topFiles.slice(0, 10);
            }

            // Performance metrics
            if (m.avgLatencyMs) {
                this.metrics.avgLatency = m.avgLatencyMs;
            }

            // Cache efficiency calculation
            if (this.metrics.tokens.input > 0) {
                this.metrics.cacheEfficiency =
                    (this.metrics.tokens.cache / this.metrics.tokens.input * 100).toFixed(1);
            }
        }

        if (event.globalMetrics) {
            const g = event.globalMetrics;
            this.metrics.tokens.input = g.totalInputTokens || this.metrics.tokens.input;
            this.metrics.tokens.output = g.totalOutputTokens || this.metrics.tokens.output;
            this.metrics.tokens.total = g.totalTokens || this.metrics.tokens.total;
            this.metrics.cost = g.totalCostUsd || this.metrics.cost;

            if (g.languageStats) {
                this.metrics.languageStats = { ...g.languageStats };
            }
            if (g.recentErrors) {
                this.metrics.recentErrors = g.recentErrors.slice(0, 5);
            }
            if (g.topFiles) {
                this.metrics.topFiles = g.topFiles.slice(0, 10);
            }
        }

        // Scoring/combo data
        if (event.scoring) {
            this.metrics.combo = event.scoring.currentCombo || 0;
            this.metrics.comboMultiplier = event.scoring.comboMultiplier || 1;
            this.metrics.streak = event.scoring.streak || 0;
        }
    }

    // Called when new errors are detected - override in subclasses for custom effects
    onNewError(count) {
        this.triggerScreenFlash('#ff0000', 0.2, 200);
        this.emit('newError', count);
    }

    // Check if current state has errors
    hasErrors() {
        return this.metrics.errorCount > 0;
    }

    // Get error severity level: 'none', 'low', 'medium', 'high'
    getErrorSeverity() {
        const errors = this.metrics.errorCount;
        if (errors === 0) return 'none';
        if (errors < 3) return 'low';
        if (errors < 10) return 'medium';
        return 'high';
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
            cost: this.metrics.cost,
            errorCount: this.metrics.errorCount,
            cacheEfficiency: this.metrics.cacheEfficiency,
            combo: this.metrics.combo,
            comboMultiplier: this.metrics.comboMultiplier
        };
    }

    // Render telemetry HUD overlay - call this in game's render() if showHUD is true
    renderTelemetryHUD(position = 'top-right') {
        if (!this.showHUD) return;

        const ctx = this.ctx;
        const padding = 10;
        const lineHeight = 16;
        const hudWidth = 180;

        // Determine position
        let x, y;
        switch (position) {
            case 'top-left':
                x = padding;
                y = padding;
                break;
            case 'bottom-left':
                x = padding;
                y = this.height - padding - 200;
                break;
            case 'bottom-right':
                x = this.width - hudWidth - padding;
                y = this.height - padding - 200;
                break;
            default: // top-right
                x = this.width - hudWidth - padding;
                y = padding;
        }

        ctx.save();

        // Background panel
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        this.drawRoundedRect(x, y, hudWidth, 190, 8);
        ctx.fill();
        ctx.stroke();

        // Title
        ctx.fillStyle = '#00ffff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('TELEMETRY', x + 10, y + 18);

        // Metrics
        ctx.font = '9px "JetBrains Mono", monospace';
        let lineY = y + 38;

        // Tokens
        ctx.fillStyle = '#4488ff';
        ctx.fillText(`IN: ${this.formatNumber(this.metrics.tokens.input)}`, x + 10, lineY);
        ctx.fillStyle = '#ff8844';
        ctx.fillText(`OUT: ${this.formatNumber(this.metrics.tokens.output)}`, x + 95, lineY);
        lineY += lineHeight;

        ctx.fillStyle = '#44ff88';
        ctx.fillText(`CACHE: ${this.formatNumber(this.metrics.tokens.cache)}`, x + 10, lineY);
        ctx.fillStyle = '#888';
        ctx.fillText(`${this.metrics.cacheEfficiency}%`, x + 120, lineY);
        lineY += lineHeight;

        // Cost
        ctx.fillStyle = '#ffcc00';
        ctx.fillText(`COST: ${this.formatCost(this.metrics.cost)}`, x + 10, lineY);
        lineY += lineHeight + 5;

        // Errors
        const errorColor = this.metrics.errorCount > 0 ? '#ff4444' : '#44ff44';
        ctx.fillStyle = errorColor;
        ctx.fillText(`ERRORS: ${this.metrics.errorCount}`, x + 10, lineY);
        lineY += lineHeight;

        // Combo
        if (this.metrics.combo > 0) {
            ctx.fillStyle = '#ff44ff';
            ctx.fillText(`COMBO: ${this.metrics.combo}x`, x + 10, lineY);
            ctx.fillStyle = '#ffaa00';
            ctx.fillText(`(${this.metrics.comboMultiplier}x)`, x + 100, lineY);
        }
        lineY += lineHeight + 5;

        // Language stats (top 3)
        ctx.fillStyle = '#888';
        ctx.fillText('LANGUAGES:', x + 10, lineY);
        lineY += lineHeight;

        const langs = Object.entries(this.metrics.languageStats)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);

        langs.forEach(([lang, count]) => {
            ctx.fillStyle = this.getLanguageColor(lang);
            ctx.fillText(`${lang}: ${count}`, x + 15, lineY);
            lineY += lineHeight - 2;
        });

        // File activity indicator
        if (this.metrics.topFiles.length > 0) {
            lineY += 5;
            ctx.fillStyle = '#888';
            ctx.fillText(`FILES: ${this.metrics.topFiles.length} active`, x + 10, lineY);
        }

        ctx.restore();
    }

    // Render mini telemetry bar (less intrusive than full HUD)
    renderTelemetryBar() {
        const ctx = this.ctx;
        const barHeight = 24;
        const y = this.height - barHeight;

        ctx.save();

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, y, this.width, barHeight);

        // Divider line
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();

        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';

        let x = 10;

        // Tokens
        ctx.fillStyle = '#4488ff';
        ctx.fillText(`IN:${this.formatNumber(this.metrics.tokens.input)}`, x, y + 16);
        x += 75;

        ctx.fillStyle = '#ff8844';
        ctx.fillText(`OUT:${this.formatNumber(this.metrics.tokens.output)}`, x, y + 16);
        x += 80;

        // Cost
        ctx.fillStyle = '#ffcc00';
        ctx.fillText(`$${this.metrics.cost.toFixed(3)}`, x, y + 16);
        x += 70;

        // Errors
        if (this.metrics.errorCount > 0) {
            ctx.fillStyle = '#ff4444';
            ctx.fillText(`ERR:${this.metrics.errorCount}`, x, y + 16);
            x += 60;
        }

        // Combo
        if (this.metrics.combo > 1) {
            ctx.fillStyle = '#ff44ff';
            ctx.fillText(`${this.metrics.combo}x COMBO`, x, y + 16);
            x += 80;
        }

        // Dominant language
        const dominantLang = this.getDominantLanguage();
        if (dominantLang) {
            ctx.fillStyle = this.getLanguageColor(dominantLang);
            ctx.textAlign = 'right';
            ctx.fillText(dominantLang.toUpperCase(), this.width - 10, y + 16);
        }

        ctx.restore();
    }

    // Celebration effects for achievements/combos
    triggerCelebration(type, data) {
        const colors = {
            'achievement': ['#ffd700', '#ffaa00', '#ff8800'],
            'challenge': ['#00ffff', '#00ddff', '#00bbff'],
            'combo': ['#ff00ff', '#ff66ff', '#ff88ff'],
            'error': ['#ff0000', '#ff4444', '#ff6666']
        };

        const celebrationColors = colors[type] || colors.achievement;

        // Create firework bursts
        const burstCount = type === 'achievement' ? 5 : 3;
        for (let b = 0; b < burstCount; b++) {
            setTimeout(() => {
                const bx = 100 + Math.random() * (this.width - 200);
                const by = 100 + Math.random() * 200;
                this.spawnParticles(bx, by, celebrationColors[b % celebrationColors.length], 25, {
                    speed: 5,
                    size: 3,
                    life: 1.5,
                    gravity: 0.15
                });
            }, b * 150);
        }

        // Screen flash
        this.triggerScreenFlash(celebrationColors[0], 0.3, 400);

        // Floating text
        const textMap = {
            'achievement': `🏆 ${data?.name || 'Achievement!'}`,
            'challenge': `🎯 ${data?.name || 'Challenge Complete!'}`,
            'combo': `🔥 ${data}x COMBO!`,
            'error': `⚠️ Error Detected!`
        };

        this.addFloatingText(
            this.width / 2,
            this.height / 3,
            textMap[type] || 'Celebration!',
            celebrationColors[0],
            { size: 20, duration: 2000, rise: 50 }
        );

        this.emit('celebration', { type, data });
    }

    // Error visual effect - pulsing red border
    renderErrorOverlay() {
        if (this.metrics.errorCount === 0) return;

        const ctx = this.ctx;
        const intensity = Math.min(this.metrics.errorCount / 10, 1);
        const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;

        ctx.save();
        ctx.strokeStyle = `rgba(255, 0, 0, ${intensity * pulse * 0.5})`;
        ctx.lineWidth = 4 + intensity * 4;
        ctx.strokeRect(2, 2, this.width - 4, this.height - 4);
        ctx.restore();
    }
}
