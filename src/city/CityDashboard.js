// Pixel City Skyline Dashboard
// A dynamic cityscape that lights up with Claude Code activity

import { BaseGame } from '../shared/BaseGame.js';

class CitySoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.masterVolume = 0.2;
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
            return ['siren', 'error', 'thunder'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);

        switch (type) {
            case 'lightOn':
                osc.frequency.setValueAtTime(600 + Math.random() * 200, now);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;

            case 'traffic':
                osc.frequency.setValueAtTime(100 + Math.random() * 50, now);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.1, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;

            case 'siren':
                osc.frequency.setValueAtTime(400, now);
                osc.frequency.exponentialRampToValueAtTime(800, now + 0.3);
                osc.frequency.exponentialRampToValueAtTime(400, now + 0.6);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                osc.start(now);
                osc.stop(now + 0.6);
                break;

            case 'error':
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.setValueAtTime(150, now + 0.1);
                osc.frequency.setValueAtTime(200, now + 0.2);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;

            case 'thunder':
                // Thunder rumble for dramatic events
                const noise = this.audioContext.createBufferSource();
                const buffer = this.audioContext.createBuffer(1, this.audioContext.sampleRate * 0.5, this.audioContext.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < data.length; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.3));
                }
                noise.buffer = buffer;
                const noiseGain = this.audioContext.createGain();
                const filter = this.audioContext.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(300, now);
                noise.connect(filter);
                filter.connect(noiseGain);
                noiseGain.connect(this.audioContext.destination);
                noiseGain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                noise.start(now);
                break;
        }
    }
}

