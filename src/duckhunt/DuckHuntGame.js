// Duck Hunt: Code Debugger - Game Engine
// Shoot down flying bugs as Claude hunts through your codebase

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

class DuckHuntSoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.masterVolume = 0.3;
        this.mode = 'full'; // 'full', 'minimal', 'mute'
    }

    init() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    setMode(mode) {
        this.mode = mode;
    }

    shouldPlay(soundType) {
        if (this.mode === 'mute') return false;
        if (this.mode === 'minimal') {
            return ['roundStart', 'perfectRound', 'dogLaugh', 'error'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;

        switch (type) {
            case 'shoot': {
                // Gunshot sound
                const noise = this.audioContext.createBufferSource();
                const buffer = this.audioContext.createBuffer(1, this.audioContext.sampleRate * 0.1, this.audioContext.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < data.length; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.1));
                }
                noise.buffer = buffer;
                const gain = this.audioContext.createGain();
                gain.gain.setValueAtTime(this.masterVolume * 0.5, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                const filter = this.audioContext.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1000, now);
                noise.connect(filter);
                filter.connect(gain);
                gain.connect(this.audioContext.destination);
                noise.start(now);
                break;
            }

            case 'duckHit': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.exponentialRampToValueAtTime(200, now + 0.2);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;
            }

            case 'duckFly': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.setValueAtTime(400, now + 0.05);
                osc.frequency.setValueAtTime(300, now + 0.1);
                osc.type = 'triangle';
                gain.gain.setValueAtTime(this.masterVolume * 0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                osc.start(now);
                osc.stop(now + 0.15);
                break;
            }

            case 'escape': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'roundStart': {
                [440, 550, 660].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.1);
                    osc.type = 'square';
                    gain.gain.setValueAtTime(this.masterVolume * 0.25, now + i * 0.1);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.15);
                    osc.start(now + i * 0.1);
                    osc.stop(now + i * 0.1 + 0.15);
                });
                break;
            }

            case 'dogLaugh': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                for (let i = 0; i < 4; i++) {
                    osc.frequency.setValueAtTime(400, now + i * 0.15);
                    osc.frequency.setValueAtTime(300, now + i * 0.15 + 0.075);
                }
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                osc.start(now);
                osc.stop(now + 0.6);
                break;
            }

            case 'perfectRound': {
                [523, 659, 784, 1047].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.12);
                    osc.type = 'sine';
                    gain.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.12);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.2);
                    osc.start(now + i * 0.12);
                    osc.stop(now + i * 0.12 + 0.2);
                });
                break;
            }

            case 'error': {
                // Alarm sound for errors
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.setValueAtTime(200, now + 0.1);
                osc.frequency.setValueAtTime(150, now + 0.2);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'combo': {
                // Quick ascending notes for combo
                [600, 750, 900].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.05);
                    osc.type = 'square';
                    gain.gain.setValueAtTime(this.masterVolume * 0.2, now + i * 0.05);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.1);
                    osc.start(now + i * 0.05);
                    osc.stop(now + i * 0.05 + 0.1);
                });
                break;
            }

            case 'spawn': {
                // Quick chirp for duck spawn
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(500, now);
                osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
                break;
            }
        }
    }
}

