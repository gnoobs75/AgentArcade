// GhostRider - Thermal Renderer
// Handles FLIR visual modes, HUD rendering, and effects

export class ThermalRenderer {
    constructor(game) {
        this.game = game;

        // Visual mode definitions
        this.modes = {
            WHOT: {
                name: 'WHITE HOT',
                background: '#0a0a0a',
                hotColor: '#ffffff',
                coldColor: '#1a1a1a',
                midColor: '#666666',
                scanlineAlpha: 0.12,
                noiseLevel: 0.06,
                vignetteStrength: 0.4
            },
            BHOT: {
                name: 'BLACK HOT',
                background: '#d8d8d8',
                hotColor: '#000000',
                coldColor: '#aaaaaa',
                midColor: '#555555',
                scanlineAlpha: 0.08,
                noiseLevel: 0.04,
                vignetteStrength: 0.3
            },
            TV: {
                name: 'TV DAY',
                background: '#2a2a2a',
                hotColor: '#e0e0e0',
                coldColor: '#3a3a3a',
                midColor: '#808080',
                scanlineAlpha: 0.06,
                noiseLevel: 0.02,
                vignetteStrength: 0.25
            },
            IR: {
                name: 'IR NIGHT',
                background: '#001a00',
                hotColor: '#00ff00',
                coldColor: '#002200',
                midColor: '#005500',
                scanlineAlpha: 0.1,
                noiseLevel: 0.08,
                vignetteStrength: 0.35
            },
            FLIR: {
                name: 'FLIR+',
                background: '#0a0a1a',
                hotColor: '#ff4400',
                coldColor: '#0044ff',
                midColor: '#ffff00',
                scanlineAlpha: 0.08,
                noiseLevel: 0.05,
                vignetteStrength: 0.3,
                useHeatGradient: true
            }
        };

        // Noise texture
        this.noiseCanvas = document.createElement('canvas');
        this.noiseCanvas.width = 256;
        this.noiseCanvas.height = 256;
        this.noiseCtx = this.noiseCanvas.getContext('2d');
        this.generateNoiseTexture();

        // Animation
        this.time = 0;
        this.glitchTimer = 0;
        this.glitchActive = false;
    }

    getMode() {
        return this.modes[this.game.visualMode] || this.modes.WHOT;
    }

    getHeatColor(heatLevel) {
        const mode = this.getMode();

        if (mode.useHeatGradient) {
            // FLIR+ mode - blue to red gradient
            return this.heatGradient(heatLevel);
        }

        // Interpolate between cold, mid, and hot
        if (heatLevel < 0.5) {
            return this.lerpColor(mode.coldColor, mode.midColor, heatLevel * 2);
        } else {
            return this.lerpColor(mode.midColor, mode.hotColor, (heatLevel - 0.5) * 2);
        }
    }

    heatGradient(t) {
        // Blue (cold) -> Cyan -> Green -> Yellow -> Red (hot)
        if (t < 0.25) {
            return this.lerpColor('#0044ff', '#00ffff', t * 4);
        } else if (t < 0.5) {
            return this.lerpColor('#00ffff', '#00ff00', (t - 0.25) * 4);
        } else if (t < 0.75) {
            return this.lerpColor('#00ff00', '#ffff00', (t - 0.5) * 4);
        } else {
            return this.lerpColor('#ffff00', '#ff4400', (t - 0.75) * 4);
        }
    }