export class CityDashboard extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#0a0a20'
        });

        this.sounds = new CitySoundManager();

        // Buildings
        this.buildings = [];
        this.generateBuildings();

        // Stars
        this.stars = [];
        this.generateStars();

        // Cars
        this.cars = [];

        // Time of day (0-24)
        this.timeOfDay = 20; // Start at night
        this.timeSpeed = 0.001;

        // Activity metrics
        this.totalActivity = 0;
        this.activityHistory = new Array(60).fill(0);
        this.lastActivityTime = Date.now();

        // Weather
        this.raindrops = [];
        this.isRaining = false;

        // Animated elements
        this.neonSigns = [];
        this.generateNeonSigns();

        // Tool-building mapping
        this.toolBuildings = new Map();

        // Error tracking
        this.lastErrorCount = 0;
        this.powerOutages = 0;
    }

    generateBuildings() {
        const baseY = this.canvas.height - 60;
        let x = 30;

        const buildingTypes = [
            { minW: 40, maxW: 60, minH: 80, maxH: 150, style: 'office' },
            { minW: 50, maxW: 80, minH: 100, maxH: 200, style: 'skyscraper' },
            { minW: 30, maxW: 50, minH: 60, maxH: 100, style: 'apartment' },
            { minW: 60, maxW: 100, minH: 150, maxH: 250, style: 'tower' }
        ];

        while (x < this.canvas.width - 50) {
            const type = buildingTypes[Math.floor(Math.random() * buildingTypes.length)];
            const width = Math.random() * (type.maxW - type.minW) + type.minW;
            const height = Math.random() * (type.maxH - type.minH) + type.minH;

            const building = {
                x,
                y: baseY - height,
                width,
                height,
                style: type.style,
                windows: [],
                color: this.randomBuildingColor(),
                activity: 0,
                targetActivity: 0
            };

            // Generate windows
            const windowRows = Math.floor(height / 20);
            const windowCols = Math.floor(width / 15);

            for (let row = 0; row < windowRows; row++) {
                for (let col = 0; col < windowCols; col++) {
                    building.windows.push({
                        x: col * 15 + 5,
                        y: row * 20 + 10,
                        lit: Math.random() < 0.3,
                        targetLit: Math.random() < 0.3,
                        flicker: Math.random() < 0.1
                    });
                }
            }

            this.buildings.push(building);
            x += width + Math.random() * 20 + 5;
        }
    }

    randomBuildingColor() {
        const colors = ['#2a2a4a', '#3a3a5a', '#252535', '#1a1a3a', '#2f2f4f'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    generateStars() {
        for (let i = 0; i < 100; i++) {
            this.stars.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * (this.canvas.height * 0.4),
                size: Math.random() * 2 + 0.5,
                twinkle: Math.random()
            });
        }
    }

    generateNeonSigns() {
        const signs = ['HOTEL', 'BAR', 'CAFE', '24H', 'CODE', 'AI', 'OPEN'];
        for (let i = 0; i < 5; i++) {
            const building = this.buildings[Math.floor(Math.random() * this.buildings.length)];
            this.neonSigns.push({
                x: building.x + building.width / 2,
                y: building.y + 30,
                text: signs[Math.floor(Math.random() * signs.length)],
                color: ['#ff0066', '#00ff88', '#ffcc00', '#00ccff'][Math.floor(Math.random() * 4)],
                on: true,
                flickerTimer: 0
            });
        }
    }

    queueTask(task) {
        super.queueTask(task);
        this.totalActivity++;
        this.lastActivityTime = Date.now();

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
        }
        this.lastErrorCount = currentErrors;

        // Light up windows based on tool
        const numWindows = task.tool === 'Task' ? 10 : task.tool === 'Bash' ? 5 : 3;
        this.lightUpRandomWindows(numWindows);

        // Assign activity to building
        const building = this.buildings[Math.floor(Math.random() * this.buildings.length)];
        building.targetActivity = Math.min(100, building.targetActivity + 20);

        this.sounds.play('lightOn');
    }

    onNewError(count) {
        this.powerOutages += count;
        this.sounds.play('error');
        this.sounds.play('siren');
        this.triggerScreenFlash('#ff0000', 0.3);

        // Turn off random windows (power outage effect)
        for (let i = 0; i < count * 5; i++) {
            const building = this.buildings[Math.floor(Math.random() * this.buildings.length)];
            if (building.windows.length > 0) {
                const window = building.windows[Math.floor(Math.random() * building.windows.length)];
                window.targetLit = false;
            }
        }
    }

    lightUpRandomWindows(count) {
        for (let i = 0; i < count; i++) {
            const building = this.buildings[Math.floor(Math.random() * this.buildings.length)];
            if (building.windows.length > 0) {
                const window = building.windows[Math.floor(Math.random() * building.windows.length)];
                window.targetLit = true;
                window.flicker = Math.random() < 0.2;
            }
        }
    }

    spawnCar() {
        const direction = Math.random() < 0.5 ? 1 : -1;
        this.cars.push({
            x: direction === 1 ? -50 : this.canvas.width + 50,
            y: this.canvas.height - 30,
            speed: (1 + Math.random()) * direction,
            color: ['#ff4444', '#ffcc00', '#ffffff', '#00ccff'][Math.floor(Math.random() * 4)],
            type: Math.random() < 0.9 ? 'car' : 'taxi'
        });
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Update time
        this.timeOfDay = (this.timeOfDay + this.timeSpeed * deltaTime) % 24;

        // Update stars twinkle
        this.stars.forEach(star => {
            star.twinkle = Math.sin(Date.now() * 0.003 + star.x) * 0.5 + 0.5;
        });

        // Update building activity
        this.buildings.forEach(building => {
            building.activity += (building.targetActivity - building.activity) * 0.02;
            building.targetActivity = Math.max(0, building.targetActivity - 0.05);

            // Update windows
            building.windows.forEach(window => {
                if (window.flicker && Math.random() < 0.02) {
                    window.lit = !window.lit;
                } else {
                    window.lit = window.targetLit;
                }

                // Random window turn off
                if (window.targetLit && Math.random() < 0.0005) {
                    window.targetLit = false;
                }
            });
        });

        // Update cars
        this.cars = this.cars.filter(car => {
            car.x += car.speed;
            return car.x > -100 && car.x < this.canvas.width + 100;
        });

        // Spawn new cars
        if (Math.random() < 0.01) {
            this.spawnCar();
        }

        // Update neon signs
        this.neonSigns.forEach(sign => {
            sign.flickerTimer += deltaTime;
            if (Math.random() < 0.005) {
                sign.on = !sign.on;
            }
        });

        // Update activity history
        const now = Date.now();
        if (now - this.lastActivityTime > 1000) {
            this.activityHistory.push(0);
            this.activityHistory.shift();
        }

        // Random rain
        if (Math.random() < 0.0001) {
            this.isRaining = !this.isRaining;
        }

        if (this.isRaining) {
            for (let i = 0; i < 5; i++) {
                this.raindrops.push({
                    x: Math.random() * this.canvas.width,
                    y: 0,
                    speed: 5 + Math.random() * 5,
                    length: 10 + Math.random() * 10
                });
            }
        }

        this.raindrops = this.raindrops.filter(drop => {
            drop.y += drop.speed;
            return drop.y < this.canvas.height;
        });

        super.update(deltaTime);
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Sky gradient based on time
        this.renderSky();

        // Stars (only at night)
        if (this.timeOfDay > 18 || this.timeOfDay < 6) {
            this.renderStars();
        }

        // Moon or sun
        this.renderCelestialBody();

        // Buildings
        this.renderBuildings();

        // Neon signs
        this.renderNeonSigns();

        // Street
        this.renderStreet();

        // Cars
        this.renderCars();

        // Rain
        if (this.raindrops.length > 0) {
            this.renderRain();
        }

        // Activity graph overlay
        this.renderActivityGraph();

        // Stats
        this.renderStats();

        super.render();
    }

    renderSky() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        const nightColor = { r: 10, g: 10, b: 40 };
        const dayColor = { r: 135, g: 206, b: 235 };
        const sunsetColor = { r: 255, g: 100, b: 50 };

        let skyColor;
        if (this.timeOfDay >= 6 && this.timeOfDay < 8) {
            // Sunrise
            const t = (this.timeOfDay - 6) / 2;
            skyColor = this.lerpColor(nightColor, sunsetColor, t);
        } else if (this.timeOfDay >= 8 && this.timeOfDay < 18) {
            // Day
            skyColor = dayColor;
        } else if (this.timeOfDay >= 18 && this.timeOfDay < 20) {
            // Sunset
            const t = (this.timeOfDay - 18) / 2;
            skyColor = this.lerpColor(dayColor, sunsetColor, 1 - t);
        } else {
            // Night
            skyColor = nightColor;
        }

        const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.7);
        gradient.addColorStop(0, `rgb(${skyColor.r}, ${skyColor.g}, ${skyColor.b})`);
        gradient.addColorStop(1, `rgb(${Math.max(0, skyColor.r - 30)}, ${Math.max(0, skyColor.g - 30)}, ${Math.max(0, skyColor.b - 20)})`);

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    }

    lerpColor(c1, c2, t) {
        return {
            r: Math.round(c1.r + (c2.r - c1.r) * t),
            g: Math.round(c1.g + (c2.g - c1.g) * t),
            b: Math.round(c1.b + (c2.b - c1.b) * t)
        };
    }

    renderStars() {
        const ctx = this.ctx;
        this.stars.forEach(star => {
            const alpha = star.twinkle * 0.8 + 0.2;
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderCelestialBody() {
        const ctx = this.ctx;
        const w = this.canvas.width;

        // Position based on time
        const angle = ((this.timeOfDay - 6) / 12) * Math.PI;
        const x = w / 2 + Math.cos(angle) * (w / 3);
        const y = 150 - Math.sin(angle) * 100;

        if (this.timeOfDay >= 6 && this.timeOfDay < 20) {
            // Sun
            ctx.fillStyle = '#ffdd00';
            ctx.shadowColor = '#ffaa00';
            ctx.shadowBlur = 30;
            ctx.beginPath();
            ctx.arc(x, y, 30, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            // Moon
            ctx.fillStyle = '#eeeecc';
            ctx.shadowColor = '#aaaaaa';
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(x, y, 25, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    renderBuildings() {
        const ctx = this.ctx;

        this.buildings.forEach(building => {
            // Building body
            ctx.fillStyle = building.color;
            ctx.fillRect(building.x, building.y, building.width, building.height);

            // Building edge highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.fillRect(building.x, building.y, 3, building.height);

            // Windows
            building.windows.forEach(window => {
                if (window.lit) {
                    const colors = ['#ffcc66', '#ffffaa', '#ffaa44', '#66ccff'];
                    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
                    ctx.shadowColor = ctx.fillStyle;
                    ctx.shadowBlur = 5;
                } else {
                    ctx.fillStyle = 'rgba(30, 30, 50, 0.8)';
                    ctx.shadowBlur = 0;
                }
                ctx.fillRect(building.x + window.x, building.y + window.y, 10, 12);
            });
            ctx.shadowBlur = 0;

            // Activity glow
            if (building.activity > 10) {
                ctx.fillStyle = `rgba(255, 200, 100, ${building.activity / 500})`;
                ctx.fillRect(building.x - 5, building.y - 5, building.width + 10, building.height + 10);
            }

            // Roof details
            if (building.style === 'tower' || building.style === 'skyscraper') {
                ctx.fillStyle = '#ff0000';
                ctx.beginPath();
                ctx.arc(building.x + building.width / 2, building.y - 5, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }

    renderNeonSigns() {
        const ctx = this.ctx;

        this.neonSigns.forEach(sign => {
            if (!sign.on) return;

            ctx.fillStyle = sign.color;
            ctx.shadowColor = sign.color;
            ctx.shadowBlur = 15;
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(sign.text, sign.x, sign.y);
            ctx.shadowBlur = 0;
        });
    }

    renderStreet() {
        const ctx = this.ctx;
        const h = this.canvas.height;
        const w = this.canvas.width;

        // Sidewalk
        ctx.fillStyle = '#333340';
        ctx.fillRect(0, h - 60, w, 60);

        // Road
        ctx.fillStyle = '#222230';
        ctx.fillRect(0, h - 40, w, 40);

        // Road markings
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 2;
        ctx.setLineDash([30, 20]);
        ctx.beginPath();
        ctx.moveTo(0, h - 20);
        ctx.lineTo(w, h - 20);
        ctx.stroke();
        ctx.setLineDash([]);

        // Street lights
        for (let x = 100; x < w; x += 200) {
            ctx.fillStyle = '#444';
            ctx.fillRect(x, h - 100, 5, 50);
            ctx.fillStyle = '#ffcc66';
            ctx.shadowColor = '#ffaa00';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(x + 2, h - 105, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    renderCars() {
        const ctx = this.ctx;

        this.cars.forEach(car => {
            // Car body
            ctx.fillStyle = car.color;
            ctx.fillRect(car.x, car.y, 30, 12);

            // Windows
            ctx.fillStyle = '#aaddff';
            ctx.fillRect(car.x + 5, car.y + 2, 8, 6);
            ctx.fillRect(car.x + 17, car.y + 2, 8, 6);

            // Headlights
            if (car.speed > 0) {
                ctx.fillStyle = '#ffffaa';
                ctx.fillRect(car.x + 28, car.y + 3, 4, 3);
                ctx.fillRect(car.x + 28, car.y + 8, 4, 3);
            } else {
                ctx.fillStyle = '#ff4444';
                ctx.fillRect(car.x - 2, car.y + 3, 4, 3);
                ctx.fillRect(car.x - 2, car.y + 8, 4, 3);
            }

            // Wheels
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(car.x + 8, car.y + 12, 4, 0, Math.PI * 2);
            ctx.arc(car.x + 22, car.y + 12, 4, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderRain() {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(150, 150, 200, 0.5)';
        ctx.lineWidth = 1;

        this.raindrops.forEach(drop => {
            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x - 2, drop.y + drop.length);
            ctx.stroke();
        });
    }

    renderActivityGraph() {
        const ctx = this.ctx;
        const graphX = 20;
        const graphY = 20;
        const graphW = 200;
        const graphH = 60;

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(graphX, graphY, graphW, graphH);
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 1;
        ctx.strokeRect(graphX, graphY, graphW, graphH);

        // Title
        ctx.fillStyle = '#00ff88';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.fillText('ACTIVITY', graphX + 5, graphY + 12);

        // Graph line (placeholder - would connect to real activity data)
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(graphX + 5, graphY + graphH - 10);
        for (let i = 0; i < 30; i++) {
            const x = graphX + 5 + (i / 30) * (graphW - 10);
            const y = graphY + graphH - 10 - Math.sin(Date.now() * 0.001 + i * 0.3) * 15 - Math.random() * 5;
            ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    renderStats() {
        const ctx = this.ctx;
        const w = this.canvas.width;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(w - 170, 20, 150, 80);
        ctx.strokeStyle = '#ffcc00';
        ctx.strokeRect(w - 170, 20, 150, 80);

        ctx.fillStyle = '#ffcc00';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('CITY STATUS', w - 160, 40);

        ctx.font = '8px JetBrains Mono';
        ctx.fillStyle = '#fff';
        ctx.fillText(`Activity: ${this.totalActivity}`, w - 160, 58);
        ctx.fillText(`Time: ${Math.floor(this.timeOfDay)}:00`, w - 160, 72);
        ctx.fillText(`Sessions: ${this.sessions.size}`, w - 160, 86);
    }
}