export class DuckHuntGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#87ceeb' // Sky blue
        });

        this.sounds = new DuckHuntSoundManager();

        // Enhanced visual effects
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'arcade',
            maxParticles: 150,
            enableDecals: false
        });

        // Scene dimensions
        this.groundY = canvas.height - 100;
        this.grassY = canvas.height - 120;

        // Ducks (bugs)
        this.ducks = [];
        this.maxDucks = 2;

        // Round system
        this.round = 1;
        this.ducksPerRound = 10;
        this.ducksSpawned = 0;
        this.ducksHit = 0;
        this.ducksMissed = 0;

        // Shots
        this.shots = 3;
        this.maxShots = 3;

        // Dog
        this.dog = {
            x: canvas.width / 2,
            y: this.groundY,
            state: 'hidden', // hidden, sniffing, jumping, holding, laughing
            stateTimer: 0,
            heldDuck: null
        };

        // Crosshair
        this.crosshair = { x: canvas.width / 2, y: canvas.height / 2 };

        // Visual elements
        this.clouds = [];
        this.trees = [];
        this.generateScene();

        // Tool to duck type mapping
        this.toolToDuck = {
            'Read': 'green',
            'Grep': 'green',
            'Glob': 'green',
            'Write': 'red',
            'Edit': 'red',
            'Bash': 'blue',
            'Task': 'blue',
            'WebFetch': 'blue'
        };

        // Timing
        this.spawnTimer = 0;
        this.spawnInterval = 2000;
        this.roundEndTimer = 0;
        this.betweenRounds = false;

        // Error tracking
        this.lastErrorCount = 0;

        // Combo tracking
        this.comboHits = 0;
        this.comboTimer = 0;
        this.comboTimeout = 3000;
    }

    generateScene() {
        // Clouds
        for (let i = 0; i < 5; i++) {
            this.clouds.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * 150 + 30,
                width: Math.random() * 80 + 60,
                speed: Math.random() * 0.2 + 0.1
            });
        }

        // Trees in background
        for (let i = 0; i < 8; i++) {
            this.trees.push({
                x: i * 120 + Math.random() * 40,
                height: Math.random() * 80 + 100
            });
        }
    }

    queueTask(task) {
        super.queueTask(task);

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
            this.sounds.play('error');
        }
        this.lastErrorCount = currentErrors;
    }

    onNewError(count) {
        // Flash screen red
        this.triggerScreenFlash('#ff0000', 0.3);
        // Spawn error ducks (red, high value)
        for (let i = 0; i < count; i++) {
            this.spawnErrorDuck();
        }
    }

    spawnErrorDuck() {
        const fromLeft = Math.random() < 0.5;
        const duck = {
            x: fromLeft ? 50 : this.canvas.width - 50,
            y: this.groundY - 50,
            vx: (fromLeft ? 1 : -1) * (3 + Math.random() * 2),
            vy: -(3 + Math.random() * 2),
            type: 'error',
            body: '#ff0000',
            head: '#cc0000',
            points: 1500,
            state: 'flying',
            wingPhase: 0,
            hitTimer: 0,
            tool: 'ERROR',
            isError: true
        };
        this.ducks.push(duck);
        this.ducksSpawned++;
    }

    getTaskLanguage(task) {
        const filePath = task.eventData?.tool_input?.file_path ||
                         task.eventData?.tool_input?.path || '';
        const ext = filePath.split('.').pop()?.toLowerCase();
        const extToLang = {
            'js': 'javascript', 'jsx': 'javascript', 'mjs': 'javascript',
            'ts': 'typescript', 'tsx': 'typescript',
            'py': 'python', 'pyw': 'python',
            'java': 'java', 'go': 'go', 'rs': 'rust',
            'rb': 'ruby', 'php': 'php', 'swift': 'swift',
            'c': 'c', 'cpp': 'cpp', 'h': 'c', 'hpp': 'cpp',
            'cs': 'csharp', 'css': 'css', 'html': 'html',
            'json': 'json', 'yaml': 'yaml', 'yml': 'yaml',
            'md': 'markdown', 'sh': 'bash', 'bash': 'bash'
        };
        return extToLang[ext] || null;
    }

    processTaskQueue() {
        while (this.taskQueue.length > 0 && this.ducks.length < this.maxDucks && this.ducksSpawned < this.ducksPerRound) {
            const task = this.taskQueue.shift();
            this.spawnDuck(task.tool, task);
        }
    }

    spawnDuck(tool, task = null) {
        const duckType = this.toolToDuck[tool] || 'green';
        const colors = {
            'green': { body: '#228b22', head: '#006400', points: 500 },
            'red': { body: '#8b0000', head: '#dc143c', points: 800 },
            'blue': { body: '#00008b', head: '#4169e1', points: 1000 }
        };
        let duckColor = colors[duckType];

        // Language-based coloring overrides default
        if (task) {
            const lang = this.getTaskLanguage(task);
            if (lang) {
                const langColor = this.getLanguageColor(lang);
                duckColor = {
                    body: langColor,
                    head: this.darkenColor(langColor),
                    points: duckColor.points
                };
            }
        }

        // Start from bottom corners, fly diagonally up
        const fromLeft = Math.random() < 0.5;
        const duck = {
            x: fromLeft ? 50 : this.canvas.width - 50,
            y: this.groundY - 50,
            vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 2),
            vy: -(2 + Math.random() * 2),
            type: duckType,
            ...duckColor,
            state: 'flying', // flying, hit, falling, escaped
            wingPhase: 0,
            hitTimer: 0,
            tool: tool
        };

        this.ducks.push(duck);
        this.ducksSpawned++;
        this.sounds.play('spawn');
    }

    darkenColor(hex) {
        const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - 50);
        const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - 50);
        const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - 50);
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    autoShoot() {
        // Auto-aim at nearest duck
        let nearestDuck = null;
        let nearestDist = Infinity;

        for (const duck of this.ducks) {
            if (duck.state !== 'flying') continue;
            const dx = duck.x - this.crosshair.x;
            const dy = duck.y - this.crosshair.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestDuck = duck;
            }
        }

        if (nearestDuck && this.shots > 0) {
            // Move crosshair toward duck
            const dx = nearestDuck.x - this.crosshair.x;
            const dy = nearestDuck.y - this.crosshair.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 40) {
                // Shoot!
                this.shoot(nearestDuck.x, nearestDuck.y);
            } else {
                // Track
                this.crosshair.x += dx * 0.15;
                this.crosshair.y += dy * 0.15;
            }
        } else {
            // Wander crosshair
            this.crosshair.x += (Math.random() - 0.5) * 5;
            this.crosshair.y += (Math.random() - 0.5) * 5;
            this.crosshair.x = Math.max(50, Math.min(this.canvas.width - 50, this.crosshair.x));
            this.crosshair.y = Math.max(50, Math.min(this.grassY - 50, this.crosshair.y));
        }
    }

    shoot(x, y) {
        if (this.shots <= 0) return;
        this.shots--;
        this.sounds.play('shoot');
        this.spawnParticles(x, y, '#ffff00', 8);

        // Check hits
        for (const duck of this.ducks) {
            if (duck.state !== 'flying') continue;

            const dx = duck.x - x;
            const dy = duck.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 50) {
                duck.state = 'hit';
                duck.hitTimer = 0;
                duck.vy = 0;
                duck.vx = 0;
                this.sounds.play('duckHit');
                this.ducksHit++;

                // Combo tracking
                this.comboHits++;
                this.comboTimer = this.comboTimeout;

                let pointsEarned = duck.points * this.round;

                // Apply combo multiplier
                if (this.comboHits >= 3) {
                    const comboMultiplier = Math.min(this.comboHits, 10);
                    pointsEarned = Math.floor(pointsEarned * (1 + comboMultiplier * 0.25));
                    this.sounds.play('combo');
                    this.addFloatingText(duck.x, duck.y - 20, `COMBO x${this.comboHits}!`, '#ff00ff');
                }

                // Extra particles for error ducks
                if (duck.isError) {
                    this.spawnParticles(duck.x, duck.y, '#ff0000', 20);
                    this.addFloatingText(duck.x, duck.y - 40, 'BUG SQUASHED!', '#ff4444');
                }

                this.score += pointsEarned;
                this.addFloatingText(duck.x, duck.y, `+${pointsEarned}`, '#ffcc00');
                break;
            }
        }
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Process task queue
        this.processTaskQueue();

        // Update combo timer
        if (this.comboTimer > 0) {
            this.comboTimer -= deltaTime;
            if (this.comboTimer <= 0) {
                this.comboHits = 0;
            }
        }

        // Between rounds
        if (this.betweenRounds) {
            this.roundEndTimer -= deltaTime;
            if (this.roundEndTimer <= 0) {
                this.startNewRound();
            }
            return;
        }

        // Auto spawn in demo mode
        this.spawnTimer += deltaTime;
        if (this.spawnTimer >= this.spawnInterval && this.ducks.length < this.maxDucks && this.ducksSpawned < this.ducksPerRound) {
            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task'];
            this.spawnDuck(tools[Math.floor(Math.random() * tools.length)]);
            this.spawnTimer = 0;
        }

        // Refill shots when all ducks processed or escaped
        if (this.shots === 0 && this.ducks.every(d => d.state !== 'flying')) {
            this.shots = this.maxShots;
        }

        // Auto-shoot
        if (this.ducks.some(d => d.state === 'flying')) {
            this.autoShoot();
        }

        // Update clouds
        this.clouds.forEach(cloud => {
            cloud.x += cloud.speed;
            if (cloud.x > this.canvas.width + cloud.width) {
                cloud.x = -cloud.width;
            }
        });

        // Update ducks
        for (let i = this.ducks.length - 1; i >= 0; i--) {
            const duck = this.ducks[i];

            switch (duck.state) {
                case 'flying':
                    duck.x += duck.vx;
                    duck.y += duck.vy;
                    duck.wingPhase += deltaTime * 0.02;

                    // Bounce off walls
                    if (duck.x < 30 || duck.x > this.canvas.width - 30) {
                        duck.vx *= -1;
                    }
                    if (duck.y < 30) {
                        duck.vy *= -1;
                    }

                    // Random direction changes
                    if (Math.random() < 0.01) {
                        duck.vx += (Math.random() - 0.5) * 2;
                        duck.vy += (Math.random() - 0.5) * 2;
                        // Keep in bounds
                        duck.vx = Math.max(-4, Math.min(4, duck.vx));
                        duck.vy = Math.max(-4, Math.min(2, duck.vy));
                    }

                    // Escape if time runs out (after ~5 seconds per duck)
                    if (duck.y > this.grassY - 30) {
                        duck.vy = -3;
                    }
                    break;

                case 'hit':
                    duck.hitTimer += deltaTime;
                    if (duck.hitTimer > 500) {
                        duck.state = 'falling';
                    }
                    break;

                case 'falling':
                    duck.y += 8;
                    duck.rotation = (duck.rotation || 0) + 0.2;
                    if (duck.y >= this.groundY) {
                        // Dog picks up duck
                        this.dog.state = 'holding';
                        this.dog.stateTimer = 0;
                        this.dog.heldDuck = duck;
                        this.ducks.splice(i, 1);
                    }
                    break;
            }

            // Check escape
            if (duck.state === 'flying' && (duck.y < -50 || duck.x < -50 || duck.x > this.canvas.width + 50)) {
                duck.state = 'escaped';
                this.ducksMissed++;
                this.sounds.play('escape');
                this.ducks.splice(i, 1);

                // Dog laughs
                if (this.dog.state === 'hidden') {
                    this.dog.state = 'laughing';
                    this.dog.stateTimer = 0;
                    this.sounds.play('dogLaugh');
                }
            }
        }

        // Update dog
        this.updateDog(deltaTime);

        // Check round end
        if (this.ducksSpawned >= this.ducksPerRound && this.ducks.length === 0 && this.dog.state === 'hidden') {
            this.endRound();
        }

        super.update(deltaTime);
    }

    updateDog(deltaTime) {
        this.dog.stateTimer += deltaTime;

        switch (this.dog.state) {
            case 'holding':
                if (this.dog.stateTimer > 1500) {
                    this.dog.state = 'hidden';
                    this.dog.heldDuck = null;
                    this.shots = this.maxShots;
                }
                break;

            case 'laughing':
                if (this.dog.stateTimer > 2000) {
                    this.dog.state = 'hidden';
                    this.shots = this.maxShots;
                }
                break;

            case 'sniffing':
                this.dog.x += 2;
                if (this.dog.stateTimer > 1000 || this.dog.x > this.canvas.width / 2 + 100) {
                    this.dog.state = 'jumping';
                    this.dog.stateTimer = 0;
                }
                break;

            case 'jumping':
                if (this.dog.stateTimer > 500) {
                    this.dog.state = 'hidden';
                }
                break;
        }
    }

    endRound() {
        this.betweenRounds = true;
        this.roundEndTimer = 3000;

        const hitRate = this.ducksHit / this.ducksPerRound;
        if (hitRate >= 1) {
            this.sounds.play('perfectRound');
            this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, 'PERFECT!', '#ffcc00', 40);
            this.score += 10000;
        } else if (hitRate >= 0.6) {
            this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, `ROUND ${this.round} CLEAR`, '#00ff88', 30);
        } else {
            this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, 'TRY AGAIN', '#ff4444', 30);
        }
    }

    startNewRound() {
        this.round++;
        this.ducksSpawned = 0;
        this.ducksHit = 0;
        this.ducksMissed = 0;
        this.shots = this.maxShots;
        this.betweenRounds = false;
        this.ducksPerRound = Math.min(10 + this.round * 2, 20);
        this.spawnInterval = Math.max(1000, 2000 - this.round * 100);
        this.sounds.play('roundStart');
    }

    render() {
        const ctx = this.ctx;

        // Sky gradient
        const skyGrad = ctx.createLinearGradient(0, 0, 0, this.grassY);
        skyGrad.addColorStop(0, '#87ceeb');
        skyGrad.addColorStop(1, '#e0f0ff');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, this.canvas.width, this.grassY);

        // Clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.clouds.forEach(cloud => {
            ctx.beginPath();
            ctx.arc(cloud.x, cloud.y, cloud.width / 3, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.width / 3, cloud.y - 10, cloud.width / 4, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.width / 2, cloud.y, cloud.width / 3.5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Trees
        this.trees.forEach(tree => {
            // Trunk
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(tree.x - 10, this.grassY - tree.height * 0.3, 20, tree.height * 0.3);
            // Foliage
            ctx.fillStyle = '#228b22';
            ctx.beginPath();
            ctx.moveTo(tree.x, this.grassY - tree.height);
            ctx.lineTo(tree.x + 40, this.grassY - tree.height * 0.3);
            ctx.lineTo(tree.x - 40, this.grassY - tree.height * 0.3);
            ctx.closePath();
            ctx.fill();
        });

        // Grass
        ctx.fillStyle = '#228b22';
        ctx.fillRect(0, this.grassY, this.canvas.width, 30);

        // Ground
        ctx.fillStyle = '#654321';
        ctx.fillRect(0, this.groundY, this.canvas.width, this.canvas.height - this.groundY);

        // Grass detail
        ctx.strokeStyle = '#32cd32';
        ctx.lineWidth = 2;
        for (let x = 0; x < this.canvas.width; x += 15) {
            ctx.beginPath();
            ctx.moveTo(x, this.grassY + 10);
            ctx.lineTo(x + 5, this.grassY - 5);
            ctx.stroke();
        }

        // Ducks
        this.ducks.forEach(duck => this.renderDuck(duck));

        // Dog
        this.renderDog();

        // Crosshair
        this.renderCrosshair();

        // UI
        this.renderUI();

        // Base effects
        super.render();
    }

    renderDuck(duck) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(duck.x, duck.y);

        if (duck.state === 'falling') {
            ctx.rotate(duck.rotation || 0);
        }

        // Wings
        const wingAngle = Math.sin(duck.wingPhase) * 0.5;

        if (duck.state === 'hit') {
            // Spinning when hit
            ctx.rotate(Date.now() * 0.01);
        }

        // Body
        ctx.fillStyle = duck.body;
        ctx.beginPath();
        ctx.ellipse(0, 0, 25, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Head
        ctx.fillStyle = duck.head;
        ctx.beginPath();
        ctx.arc(20, -5, 12, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#ffa500';
        ctx.beginPath();
        ctx.moveTo(30, -5);
        ctx.lineTo(40, -3);
        ctx.lineTo(30, 0);
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(24, -8, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(25, -8, 2, 0, Math.PI * 2);
        ctx.fill();

        // Wings
        ctx.fillStyle = duck.body;
        ctx.save();
        ctx.translate(-5, -5);
        ctx.rotate(wingAngle);
        ctx.beginPath();
        ctx.ellipse(0, -15, 8, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Tool label
        if (duck.tool && duck.state === 'flying') {
            ctx.fillStyle = '#fff';
            ctx.font = '10px JetBrains Mono';
            ctx.textAlign = 'center';
            ctx.fillText(duck.tool, 0, 30);
        }

        ctx.restore();
    }

    renderDog() {
        const ctx = this.ctx;
        const dog = this.dog;

        if (dog.state === 'hidden') return;

        ctx.save();
        ctx.translate(dog.x, dog.y);

        // Dog body
        ctx.fillStyle = '#d2691e';

        if (dog.state === 'laughing') {
            // Laughing animation
            const bounce = Math.sin(Date.now() * 0.02) * 5;
            ctx.translate(0, bounce);

            // Body
            ctx.beginPath();
            ctx.ellipse(0, -30, 25, 35, 0, 0, Math.PI * 2);
            ctx.fill();

            // Head
            ctx.beginPath();
            ctx.arc(0, -70, 20, 0, Math.PI * 2);
            ctx.fill();

            // Ears
            ctx.beginPath();
            ctx.ellipse(-18, -80, 8, 15, -0.3, 0, Math.PI * 2);
            ctx.ellipse(18, -80, 8, 15, 0.3, 0, Math.PI * 2);
            ctx.fill();

            // Eyes (closed, laughing)
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(-8, -72, 5, 0, Math.PI);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(8, -72, 5, 0, Math.PI);
            ctx.stroke();

            // Mouth (laughing)
            ctx.beginPath();
            ctx.arc(0, -60, 10, 0, Math.PI);
            ctx.stroke();

        } else if (dog.state === 'holding' && dog.heldDuck) {
            // Holding duck proudly
            ctx.translate(0, -20);

            // Body
            ctx.beginPath();
            ctx.ellipse(0, -20, 25, 30, 0, 0, Math.PI * 2);
            ctx.fill();

            // Head
            ctx.beginPath();
            ctx.arc(0, -55, 18, 0, Math.PI * 2);
            ctx.fill();

            // Ears
            ctx.beginPath();
            ctx.ellipse(-15, -65, 7, 12, -0.3, 0, Math.PI * 2);
            ctx.ellipse(15, -65, 7, 12, 0.3, 0, Math.PI * 2);
            ctx.fill();

            // Happy eyes
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(-7, -55, 3, 0, Math.PI * 2);
            ctx.arc(7, -55, 3, 0, Math.PI * 2);
            ctx.fill();

            // Nose
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.ellipse(0, -48, 5, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            // Holding up duck
            ctx.save();
            ctx.translate(30, -40);
            ctx.scale(0.5, 0.5);
            this.renderDuck(dog.heldDuck);
            ctx.restore();
        }

        ctx.restore();
    }

    renderCrosshair() {
        const ctx = this.ctx;
        const size = 20;

        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;

        // Outer circle
        ctx.beginPath();
        ctx.arc(this.crosshair.x, this.crosshair.y, size, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshairs
        ctx.beginPath();
        ctx.moveTo(this.crosshair.x - size - 5, this.crosshair.y);
        ctx.lineTo(this.crosshair.x - 5, this.crosshair.y);
        ctx.moveTo(this.crosshair.x + 5, this.crosshair.y);
        ctx.lineTo(this.crosshair.x + size + 5, this.crosshair.y);
        ctx.moveTo(this.crosshair.x, this.crosshair.y - size - 5);
        ctx.lineTo(this.crosshair.x, this.crosshair.y - 5);
        ctx.moveTo(this.crosshair.x, this.crosshair.y + 5);
        ctx.lineTo(this.crosshair.x, this.crosshair.y + size + 5);
        ctx.stroke();

        // Center dot
        ctx.fillStyle = '#ff0000';
        ctx.beginPath();
        ctx.arc(this.crosshair.x, this.crosshair.y, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    renderUI() {
        const ctx = this.ctx;

        // Score panel
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(10, 10, 150, 80);

        ctx.fillStyle = '#00ff88';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE`, 20, 35);
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillText(this.formatNumber(this.score), 20, 55);

        ctx.fillStyle = '#ffcc00';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.fillText(`ROUND ${this.round}`, 20, 80);

        // Shots remaining
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(this.canvas.width - 100, 10, 90, 40);

        ctx.fillStyle = '#ff4444';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('SHOTS', this.canvas.width - 20, 30);

        // Bullet icons
        for (let i = 0; i < this.maxShots; i++) {
            ctx.fillStyle = i < this.shots ? '#ffcc00' : '#333';
            ctx.fillRect(this.canvas.width - 90 + i * 25, 35, 8, 12);
        }

        // Duck hit indicators
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(this.canvas.width / 2 - 100, this.canvas.height - 40, 200, 30);

        ctx.fillStyle = '#888';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`HIT: ${this.ducksHit}/${this.ducksPerRound}`, this.canvas.width / 2, this.canvas.height - 20);

        // Between rounds overlay
        if (this.betweenRounds) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }
}
