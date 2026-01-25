// Pixel Aquarium Dashboard
// A relaxing aquarium where Claude Code activity spawns colorful fish

import { BaseGame } from '../shared/BaseGame.js';

class AquariumSoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.masterVolume = 0.15;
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
            return ['splash', 'error', 'treasure'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;

        switch (type) {
            case 'bubble': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(400 + Math.random() * 200, now);
                osc.frequency.exponentialRampToValueAtTime(800, now + 0.1);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            }

            case 'splash': {
                const noise = this.audioContext.createBufferSource();
                const buffer = this.audioContext.createBuffer(1, this.audioContext.sampleRate * 0.2, this.audioContext.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < data.length; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.3));
                }
                noise.buffer = buffer;
                const gain = this.audioContext.createGain();
                const filter = this.audioContext.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(2000, now);
                noise.connect(filter);
                filter.connect(gain);
                gain.connect(this.audioContext.destination);
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                noise.start(now);
                break;
            }

            case 'error': {
                // Murky warning sound
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.setValueAtTime(100, now + 0.2);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'treasure': {
                // Magical chime
                [800, 1000, 1200, 1500].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.1);
                    osc.type = 'sine';
                    gain.gain.setValueAtTime(this.masterVolume * 0.25, now + i * 0.1);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.2);
                    osc.start(now + i * 0.1);
                    osc.stop(now + i * 0.1 + 0.2);
                });
                break;
            }
        }
    }
}

