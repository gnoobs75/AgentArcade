// Spaceship Cockpit Dashboard
// A sci-fi cockpit view showing Claude Code metrics as ship systems

import { BaseGame } from '../shared/BaseGame.js';

class CockpitSoundManager {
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
            return ['alert', 'warp', 'error'].includes(soundType);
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
            case 'beep':
                osc.frequency.setValueAtTime(800, now);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;

            case 'alert':
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.setValueAtTime(880, now + 0.1);
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;

            case 'warp':
                osc.frequency.setValueAtTime(100, now);
                osc.frequency.exponentialRampToValueAtTime(2000, now + 0.5);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                osc.start(now);
                osc.stop(now + 0.5);
                break;

            case 'error':
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.setValueAtTime(200, now + 0.15);
                osc.frequency.setValueAtTime(150, now + 0.3);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                osc.start(now);
                osc.stop(now + 0.4);
                break;

            case 'shields':
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.exponentialRampToValueAtTime(600, now + 0.2);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.2);
                break;
        }
    }
}

export class CockpitDashboard extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#0a0a15'
        });

        this.sounds = new CockpitSoundManager();

        // Ship systems
        this.systems = {
            engine: { level: 75, target: 75, name: 'ENGINE', color: '#00ff88' },
            shields: { level: 100, target: 100, name: 'SHIELDS', color: '#00ccff' },
            weapons: { level: 50, target: 50, name: 'WEAPONS', color: '#ff6644' },
            sensors: { level: 80, target: 80, name: 'SENSORS', color: '#ffcc00' },
            lifesupport: { level: 95, target: 95, name: 'LIFE SYS', color: '#ff66ff' }
        };

        // Starfield
        this.stars = [];
        this.warpSpeed = 1;
        this.generateStars();

        // HUD elements
        this.scanLines = [];
        this.alerts = [];
        this.recentTools = [];

        // Metrics
        this.totalOperations = 0;
        this.sessionsActive = 0;
        this.tokenRate = 0;

        // Animation
        this.hudFlicker = 0;
        this.scanAngle = 0;

        // Error tracking
        this.lastErrorCount = 0;
        this.errorAlerts = [];
    }

    generateStars() {
        for (let i = 0; i < 200; i++) {
            this.stars.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                z: Math.random() * 1000,
                size: Math.random() * 2 + 0.5
            });
        }
    }

    queueTask(task) {
        super.queueTask(task);
        this.totalOperations++;

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
        }
        this.lastErrorCount = currentErrors;

        // Add to recent tools
        this.recentTools.unshift({
            tool: task.tool,
            time: Date.now(),
            color: this.toolColors[task.tool] || '#888'
        });
        if (this.recentTools.length > 10) {
            this.recentTools.pop();
        }

        // Update systems based on tool
        switch (task.tool) {
            case 'Read':
            case 'Grep':
            case 'Glob':
                this.systems.sensors.target = Math.min(100, this.systems.sensors.target + 5);
                break;
            case 'Write':
            case 'Edit':
                this.systems.engine.target = Math.min(100, this.systems.engine.target + 3);
                break;
            case 'Bash':
                this.systems.weapons.target = Math.min(100, this.systems.weapons.target + 8);
                break;
            case 'Task':
                this.warpSpeed = Math.min(10, this.warpSpeed + 0.5);
                this.sounds.play('warp');
                break;
        }

        this.sounds.play('beep');
    }

    onNewError(count) {
        // Reduce shields on error
        this.systems.shields.target = Math.max(20, this.systems.shields.target - 10 * count);
        this.sounds.play('error');
        this.triggerScreenFlash('#ff0000', 0.3);

        // Add error alert
        this.errorAlerts.push({
            time: Date.now(),
            message: `SYSTEM ALERT: ${count} error${count > 1 ? 's' : ''} detected!`
        });

        // Play shield sound
        this.sounds.play('shields');
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Update starfield (warp effect)
        this.stars.forEach(star => {
            star.z -= this.warpSpeed * 2;
            if (star.z <= 0) {
                star.z = 1000;
                star.x = Math.random() * this.canvas.width;
                star.y = Math.random() * this.canvas.height;
            }
        });

        // Decay warp speed
        this.warpSpeed = Math.max(1, this.warpSpeed * 0.995);

        // Animate systems toward target
        Object.values(this.systems).forEach(sys => {
            sys.level += (sys.target - sys.level) * 0.05;
            sys.target = Math.max(30, sys.target - 0.02); // Slow decay
        });

        // HUD effects
        this.hudFlicker = Math.random() < 0.02 ? 0.7 : 1;
        this.scanAngle += deltaTime * 0.002;

        // Clean old alerts
        this.alerts = this.alerts.filter(a => Date.now() - a.time < 5000);

        super.update(deltaTime);
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Background
        ctx.fillStyle = this.options.backgroundColor;
        ctx.fillRect(0, 0, w, h);

        // Starfield with warp trails
        this.renderStarfield();

        // Cockpit frame
        this.renderCockpitFrame();

        // Main viewport
        this.renderViewport();

        // Left panel - Systems
        this.renderSystemsPanel();

        // Right panel - Operations log
        this.renderOperationsPanel();

        // Bottom panel - Metrics
        this.renderMetricsPanel();

        // Center HUD
        this.renderCenterHUD();

        // Scanlines overlay
        this.renderScanlines();

        super.render();
    }

    renderStarfield() {
        const ctx = this.ctx;
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;

        this.stars.forEach(star => {
            const scale = 1000 / star.z;
            const x = cx + (star.x - cx) * scale;
            const y = cy + (star.y - cy) * scale;

            if (x < 0 || x > this.canvas.width || y < 0 || y > this.canvas.height) return;

            const brightness = Math.min(1, (1000 - star.z) / 500);
            const trailLength = this.warpSpeed * 2;

            // Star trail
            if (this.warpSpeed > 2) {
                ctx.strokeStyle = `rgba(255, 255, 255, ${brightness * 0.5})`;
                ctx.lineWidth = star.size * scale * 0.5;
                ctx.beginPath();
                const prevScale = 1000 / (star.z + trailLength * 10);
                const px = cx + (star.x - cx) * prevScale;
                const py = cy + (star.y - cy) * prevScale;
                ctx.moveTo(px, py);
                ctx.lineTo(x, y);
                ctx.stroke();
            }

            // Star point
            ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
            ctx.beginPath();
            ctx.arc(x, y, star.size * scale, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderCockpitFrame() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Outer frame
        ctx.strokeStyle = '#334455';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, w - 20, h - 20);

        // Corner decorations
        const corners = [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]];
        ctx.fillStyle = '#00ccff';
        corners.forEach(([x, y]) => {
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Title bar
        ctx.fillStyle = 'rgba(0, 50, 80, 0.8)';
        ctx.fillRect(w / 2 - 150, 15, 300, 30);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(w / 2 - 150, 15, 300, 30);

        ctx.fillStyle = '#00ccff';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('USS CLAUDE', w / 2, 38);
    }

    renderViewport() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Viewport border
        ctx.strokeStyle = '#00ccff44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, 200, 150, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshairs
        ctx.strokeStyle = '#00ccff33';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(w / 2 - 220, h / 2);
        ctx.lineTo(w / 2 + 220, h / 2);
        ctx.moveTo(w / 2, h / 2 - 170);
        ctx.lineTo(w / 2, h / 2 + 170);
        ctx.stroke();
        ctx.setLineDash([]);

        // Targeting reticle
        ctx.strokeStyle = '#00ff8866';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 30, 0, Math.PI * 2);
        ctx.stroke();
    }

    renderSystemsPanel() {
        const ctx = this.ctx;
        const panelX = 20;
        const panelY = 80;
        const panelW = 180;
        const panelH = 280;

        // Panel background
        ctx.fillStyle = 'rgba(0, 20, 40, 0.9)';
        ctx.fillRect(panelX, panelY, panelW, panelH);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(panelX, panelY, panelW, panelH);

        // Title
        ctx.fillStyle = '#00ccff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SHIP SYSTEMS', panelX + panelW / 2, panelY + 20);

        // System bars
        let y = panelY + 45;
        Object.values(this.systems).forEach(sys => {
            // Label
            ctx.fillStyle = sys.color;
            ctx.font = '8px "Press Start 2P", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(sys.name, panelX + 10, y);

            // Bar background
            ctx.fillStyle = '#112233';
            ctx.fillRect(panelX + 10, y + 5, panelW - 30, 12);

            // Bar fill
            const barWidth = (panelW - 30) * (sys.level / 100);
            ctx.fillStyle = sys.color;
            ctx.fillRect(panelX + 10, y + 5, barWidth, 12);

            // Percentage
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'right';
            ctx.fillText(`${Math.round(sys.level)}%`, panelX + panelW - 15, y);

            y += 45;
        });
    }

    renderOperationsPanel() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const panelX = w - 200;
        const panelY = 80;
        const panelW = 180;
        const panelH = 280;

        // Panel background
        ctx.fillStyle = 'rgba(0, 20, 40, 0.9)';
        ctx.fillRect(panelX, panelY, panelW, panelH);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(panelX, panelY, panelW, panelH);

        // Title
        ctx.fillStyle = '#00ccff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('OPERATIONS', panelX + panelW / 2, panelY + 20);

        // Recent tools
        ctx.font = '8px JetBrains Mono';
        ctx.textAlign = 'left';

        let y = panelY + 45;
        this.recentTools.slice(0, 8).forEach((item, i) => {
            const age = (Date.now() - item.time) / 1000;
            const alpha = Math.max(0.3, 1 - age / 10);

            ctx.fillStyle = item.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
            ctx.fillText(`> ${item.tool}`, panelX + 10, y);

            ctx.fillStyle = `rgba(136, 136, 136, ${alpha})`;
            ctx.textAlign = 'right';
            ctx.fillText(`${age.toFixed(1)}s`, panelX + panelW - 10, y);
            ctx.textAlign = 'left';

            y += 28;
        });

        // Total count
        ctx.fillStyle = '#ffcc00';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`TOTAL: ${this.totalOperations}`, panelX + panelW / 2, panelY + panelH - 15);
    }

    renderMetricsPanel() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const panelY = h - 100;
        const panelH = 80;

        // Panel background
        ctx.fillStyle = 'rgba(0, 20, 40, 0.9)';
        ctx.fillRect(20, panelY, w - 40, panelH);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, panelY, w - 40, panelH);

        // Metrics
        const metrics = [
            { label: 'SESSIONS', value: this.sessions.size, color: '#00ff88' },
            { label: 'TOKENS', value: this.formatNumber(this.metrics.totalTokens), color: '#ffcc00' },
            { label: 'WARP', value: `${this.warpSpeed.toFixed(1)}x`, color: '#ff66ff' },
            { label: 'TOOLS', value: this.totalOperations, color: '#00ccff' }
        ];

        const segmentW = (w - 80) / metrics.length;
        metrics.forEach((m, i) => {
            const x = 40 + i * segmentW + segmentW / 2;

            ctx.fillStyle = '#888';
            ctx.font = '8px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(m.label, x, panelY + 25);

            ctx.fillStyle = m.color;
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.fillText(m.value.toString(), x, panelY + 55);
        });
    }

    renderCenterHUD() {
        const ctx = this.ctx;
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;

        // Rotating scanner
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.scanAngle);

        ctx.strokeStyle = '#00ff8833';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -100);
        ctx.stroke();

        // Scanner arc
        ctx.fillStyle = 'rgba(0, 255, 136, 0.1)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 100, -Math.PI / 2, -Math.PI / 2 + 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Speed indicator
        ctx.fillStyle = '#00ccff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`SPEED: ${this.warpSpeed.toFixed(1)}`, cx, cy + 100);

        // Status
        const status = this.warpSpeed > 5 ? 'WARP ENGAGED' : this.warpSpeed > 2 ? 'IMPULSE' : 'STANDBY';
        ctx.fillStyle = this.warpSpeed > 5 ? '#ff66ff' : this.warpSpeed > 2 ? '#ffcc00' : '#00ff88';
        ctx.fillText(status, cx, cy + 120);
    }

    renderScanlines() {
        const ctx = this.ctx;

        // CRT scanline effect
        ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
        for (let y = 0; y < this.canvas.height; y += 3) {
            ctx.fillRect(0, y, this.canvas.width, 1);
        }

        // Flicker
        if (this.hudFlicker < 1) {
            ctx.fillStyle = `rgba(0, 0, 0, ${1 - this.hudFlicker})`;
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Vignette
        const gradient = ctx.createRadialGradient(
            this.canvas.width / 2, this.canvas.height / 2, 100,
            this.canvas.width / 2, this.canvas.height / 2, 500
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
}