    lerpColor(color1, color2, t) {
        const c1 = this.hexToRgb(color1);
        const c2 = this.hexToRgb(color2);

        const r = Math.round(c1.r + (c2.r - c1.r) * t);
        const g = Math.round(c1.g + (c2.g - c1.g) * t);
        const b = Math.round(c1.b + (c2.b - c1.b) * t);

        return `rgb(${r}, ${g}, ${b})`;
    }

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }

    generateNoiseTexture() {
        const imageData = this.noiseCtx.createImageData(256, 256);
        for (let i = 0; i < imageData.data.length; i += 4) {
            const v = Math.random() * 255;
            imageData.data[i] = v;
            imageData.data[i + 1] = v;
            imageData.data[i + 2] = v;
            imageData.data[i + 3] = 255;
        }
        this.noiseCtx.putImageData(imageData, 0, 0);
    }

    renderBackground(ctx) {
        const mode = this.getMode();
        ctx.fillStyle = mode.background;
        ctx.fillRect(0, 0, this.game.canvas.width, this.game.canvas.height);
    }

    renderGround(ctx, features, parallaxOffset, zoom) {
        const mode = this.getMode();

        features.forEach(feature => {
            const x = (feature.x || 0) + parallaxOffset.x;
            const y = (feature.y || 0) + parallaxOffset.y;

            ctx.save();

            switch (feature.type) {
                case 'river':
                    // Winding river with cold water signature
                    ctx.strokeStyle = mode.coldColor;
                    ctx.lineWidth = feature.width;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.globalAlpha = 0.5;
                    ctx.beginPath();
                    feature.points.forEach((pt, i) => {
                        const px = pt.x + parallaxOffset.x;
                        const py = pt.y + parallaxOffset.y;
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    });
                    ctx.stroke();
                    // River glow
                    ctx.strokeStyle = this.getHeatColor(0.05);
                    ctx.lineWidth = feature.width * 0.6;
                    ctx.globalAlpha = 0.3;
                    ctx.stroke();
                    break;

                case 'lake':
                    // Elliptical lake - cold
                    ctx.fillStyle = mode.coldColor;
                    ctx.globalAlpha = 0.4;
                    ctx.beginPath();
                    ctx.ellipse(x, y, feature.radiusX, feature.radiusY, 0, 0, Math.PI * 2);
                    ctx.fill();
                    // Shore outline
                    ctx.strokeStyle = this.getHeatColor(0.15);
                    ctx.lineWidth = 3;
                    ctx.globalAlpha = 0.5;
                    ctx.stroke();
                    break;

                case 'street':
                case 'highway':
                    // Straight streets/highways
                    const x1 = feature.x1 + parallaxOffset.x;
                    const y1 = feature.y1 + parallaxOffset.y;
                    const x2 = feature.x2 + parallaxOffset.x;
                    const y2 = feature.y2 + parallaxOffset.y;
                    ctx.strokeStyle = feature.type === 'highway' ? this.getHeatColor(0.2) : mode.coldColor;
                    ctx.lineWidth = feature.width;
                    ctx.lineCap = 'round';
                    ctx.globalAlpha = feature.type === 'highway' ? 0.5 : 0.35;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                    // Center line for highways
                    if (feature.type === 'highway') {
                        ctx.strokeStyle = mode.hotColor;
                        ctx.lineWidth = 2;
                        ctx.globalAlpha = 0.3;
                        ctx.setLineDash([20, 15]);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }
                    break;

                case 'road':
                    ctx.strokeStyle = mode.coldColor;
                    ctx.lineWidth = 10;
                    ctx.lineCap = 'round';
                    ctx.globalAlpha = 0.35;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(
                        x + Math.cos(feature.angle) * feature.length,
                        y + Math.sin(feature.angle) * feature.length
                    );
                    ctx.stroke();
                    break;

                case 'bridge':
                    // Bridge over water
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(feature.angle || 0);
                    ctx.fillStyle = this.getHeatColor(0.25);
                    ctx.globalAlpha = 0.6;
                    ctx.fillRect(-feature.length / 2, -feature.width / 2, feature.length, feature.width);
                    // Rails
                    ctx.strokeStyle = mode.hotColor;
                    ctx.lineWidth = 2;
                    ctx.globalAlpha = 0.4;
                    ctx.strokeRect(-feature.length / 2, -feature.width / 2, feature.length, feature.width);
                    ctx.restore();
                    break;

                case 'compound':
                    // Walled compound outline
                    ctx.strokeStyle = this.getHeatColor(0.3);
                    ctx.lineWidth = 4;
                    ctx.globalAlpha = 0.5;
                    ctx.strokeRect(
                        x - feature.width / 2,
                        y - feature.height / 2,
                        feature.width,
                        feature.height
                    );
                    // Inner ground
                    ctx.fillStyle = mode.coldColor;
                    ctx.globalAlpha = 0.15;
                    ctx.fillRect(
                        x - feature.width / 2 + 4,
                        y - feature.height / 2 + 4,
                        feature.width - 8,
                        feature.height - 8
                    );
                    break;

                case 'building':
                    const heatColor = this.getHeatColor(feature.heat);
                    // Building fill
                    ctx.fillStyle = feature.isCity ? this.getHeatColor(feature.heat * 0.8) : mode.coldColor;
                    ctx.globalAlpha = feature.isCity ? 0.4 : 0.25;
                    ctx.fillRect(
                        x - feature.width / 2,
                        y - feature.height / 2,
                        feature.width,
                        feature.height
                    );
                    // Building outline (warmer = more heat)
                    ctx.strokeStyle = heatColor;
                    ctx.lineWidth = feature.isCity ? 2 : 1;
                    ctx.globalAlpha = 0.7;
                    ctx.strokeRect(
                        x - feature.width / 2,
                        y - feature.height / 2,
                        feature.width,
                        feature.height
                    );
                    break;

                case 'trees':
                    // Cluster of trees - cooler signature with texture
                    ctx.fillStyle = this.getHeatColor(feature.heat);
                    ctx.globalAlpha = 0.25;
                    for (let i = 0; i < feature.density * 8; i++) {
                        const tx = x + (Math.random() - 0.5) * feature.radius * 2;
                        const ty = y + (Math.random() - 0.5) * feature.radius * 2;
                        const tr = 5 + Math.random() * 10;
                        ctx.beginPath();
                        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;

                case 'field':
                    // Agricultural field - striped pattern
                    ctx.fillStyle = this.getHeatColor(feature.heat);
                    ctx.globalAlpha = 0.2;
                    ctx.fillRect(x, y, feature.width, feature.height);
                    // Field rows
                    ctx.strokeStyle = this.getHeatColor(feature.heat * 1.2);
                    ctx.lineWidth = 1;
                    ctx.globalAlpha = 0.15;
                    for (let row = 0; row < feature.height; row += 15) {
                        ctx.beginPath();
                        ctx.moveTo(x, y + row);
                        ctx.lineTo(x + feature.width, y + row);
                        ctx.stroke();
                    }
                    break;

                case 'terrain':
                    ctx.fillStyle = this.getHeatColor(feature.heat);
                    ctx.globalAlpha = 0.15;
                    ctx.beginPath();
                    ctx.arc(x, y, feature.radius, 0, Math.PI * 2);
                    ctx.fill();
                    break;
            }

            ctx.restore();
        });
    }

    renderCrosshair(ctx, crosshair, weapon) {
        const mode = this.getMode();
        const x = crosshair.x;
        const y = crosshair.y;

        ctx.save();
        ctx.strokeStyle = mode.hotColor;
        ctx.fillStyle = mode.hotColor;
        ctx.lineWidth = 1;

        // Animate crosshair
        const pulse = Math.sin(this.time / 200) * 0.1 + 1;

        switch (weapon.crosshair) {
            case 'gatling':
                this.renderGatlingCrosshair(ctx, x, y, pulse, mode);
                break;
            case 'bofors':
                this.renderBoforsCrosshair(ctx, x, y, pulse, mode);
                break;
            case 'howitzer':
                this.renderHowitzerCrosshair(ctx, x, y, pulse, mode);
                break;
            default:
                this.renderGatlingCrosshair(ctx, x, y, pulse, mode);
        }

        ctx.restore();
    }

    renderGatlingCrosshair(ctx, x, y, pulse, mode) {
        const size = 30 * pulse;

        // Center dot
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();

        // Inner box
        ctx.strokeRect(x - 15, y - 15, 30, 30);

        // Crosshairs extending from box
        ctx.beginPath();
        // Top
        ctx.moveTo(x, y - 15);
        ctx.lineTo(x, y - size);
        // Bottom
        ctx.moveTo(x, y + 15);
        ctx.lineTo(x, y + size);
        // Left
        ctx.moveTo(x - 15, y);
        ctx.lineTo(x - size, y);
        // Right
        ctx.moveTo(x + 15, y);
        ctx.lineTo(x + size, y);
        ctx.stroke();

        // Range circles
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(x, y, 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 80, 0, Math.PI * 2);
        ctx.stroke();
    }

    renderBoforsCrosshair(ctx, x, y, pulse, mode) {
        const size = 35 * pulse;

        // Center pip
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();

        // Diamond shape
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.7, y);
        ctx.lineTo(x, y + size);
        ctx.lineTo(x - size * 0.7, y);
        ctx.closePath();
        ctx.stroke();

        // Crosshairs through diamond
        ctx.beginPath();
        ctx.moveTo(x, y - size - 10);
        ctx.lineTo(x, y - size);
        ctx.moveTo(x, y + size);
        ctx.lineTo(x, y + size + 10);
        ctx.moveTo(x - size * 0.7 - 10, y);
        ctx.lineTo(x - size * 0.7, y);
        ctx.moveTo(x + size * 0.7, y);
        ctx.lineTo(x + size * 0.7 + 10, y);
        ctx.stroke();

        // Mil dots
        ctx.globalAlpha = 0.5;
        for (let i = 1; i <= 3; i++) {
            ctx.beginPath();
            ctx.arc(x, y + size + 10 + i * 15, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    renderHowitzerCrosshair(ctx, x, y, pulse, mode) {
        const size = 50 * pulse;

        // Large outer box (blast radius preview)
        ctx.lineWidth = 2;
        ctx.strokeRect(x - size, y - size, size * 2, size * 2);

        // Center crosshairs
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - size * 0.3, y);
        ctx.lineTo(x + size * 0.3, y);
        ctx.moveTo(x, y - size * 0.3);
        ctx.lineTo(x, y + size * 0.3);
        ctx.stroke();

        // Center circle
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.stroke();

        // Corner brackets
        const bracketSize = 15;
        ctx.lineWidth = 2;

        // Top-left
        ctx.beginPath();
        ctx.moveTo(x - size, y - size + bracketSize);
        ctx.lineTo(x - size, y - size);
        ctx.lineTo(x - size + bracketSize, y - size);
        ctx.stroke();

        // Top-right
        ctx.beginPath();
        ctx.moveTo(x + size - bracketSize, y - size);
        ctx.lineTo(x + size, y - size);
        ctx.lineTo(x + size, y - size + bracketSize);
        ctx.stroke();

        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(x - size, y + size - bracketSize);
        ctx.lineTo(x - size, y + size);
        ctx.lineTo(x - size + bracketSize, y + size);
        ctx.stroke();

        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(x + size - bracketSize, y + size);
        ctx.lineTo(x + size, y + size);
        ctx.lineTo(x + size, y + size - bracketSize);
        ctx.stroke();

        // Impact prediction (bottom indicator)
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(x - 10, y + size + 20);
        ctx.lineTo(x, y + size + 10);
        ctx.lineTo(x + 10, y + size + 20);
        ctx.stroke();

        // Breathing circle animation
        const breathe = Math.sin(this.time / 1000) * 5;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(x, y, size + breathe, 0, Math.PI * 2);
        ctx.stroke();
    }

    renderEffects(ctx) {
        const mode = this.getMode();
        this.time += 16; // Approximate delta

        // Scanlines
        this.renderScanlines(ctx, mode);

        // Noise
        this.renderNoise(ctx, mode);

        // Vignette
        this.renderVignette(ctx, mode);

        // Random glitch
        this.updateGlitch();
        if (this.glitchActive) {
            this.renderGlitch(ctx, mode);
        }
    }

    renderScanlines(ctx, mode) {
        ctx.save();
        ctx.globalAlpha = mode.scanlineAlpha;
        ctx.fillStyle = '#000000';

        const lineHeight = 2;
        for (let y = 0; y < this.game.canvas.height; y += lineHeight * 2) {
            ctx.fillRect(0, y, this.game.canvas.width, lineHeight);
        }

        ctx.restore();
    }

    renderNoise(ctx, mode) {
        ctx.save();
        ctx.globalAlpha = mode.noiseLevel;

        // Offset noise texture randomly
        const offsetX = Math.random() * 256;
        const offsetY = Math.random() * 256;

        // Tile noise across screen
        for (let x = 0; x < this.game.canvas.width; x += 256) {
            for (let y = 0; y < this.game.canvas.height; y += 256) {
                ctx.drawImage(this.noiseCanvas, x - offsetX, y - offsetY);
            }
        }

        ctx.restore();
    }

    renderVignette(ctx, mode) {
        const w = this.game.canvas.width;
        const h = this.game.canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.sqrt(cx * cx + cy * cy);

        const gradient = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(1, `rgba(0, 0, 0, ${mode.vignetteStrength})`);

        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
    }

    updateGlitch() {
        this.glitchTimer -= 16;
        if (this.glitchTimer <= 0) {
            // Random chance to start glitch
            if (Math.random() < 0.005) {
                this.glitchActive = true;
                this.glitchTimer = 50 + Math.random() * 150;
            } else {
                this.glitchActive = false;
                this.glitchTimer = 500 + Math.random() * 2000;
            }
        }
    }

    renderGlitch(ctx, mode) {
        ctx.save();

        // Horizontal displacement bars
        const numBars = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < numBars; i++) {
            const y = Math.random() * this.game.canvas.height;
            const h = 2 + Math.random() * 10;
            const offset = (Math.random() - 0.5) * 20;

            // Get slice and redraw with offset
            const imageData = ctx.getImageData(0, y, this.game.canvas.width, h);
            ctx.putImageData(imageData, offset, y);
        }

        // Color aberration on edges
        ctx.globalAlpha = 0.1;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 3, this.game.canvas.height);
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(this.game.canvas.width - 3, 0, 3, this.game.canvas.height);

        ctx.restore();
    }
}