export class AquariumDashboard extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#001830'
        });

        this.sounds = new AquariumSoundManager();

        // Fish
        this.fish = [];
        this.maxFish = 30;

        // Bubbles
        this.bubbles = [];

        // Plants
        this.plants = [];
        this.generatePlants();

        // Decorations
        this.rocks = [];
        this.generateRocks();

        // Treasure chest
        this.chest = {
            x: this.canvas.width - 120,
            y: this.canvas.height - 60,
            open: false,
            openTimer: 0
        };

        // Light rays
        this.lightRays = [];
        this.generateLightRays();

        // Stats
        this.fishSpawned = 0;
        this.bubblesPopped = 0;

        // Error tracking
        this.lastErrorCount = 0;
        this.waterMurkiness = 0;

        // Tool to fish type mapping
        this.toolToFish = {
            'Read': { color: '#00ff88', size: 'small', pattern: 'stripe' },
            'Grep': { color: '#00ccff', size: 'small', pattern: 'solid' },
            'Glob': { color: '#ffcc00', size: 'small', pattern: 'dots' },
            'Write': { color: '#ff6644', size: 'medium', pattern: 'stripe' },
            'Edit': { color: '#ff66ff', size: 'medium', pattern: 'solid' },
            'Bash': { color: '#cc66ff', size: 'large', pattern: 'stripe' },
            'Task': { color: '#ff4444', size: 'large', pattern: 'dots' }
        };

        // Initial fish
        for (let i = 0; i < 10; i++) {
            this.spawnFish(['Read', 'Write', 'Edit'][Math.floor(Math.random() * 3)]);
        }
    }

    generatePlants() {
        const plantColors = ['#228b22', '#32cd32', '#006400', '#2e8b57'];

        for (let i = 0; i < 12; i++) {
            this.plants.push({
                x: 30 + i * 80 + Math.random() * 40,
                height: 60 + Math.random() * 100,
                width: 15 + Math.random() * 20,
                color: plantColors[Math.floor(Math.random() * plantColors.length)],
                sway: Math.random() * Math.PI * 2,
                swaySpeed: 0.001 + Math.random() * 0.002
            });
        }
    }

    generateRocks() {
        for (let i = 0; i < 8; i++) {
            this.rocks.push({
                x: 50 + Math.random() * (this.canvas.width - 100),
                y: this.canvas.height - 30 - Math.random() * 20,
                width: 30 + Math.random() * 40,
                height: 20 + Math.random() * 30,
                color: `rgb(${80 + Math.random() * 40}, ${70 + Math.random() * 30}, ${60 + Math.random() * 20})`
            });
        }
    }

    generateLightRays() {
        for (let i = 0; i < 5; i++) {
            this.lightRays.push({
                x: Math.random() * this.canvas.width,
                width: 30 + Math.random() * 50,
                opacity: 0.05 + Math.random() * 0.1,
                speed: 0.1 + Math.random() * 0.2
            });
        }
    }

    spawnFish(tool) {
        if (this.fish.length >= this.maxFish) {
            // Remove oldest fish
            this.fish.shift();
        }

        const config = this.toolToFish[tool] || this.toolToFish['Read'];
        const sizes = { small: 15, medium: 25, large: 35 };
        const size = sizes[config.size];

        const fromLeft = Math.random() < 0.5;
        const fish = {
            x: fromLeft ? -size * 2 : this.canvas.width + size * 2,
            y: 50 + Math.random() * (this.canvas.height - 150),
            vx: (fromLeft ? 1 : -1) * (0.5 + Math.random() * 1.5),
            vy: 0,
            size,
            color: config.color,
            pattern: config.pattern,
            tool,
            tailPhase: Math.random() * Math.PI * 2,
            targetY: null
        };

        this.fish.push(fish);
        this.fishSpawned++;
        this.sounds.play('splash');
    }

    spawnBubble(x, y) {
        this.bubbles.push({
            x: x + Math.random() * 10 - 5,
            y: y || this.canvas.height - 30,
            size: 3 + Math.random() * 6,
            speed: 1 + Math.random() * 2,
            wobble: Math.random() * Math.PI * 2
        });
    }

    queueTask(task) {
        super.queueTask(task);

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
        }
        this.lastErrorCount = currentErrors;

        this.spawnFish(task.tool);

        // Spawn bubbles
        for (let i = 0; i < 5; i++) {
            this.spawnBubble(Math.random() * this.canvas.width);
        }

        // Open treasure chest briefly
        this.chest.open = true;
        this.chest.openTimer = 2000;
        this.sounds.play('treasure');
    }

    onNewError(count) {
        this.waterMurkiness = Math.min(0.5, this.waterMurkiness + 0.1 * count);
        this.sounds.play('error');
        this.triggerScreenFlash('#ff0000', 0.2);

        // Spawn "error" fish (red piranhas)
        for (let i = 0; i < count; i++) {
            this.spawnErrorFish();
        }
    }

    spawnErrorFish() {
        const fromLeft = Math.random() < 0.5;
        const fish = {
            x: fromLeft ? -30 : this.canvas.width + 30,
            y: 50 + Math.random() * (this.canvas.height - 150),
            vx: (fromLeft ? 1 : -1) * (2 + Math.random()),
            vy: 0,
            size: 20,
            color: '#ff0000',
            pattern: 'solid',
            tool: 'ERROR',
            tailPhase: Math.random() * Math.PI * 2,
            targetY: null,
            isError: true
        };
        this.fish.push(fish);
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Update fish
        this.fish.forEach(fish => {
            // Movement
            fish.x += fish.vx;

            // Occasional direction change
            if (Math.random() < 0.005) {
                fish.targetY = 50 + Math.random() * (this.canvas.height - 150);
            }

            if (fish.targetY !== null) {
                const dy = fish.targetY - fish.y;
                fish.vy = dy * 0.02;
                fish.y += fish.vy;
                if (Math.abs(dy) < 5) fish.targetY = null;
            }

            // Bounce off edges
            if (fish.x < -fish.size * 3) fish.vx = Math.abs(fish.vx);
            if (fish.x > this.canvas.width + fish.size * 3) fish.vx = -Math.abs(fish.vx);

            // Tail animation
            fish.tailPhase += deltaTime * 0.01;
        });

        // Update bubbles
        this.bubbles = this.bubbles.filter(bubble => {
            bubble.y -= bubble.speed;
            bubble.x += Math.sin(bubble.wobble + Date.now() * 0.005) * 0.5;

            if (bubble.y < -10) {
                this.bubblesPopped++;
                return false;
            }
            return true;
        });

        // Random bubble spawn
        if (Math.random() < 0.02) {
            this.spawnBubble(100 + Math.random() * (this.canvas.width - 200));
        }

        // Update plants sway
        this.plants.forEach(plant => {
            plant.sway += plant.swaySpeed * deltaTime;
        });

        // Update light rays
        this.lightRays.forEach(ray => {
            ray.x += ray.speed;
            if (ray.x > this.canvas.width + ray.width) {
                ray.x = -ray.width;
            }
        });

        // Update treasure chest
        if (this.chest.open) {
            this.chest.openTimer -= deltaTime;
            if (this.chest.openTimer <= 0) {
                this.chest.open = false;
            }
        }

        // Water clears over time
        this.waterMurkiness = Math.max(0, this.waterMurkiness - deltaTime * 0.0001);

        super.update(deltaTime);
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Water gradient
        const waterGrad = ctx.createLinearGradient(0, 0, 0, h);
        waterGrad.addColorStop(0, '#001020');
        waterGrad.addColorStop(0.5, '#002040');
        waterGrad.addColorStop(1, '#003060');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, 0, w, h);

        // Light rays
        this.renderLightRays();

        // Sand
        ctx.fillStyle = '#c2a366';
        ctx.fillRect(0, h - 40, w, 40);

        // Rocks
        this.renderRocks();

        // Plants (back)
        this.renderPlants(true);

        // Treasure chest
        this.renderChest();

        // Fish
        this.renderFish();

        // Plants (front)
        this.renderPlants(false);

        // Bubbles
        this.renderBubbles();

        // Glass reflection
        this.renderGlassEffect();

        // Stats panel
        this.renderStats();

        super.render();
    }

    renderLightRays() {
        const ctx = this.ctx;
        this.lightRays.forEach(ray => {
            const gradient = ctx.createLinearGradient(ray.x, 0, ray.x + ray.width, this.canvas.height);
            gradient.addColorStop(0, `rgba(255, 255, 200, ${ray.opacity})`);
            gradient.addColorStop(1, 'rgba(255, 255, 200, 0)');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(ray.x, 0);
            ctx.lineTo(ray.x + ray.width, 0);
            ctx.lineTo(ray.x + ray.width + 50, this.canvas.height);
            ctx.lineTo(ray.x + 50, this.canvas.height);
            ctx.closePath();
            ctx.fill();
        });
    }

    renderRocks() {
        const ctx = this.ctx;
        this.rocks.forEach(rock => {
            ctx.fillStyle = rock.color;
            ctx.beginPath();
            ctx.ellipse(rock.x, rock.y, rock.width / 2, rock.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderPlants(back) {
        const ctx = this.ctx;
        const plantsToDraw = back ? this.plants.slice(0, 6) : this.plants.slice(6);

        plantsToDraw.forEach(plant => {
            const sway = Math.sin(plant.sway) * 10;

            ctx.fillStyle = plant.color;
            ctx.beginPath();

            // Draw wavy plant
            const segments = 10;
            for (let i = 0; i <= segments; i++) {
                const t = i / segments;
                const x = plant.x + Math.sin(plant.sway + t * 3) * (10 + t * sway);
                const y = this.canvas.height - 40 - t * plant.height;
                const width = plant.width * (1 - t * 0.7);

                if (i === 0) {
                    ctx.moveTo(x - width / 2, y);
                }
                ctx.lineTo(x - width / 2, y);
            }

            for (let i = segments; i >= 0; i--) {
                const t = i / segments;
                const x = plant.x + Math.sin(plant.sway + t * 3) * (10 + t * sway);
                const y = this.canvas.height - 40 - t * plant.height;
                const width = plant.width * (1 - t * 0.7);
                ctx.lineTo(x + width / 2, y);
            }

            ctx.closePath();
            ctx.fill();
        });
    }

    renderChest() {
        const ctx = this.ctx;
        const chest = this.chest;

        // Base
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(chest.x, chest.y, 60, 40);

        // Lid
        ctx.save();
        ctx.translate(chest.x, chest.y);
        if (chest.open) {
            ctx.rotate(-0.5);
        }
        ctx.fillStyle = '#A0522D';
        ctx.fillRect(0, -5, 60, 20);

        // Gold trim
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(25, -5, 10, 20);
        ctx.restore();

        // Sparkle when open
        if (chest.open) {
            ctx.fillStyle = '#FFD700';
            for (let i = 0; i < 5; i++) {
                const sparkleX = chest.x + 30 + Math.sin(Date.now() * 0.01 + i) * 20;
                const sparkleY = chest.y - 20 - Math.abs(Math.sin(Date.now() * 0.005 + i)) * 30;
                ctx.beginPath();
                ctx.arc(sparkleX, sparkleY, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    renderFish() {
        const ctx = this.ctx;

        this.fish.forEach(fish => {
            ctx.save();
            ctx.translate(fish.x, fish.y);

            // Flip based on direction
            if (fish.vx < 0) {
                ctx.scale(-1, 1);
            }

            // Body
            ctx.fillStyle = fish.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, fish.size, fish.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Pattern
            if (fish.pattern === 'stripe') {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                for (let i = -2; i <= 2; i++) {
                    ctx.fillRect(i * 6, -fish.size * 0.4, 3, fish.size * 0.8);
                }
            } else if (fish.pattern === 'dots') {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                for (let i = 0; i < 3; i++) {
                    ctx.beginPath();
                    ctx.arc(-fish.size * 0.3 + i * fish.size * 0.3, 0, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Tail
            const tailSwing = Math.sin(fish.tailPhase) * 8;
            ctx.fillStyle = fish.color;
            ctx.beginPath();
            ctx.moveTo(-fish.size, 0);
            ctx.lineTo(-fish.size - fish.size * 0.6, -fish.size * 0.4 + tailSwing);
            ctx.lineTo(-fish.size - fish.size * 0.6, fish.size * 0.4 + tailSwing);
            ctx.closePath();
            ctx.fill();

            // Fin
            ctx.beginPath();
            ctx.moveTo(0, -fish.size * 0.3);
            ctx.lineTo(fish.size * 0.2, -fish.size * 0.7);
            ctx.lineTo(fish.size * 0.4, -fish.size * 0.3);
            ctx.closePath();
            ctx.fill();

            // Eye
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(fish.size * 0.5, -fish.size * 0.1, fish.size * 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(fish.size * 0.55, -fish.size * 0.1, fish.size * 0.08, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        });
    }

    renderBubbles() {
        const ctx = this.ctx;

        this.bubbles.forEach(bubble => {
            // Outer bubble
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(bubble.x, bubble.y, bubble.size, 0, Math.PI * 2);
            ctx.stroke();

            // Highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.arc(bubble.x - bubble.size * 0.3, bubble.y - bubble.size * 0.3, bubble.size * 0.3, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderGlassEffect() {
        const ctx = this.ctx;

        // Water murkiness overlay (from errors)
        if (this.waterMurkiness > 0) {
            ctx.fillStyle = `rgba(100, 50, 0, ${this.waterMurkiness})`;
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Top reflection
        const reflectGrad = ctx.createLinearGradient(0, 0, 0, 50);
        reflectGrad.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
        reflectGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = reflectGrad;
        ctx.fillRect(0, 0, this.canvas.width, 50);

        // Corner reflections
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(100, 0);
        ctx.lineTo(0, 100);
        ctx.closePath();
        ctx.fill();
    }

    renderStats() {
        const ctx = this.ctx;

        // Panel
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(10, 10, 150, 70);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, 150, 70);

        ctx.fillStyle = '#00ccff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('AQUARIUM', 20, 30);

        ctx.font = '9px JetBrains Mono';
        ctx.fillStyle = '#00ff88';
        ctx.fillText(`Fish: ${this.fish.length}`, 20, 50);
        ctx.fillText(`Spawned: ${this.fishSpawned}`, 20, 65);
    }
}
