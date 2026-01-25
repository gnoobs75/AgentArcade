// VisualEffectsManager - Enhanced visual effects for Agent Arcade games
// Provides themed particles, persistent decals, and celebration effects

export class VisualEffectsManager {
    constructor(ctx, canvas, options = {}) {
        this.ctx = ctx;
        this.canvas = canvas;
        this.theme = options.theme || 'default';

        // Decals (persistent marks that fade over time)
        this.decals = [];
        this.maxDecals = options.maxDecals || 100;
        this.enableDecals = options.enableDecals !== false;
        this.decalLifetime = options.decalLifetime || 4000; // ms

        // Enhanced particles
        this.particles = [];
        this.maxParticles = options.maxParticles || 300;

        // Screen effects
        this.screenFlash = null;
        this.screenShake = { intensity: 0, decay: 0.95 };
        this.scanlines = options.scanlines || false;
        this.vignette = options.vignette || false;

        // Get theme-specific particle presets
        this.presets = this.getThemePresets();
    }

    getThemePresets() {
        return {
            default: {
                explosion: { colors: ['#ff4400', '#ff8800', '#ffcc00'], count: 20, speed: 5, size: 4, life: 1.0, gravity: 0.1 },
                sparkle: { colors: ['#ffffff', '#ffffaa', '#ffff00'], count: 10, speed: 3, size: 2, life: 0.8, gravity: 0 },
                dust: { colors: ['#888888', '#aaaaaa', '#666666'], count: 8, speed: 2, size: 3, life: 0.6, gravity: 0.05 }
            },
            retro: {
                heart: { colors: ['#ff4466', '#ff6688', '#ff88aa'], count: 1, speed: 1, size: 8, life: 1.5, gravity: -0.03, shape: 'heart' },
                sparkle: { colors: ['#ffff00', '#ffffff'], count: 8, speed: 2, size: 3, life: 0.6, gravity: 0, shape: 'square' },
                zzz: { colors: ['#8888ff', '#aaaaff'], count: 1, speed: 0.5, size: 10, life: 2.0, gravity: -0.01, shape: 'text', text: 'Z' },
                tear: { colors: ['#4488ff', '#66aaff'], count: 1, speed: 1, size: 4, life: 1.0, gravity: 0.08, shape: 'tear' },
                firework: { colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff'], count: 30, speed: 6, size: 3, life: 1.2, gravity: 0.05 }
            },
            military: {
                bulletHole: { decal: true, color: '#111111', size: 3, lifetime: 4000, scorchRing: true },
                explosion: { colors: ['#ff4400', '#ff2200', '#ff6600', '#ffaa00'], count: 30, speed: 6, size: 5, life: 1.2, gravity: 0.15 },
                debris: { colors: ['#444444', '#666666', '#888888'], count: 15, speed: 4, size: 4, life: 1.5, gravity: 0.2, rotation: true },
                smoke: { colors: ['#333333', '#555555', '#777777'], count: 10, speed: 1, size: 8, life: 2.0, gravity: -0.02, fade: true },
                tracer: { colors: ['#ffff00', '#ffffff'], count: 1, speed: 15, size: 2, life: 0.3, gravity: 0, trail: true }
            },
            scifi: {
                energy: { colors: ['#00ffff', '#00aaff', '#0088ff'], count: 15, speed: 4, size: 3, life: 0.8, gravity: 0, glow: true },
                shield: { colors: ['#00ffff', '#88ffff'], count: 20, speed: 2, size: 2, life: 0.5, gravity: 0, ring: true },
                warp: { colors: ['#ffffff', '#aaaaff', '#8888ff'], count: 30, speed: 8, size: 2, life: 0.6, gravity: 0, radial: true },
                spark: { colors: ['#ffff00', '#ffffff', '#88ffff'], count: 8, speed: 5, size: 2, life: 0.4, gravity: 0.1 }
            },
            medical: {
                cure: { colors: ['#00ff88', '#44ffaa', '#88ffcc'], count: 15, speed: 3, size: 4, life: 1.0, gravity: -0.02 },
                splatter: { decal: true, colors: ['#ff0000', '#cc0000', '#990000'], size: 8, lifetime: 3000, splash: true },
                pulse: { colors: ['#ff4444', '#ff6666'], count: 5, speed: 2, size: 3, life: 0.6, gravity: 0, ring: true },
                sanitize: { colors: ['#00ff00', '#88ff88', '#aaffaa'], count: 20, speed: 2, size: 2, life: 0.8, gravity: 0, wave: true }
            },
            nature: {
                bubble: { colors: ['#88ddff', '#aaeeff', '#ccffff'], count: 5, speed: 1, size: 6, life: 2.0, gravity: -0.03, shape: 'circle', outline: true },
                splash: { colors: ['#4488ff', '#66aaff', '#88ccff'], count: 12, speed: 4, size: 3, life: 0.8, gravity: 0.1 },
                leaf: { colors: ['#44aa44', '#66cc66', '#88ee88'], count: 3, speed: 1, size: 6, life: 2.5, gravity: 0.02, sway: true },
                ripple: { colors: ['#88ddff'], count: 1, speed: 0, size: 10, life: 1.0, gravity: 0, ring: true, expand: true }
            },
            arcade: {
                explosion: { colors: ['#ff4400', '#ff8800', '#ffcc00', '#ffffff'], count: 20, speed: 5, size: 4, life: 0.8, gravity: 0.1 },
                coin: { colors: ['#ffdd00', '#ffff00', '#ffffff'], count: 8, speed: 3, size: 3, life: 0.6, gravity: 0.05 },
                powerup: { colors: ['#00ff00', '#44ff44', '#88ff88'], count: 12, speed: 4, size: 3, life: 0.7, gravity: -0.05 },
                hit: { colors: ['#ffffff'], count: 5, speed: 4, size: 2, life: 0.3, gravity: 0 },
                energy: { colors: ['#00ffff', '#00aaff', '#0088ff'], count: 15, speed: 4, size: 3, life: 0.8, gravity: 0, glow: true },
                firework: { colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'], count: 25, speed: 5, size: 3, life: 1.0, gravity: 0.04 },
                sparkle: { colors: ['#ffffff', '#ffff88', '#88ffff'], count: 8, speed: 2, size: 3, life: 0.7, gravity: 0, twinkle: true }
            },
            cute: {
                heart: { colors: ['#ff6699', '#ff88aa', '#ffaacc'], count: 3, speed: 2, size: 10, life: 1.5, gravity: -0.02, shape: 'heart' },
                sparkle: { colors: ['#ffff00', '#ffffff', '#ffaaff'], count: 10, speed: 2, size: 4, life: 0.8, gravity: 0, twinkle: true },
                star: { colors: ['#ffff00', '#ffdd00'], count: 5, speed: 1.5, size: 8, life: 1.2, gravity: -0.01, shape: 'star', spin: true },
                confetti: { colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'], count: 25, speed: 4, size: 5, life: 2.0, gravity: 0.04, shape: 'square', spin: true },
                sad: { colors: ['#4488ff', '#66aaff'], count: 1, speed: 1, size: 5, life: 1.2, gravity: 0.1, shape: 'tear' },
                rise: { colors: ['#ffff88', '#ffffff', '#ffaaff'], count: 1, speed: 1.5, size: 5, life: 1.5, gravity: -0.05, twinkle: true },
                firework: { colors: ['#ff6699', '#ffff00', '#00ffff', '#ff88aa', '#88ff88'], count: 20, speed: 5, size: 3, life: 1.0, gravity: 0.03 }
            }
        };
    }

    // Spawn particles using a preset
    spawn(presetName, x, y, options = {}) {
        const themePresets = this.presets[this.theme] || this.presets.default;
        const preset = themePresets[presetName] || this.presets.default.explosion;

        // Handle decals
        if (preset.decal) {
            this.addDecal(x, y, preset);
            return;
        }

        const count = options.count || preset.count;
        const colors = options.colors || preset.colors;

        for (let i = 0; i < count; i++) {
            if (this.particles.length >= this.maxParticles) {
                this.particles.shift(); // Remove oldest
            }

            const angle = (preset.radial || preset.ring)
                ? (i / count) * Math.PI * 2
                : Math.random() * Math.PI * 2;

            const speed = (preset.ring ? 1 : Math.random()) * (options.speed || preset.speed);

            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: (options.size || preset.size) * (0.5 + Math.random() * 0.5),
                color: colors[Math.floor(Math.random() * colors.length)],
                life: options.life || preset.life,
                maxLife: options.life || preset.life,
                gravity: preset.gravity || 0,
                shape: preset.shape || 'circle',
                text: preset.text,
                rotation: preset.rotation ? Math.random() * Math.PI * 2 : 0,
                spin: preset.spin ? (Math.random() - 0.5) * 0.2 : 0,
                sway: preset.sway ? Math.random() * Math.PI * 2 : 0,
                glow: preset.glow,
                trail: preset.trail ? [] : null,
                outline: preset.outline,
                expand: preset.expand,
                twinkle: preset.twinkle,
                ring: preset.ring,
                wave: preset.wave
            });
        }
    }

    // Add a persistent decal
    addDecal(x, y, options = {}) {
        if (!this.enableDecals) return;

        if (this.decals.length >= this.maxDecals) {
            this.decals.shift(); // Remove oldest
        }

        const preset = typeof options === 'string'
            ? (this.presets[this.theme]?.[options] || {})
            : options;

        this.decals.push({
            x,
            y,
            size: preset.size || 3,
            color: preset.color || '#111111',
            colors: preset.colors,
            scorchRing: preset.scorchRing,
            splash: preset.splash,
            createdAt: performance.now(),
            lifetime: preset.lifetime || this.decalLifetime,
            alpha: 1
        });
    }

    // Quick spawn methods
    spawnHeart(x, y) { this.spawn('heart', x, y); }
    spawnSparkle(x, y) { this.spawn('sparkle', x, y); }
    spawnStar(x, y) { this.spawn('star', x, y); }
    spawnExplosion(x, y) { this.spawn('explosion', x, y); }
    spawnBubble(x, y) { this.spawn('bubble', x, y); }

    // Spawn multiple fireworks
    spawnFireworks(x, y, count = 5) {
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const fx = x + (Math.random() - 0.5) * 200;
                const fy = y + (Math.random() - 0.5) * 100;
                this.spawn('firework', fx, fy);
            }, i * 200);
        }
    }

    // Screen flash effect
    flash(color = '#ffffff', alpha = 0.3, duration = 200) {
        this.screenFlash = {
            color,
            alpha,
            startTime: performance.now(),
            duration
        };
    }

    // Screen shake effect
    shake(intensity = 5) {
        this.screenShake.intensity = Math.max(this.screenShake.intensity, intensity);
    }

    // Update all effects
    update(deltaTime) {
        const now = performance.now();
        const dt = deltaTime / 1000;

        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];

            // Apply velocity
            p.x += p.vx;
            p.y += p.vy;

            // Apply gravity
            p.vy += p.gravity;

            // Apply sway
            if (p.sway !== undefined) {
                p.sway += dt * 2;
                p.vx += Math.sin(p.sway) * 0.1;
            }

            // Apply spin
            if (p.spin) {
                p.rotation += p.spin;
            }

            // Expand for ring effects
            if (p.expand) {
                p.size += dt * 20;
            }

            // Update trail
            if (p.trail) {
                p.trail.push({ x: p.x, y: p.y });
                if (p.trail.length > 10) p.trail.shift();
            }

            // Decrease life
            p.life -= dt;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        // Update decals
        for (let i = this.decals.length - 1; i >= 0; i--) {
            const d = this.decals[i];
            const age = now - d.createdAt;

            if (age >= d.lifetime) {
                this.decals.splice(i, 1);
            } else {
                // Fade out over lifetime
                d.alpha = 1 - (age / d.lifetime);
            }
        }

        // Update screen shake
        if (this.screenShake.intensity > 0) {
            this.screenShake.intensity *= this.screenShake.decay;
            if (this.screenShake.intensity < 0.1) {
                this.screenShake.intensity = 0;
            }
        }
    }

    // Render all effects
    render() {
        const ctx = this.ctx;

        // Apply screen shake
        if (this.screenShake.intensity > 0) {
            ctx.save();
            const shakeX = (Math.random() - 0.5) * this.screenShake.intensity * 2;
            const shakeY = (Math.random() - 0.5) * this.screenShake.intensity * 2;
            ctx.translate(shakeX, shakeY);
        }

        // Render decals (behind everything)
        this.renderDecals();

        // Render particles
        this.renderParticles();

        // Restore from shake
        if (this.screenShake.intensity > 0) {
            ctx.restore();
        }

        // Render screen flash (on top of everything)
        this.renderScreenFlash();

        // Optional post-processing
        if (this.scanlines) this.renderScanlines();
        if (this.vignette) this.renderVignette();
    }

    renderDecals() {
        const ctx = this.ctx;

        this.decals.forEach(d => {
            ctx.save();
            ctx.globalAlpha = d.alpha;

            if (d.splash && d.colors) {
                // Splash pattern (multiple dots)
                const splashCount = 5 + Math.floor(Math.random() * 5);
                for (let i = 0; i < splashCount; i++) {
                    const angle = (i / splashCount) * Math.PI * 2;
                    const dist = d.size * (0.5 + Math.random() * 0.5);
                    const sx = d.x + Math.cos(angle) * dist;
                    const sy = d.y + Math.sin(angle) * dist;
                    const color = d.colors[Math.floor(Math.random() * d.colors.length)];

                    ctx.beginPath();
                    ctx.arc(sx, sy, d.size * 0.3, 0, Math.PI * 2);
                    ctx.fillStyle = color;
                    ctx.fill();
                }
            } else {
                // Standard decal (bullet hole style)
                ctx.beginPath();
                ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
                ctx.fillStyle = d.color;
                ctx.fill();

                if (d.scorchRing) {
                    ctx.beginPath();
                    ctx.arc(d.x, d.y, d.size * 1.5, 0, Math.PI * 2);
                    ctx.strokeStyle = '#333333';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            }

            ctx.restore();
        });
    }

    renderParticles() {
        const ctx = this.ctx;

        this.particles.forEach(p => {
            ctx.save();

            const alpha = p.life / p.maxLife;
            ctx.globalAlpha = p.twinkle ? alpha * (0.5 + Math.sin(p.life * 20) * 0.5) : alpha;

            // Glow effect
            if (p.glow) {
                ctx.shadowBlur = 10;
                ctx.shadowColor = p.color;
            }

            ctx.fillStyle = p.color;
            ctx.strokeStyle = p.color;

            // Draw trail first
            if (p.trail && p.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(p.trail[0].x, p.trail[0].y);
                for (let i = 1; i < p.trail.length; i++) {
                    ctx.lineTo(p.trail[i].x, p.trail[i].y);
                }
                ctx.lineTo(p.x, p.y);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * 0.5;
                ctx.stroke();
            }

            // Draw particle based on shape
            ctx.translate(p.x, p.y);
            if (p.rotation) ctx.rotate(p.rotation);

            switch (p.shape) {
                case 'square':
                    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                    break;

                case 'heart':
                    this.drawHeart(ctx, p.size);
                    break;

                case 'star':
                    this.drawStar(ctx, p.size, 5);
                    break;

                case 'tear':
                    this.drawTear(ctx, p.size);
                    break;

                case 'text':
                    ctx.font = `${p.size}px "Press Start 2P", monospace`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(p.text, 0, 0);
                    break;

                case 'circle':
                default:
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
                    if (p.outline) {
                        ctx.lineWidth = 1;
                        ctx.stroke();
                    } else if (p.ring) {
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    } else {
                        ctx.fill();
                    }
                    break;
            }

            ctx.restore();
        });
    }

    drawHeart(ctx, size) {
        ctx.beginPath();
        ctx.moveTo(0, size * 0.3);
        ctx.bezierCurveTo(-size * 0.5, -size * 0.3, -size, size * 0.1, 0, size);
        ctx.bezierCurveTo(size, size * 0.1, size * 0.5, -size * 0.3, 0, size * 0.3);
        ctx.fill();
    }

    drawStar(ctx, size, points = 5) {
        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const r = i % 2 === 0 ? size : size * 0.4;
            const angle = (i * Math.PI) / points - Math.PI / 2;
            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
    }

    drawTear(ctx, size) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.5, 0, Math.PI);
        ctx.lineTo(0, size);
        ctx.closePath();
        ctx.fill();
    }

    renderScreenFlash() {
        if (!this.screenFlash) return;

        const now = performance.now();
        const elapsed = now - this.screenFlash.startTime;

        if (elapsed >= this.screenFlash.duration) {
            this.screenFlash = null;
            return;
        }

        const progress = elapsed / this.screenFlash.duration;
        const alpha = this.screenFlash.alpha * (1 - progress);

        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = this.screenFlash.color;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.restore();
    }

    renderScanlines() {
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = 0.1;
        ctx.fillStyle = '#000000';

        for (let y = 0; y < this.canvas.height; y += 3) {
            ctx.fillRect(0, y, this.canvas.width, 1);
        }

        ctx.restore();
    }

    renderVignette() {
        const ctx = this.ctx;
        const gradient = ctx.createRadialGradient(
            this.canvas.width / 2, this.canvas.height / 2, this.canvas.height * 0.3,
            this.canvas.width / 2, this.canvas.height / 2, this.canvas.height * 0.8
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,0.5)');

        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();
    }

    // Clear all effects
    clear() {
        this.particles = [];
        this.decals = [];
        this.screenFlash = null;
        this.screenShake.intensity = 0;
    }
}
