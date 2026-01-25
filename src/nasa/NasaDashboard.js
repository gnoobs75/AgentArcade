// NASA Mission Control Dashboard
// A mission control center showing Claude Code metrics as telemetry data

import { BaseGame } from '../shared/BaseGame.js';

class NasaSoundManager {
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
            return ['alert', 'error', 'missionComplete'].includes(soundType);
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
            case 'blip':
                osc.frequency.setValueAtTime(1000, now);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;

            case 'telemetry':
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.setValueAtTime(800, now + 0.05);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;

            case 'alert':
                for (let i = 0; i < 2; i++) {
                    const o = this.audioContext.createOscillator();
                    const g = this.audioContext.createGain();
                    o.connect(g);
                    g.connect(this.audioContext.destination);
                    o.frequency.setValueAtTime(880, now + i * 0.15);
                    o.type = 'square';
                    g.gain.setValueAtTime(this.masterVolume * 0.2, now + i * 0.15);
                    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.1);
                    o.start(now + i * 0.15);
                    o.stop(now + i * 0.15 + 0.1);
                }
                break;

            case 'error':
                // Klaxon alarm for errors
                for (let i = 0; i < 3; i++) {
                    const o = this.audioContext.createOscillator();
                    const g = this.audioContext.createGain();
                    o.connect(g);
                    g.connect(this.audioContext.destination);
                    o.frequency.setValueAtTime(300, now + i * 0.2);
                    o.frequency.setValueAtTime(200, now + i * 0.2 + 0.1);
                    o.type = 'sawtooth';
                    g.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.2);
                    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.2 + 0.15);
                    o.start(now + i * 0.2);
                    o.stop(now + i * 0.2 + 0.15);
                }
                break;

            case 'missionComplete':
                [523, 659, 784, 1047].forEach((freq, i) => {
                    const o = this.audioContext.createOscillator();
                    const g = this.audioContext.createGain();
                    o.connect(g);
                    g.connect(this.audioContext.destination);
                    o.frequency.setValueAtTime(freq, now + i * 0.15);
                    o.type = 'sine';
                    g.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.15);
                    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.2);
                    o.start(now + i * 0.15);
                    o.stop(now + i * 0.15 + 0.2);
                });
                break;
        }
    }
}

export class NasaDashboard extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#0a1520'
        });

        this.sounds = new NasaSoundManager();

        // Telemetry data
        this.telemetry = {
            altitude: 408000, // ISS altitude in meters
            velocity: 7660,   // m/s
            orbit: 92.65,     // minutes
            temperature: 21,
            oxygen: 99.5,
            power: 87
        };

        // Mission stats
        this.missionTime = 0;
        this.commands = 0;
        this.dataPackets = 0;

        // Graph data
        this.cpuHistory = new Array(60).fill(50);
        this.memHistory = new Array(60).fill(40);
        this.netHistory = new Array(60).fill(30);

        // Radar blips
        this.radarBlips = [];

        // Orbital position
        this.orbitalAngle = 0;

        // Recent transmissions
        this.transmissions = [];

        // Alert state
        this.alerts = [];

        // Error tracking
        this.lastErrorCount = 0;
        this.systemFailures = 0;
    }

    queueTask(task) {
        super.queueTask(task);

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
        }
        this.lastErrorCount = currentErrors;

        this.commands++;
        this.dataPackets += Math.floor(Math.random() * 100) + 10;
        this.sounds.play('telemetry');

        // Add transmission
        this.transmissions.unshift({
            time: Date.now(),
            message: `[${task.tool}] ${this.generateTransmission(task.tool)}`,
            color: this.toolColors[task.tool] || '#00ff88'
        });
        if (this.transmissions.length > 8) {
            this.transmissions.pop();
        }

        // Update telemetry
        this.telemetry.power = Math.min(100, this.telemetry.power + 2);

        // Add radar blip
        this.radarBlips.push({
            angle: Math.random() * Math.PI * 2,
            distance: 30 + Math.random() * 70,
            life: 1
        });
    }

    onNewError(count) {
        this.systemFailures += count;
        this.sounds.play('error');
        this.sounds.play('alert');
        this.triggerScreenFlash('#ff0000', 0.3);

        // Reduce power and oxygen on error
        this.telemetry.power = Math.max(30, this.telemetry.power - 5 * count);
        this.telemetry.oxygen = Math.max(90, this.telemetry.oxygen - 0.5 * count);

        // Add alert transmission
        this.transmissions.unshift({
            time: Date.now(),
            message: `[ALERT] SYSTEM FAILURE DETECTED!`,
            color: '#ff0000'
        });
        if (this.transmissions.length > 8) {
            this.transmissions.pop();
        }
    }

    generateTransmission(tool) {
        const messages = {
            'Read': ['Downloading telemetry...', 'Scanning data banks...', 'Reading sensor array...'],
            'Write': ['Uploading payload...', 'Writing to memory banks...', 'Transmitting data packet...'],
            'Edit': ['Modifying trajectory...', 'Adjusting parameters...', 'Calibrating systems...'],
            'Bash': ['Executing sequence...', 'Running diagnostics...', 'System command sent...'],
            'Grep': ['Searching archives...', 'Pattern matching...', 'Filtering telemetry...'],
            'Task': ['Mission task queued...', 'Orbital maneuver...', 'EVA scheduled...'],
            'Glob': ['Scanning frequencies...', 'Mapping data nodes...', 'Directory sweep...']
        };
        const options = messages[tool] || messages['Read'];
        return options[Math.floor(Math.random() * options.length)];
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Update mission time
        this.missionTime += deltaTime;

        // Update orbital position
        this.orbitalAngle = (this.orbitalAngle + deltaTime * 0.0001) % (Math.PI * 2);

        // Simulate telemetry changes
        this.telemetry.altitude += (Math.random() - 0.5) * 10;
        this.telemetry.velocity += (Math.random() - 0.5) * 2;
        this.telemetry.temperature = 21 + Math.sin(Date.now() * 0.0001) * 2;
        this.telemetry.oxygen = Math.max(95, Math.min(100, this.telemetry.oxygen + (Math.random() - 0.5) * 0.1));
        this.telemetry.power = Math.max(50, this.telemetry.power - 0.01);

        // Update graph histories
        if (Math.random() < 0.1) {
            this.cpuHistory.push(40 + Math.random() * 40);
            this.cpuHistory.shift();
            this.memHistory.push(30 + Math.random() * 30);
            this.memHistory.shift();
            this.netHistory.push(20 + Math.random() * 60);
            this.netHistory.shift();
        }

        // Update radar blips
        this.radarBlips = this.radarBlips.filter(blip => {
            blip.life -= deltaTime * 0.001;
            return blip.life > 0;
        });

        // Random blip
        if (Math.random() < 0.005) {
            this.radarBlips.push({
                angle: Math.random() * Math.PI * 2,
                distance: 30 + Math.random() * 70,
                life: 1
            });
            this.sounds.play('blip');
        }

        super.update(deltaTime);
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Background
        ctx.fillStyle = this.options.backgroundColor;
        ctx.fillRect(0, 0, w, h);

        // Grid overlay
        this.renderGrid();

        // Main panels
        this.renderHeader();
        this.renderRadar();
        this.renderTelemetry();
        this.renderGraphs();
        this.renderTransmissions();
        this.renderOrbitalView();

        // Scanlines
        this.renderScanlines();

        super.render();
    }

    renderGrid() {
        const ctx = this.ctx;
        ctx.strokeStyle = '#0a2030';
        ctx.lineWidth = 1;

        for (let x = 0; x < this.canvas.width; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, this.canvas.height);
            ctx.stroke();
        }

        for (let y = 0; y < this.canvas.height; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(this.canvas.width, y);
            ctx.stroke();
        }
    }

    renderHeader() {
        const ctx = this.ctx;
        const w = this.canvas.width;

        // Header bar
        ctx.fillStyle = '#0a2030';
        ctx.fillRect(0, 0, w, 50);
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        ctx.strokeRect(5, 5, w - 10, 40);

        // Title
        ctx.fillStyle = '#00ff88';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NASA MISSION CONTROL', w / 2, 32);

        // Mission time
        const hours = Math.floor(this.missionTime / 3600000);
        const mins = Math.floor((this.missionTime % 3600000) / 60000);
        const secs = Math.floor((this.missionTime % 60000) / 1000);
        const timeStr = `T+${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(timeStr, 20, 32);

        // Commands count
        ctx.textAlign = 'right';
        ctx.fillText(`CMD: ${this.commands}`, w - 20, 32);
    }

    renderRadar() {
        const ctx = this.ctx;
        const cx = 120;
        const cy = 170;
        const radius = 80;

        // Background
        ctx.fillStyle = '#051015';
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
        ctx.fill();

        // Rings
        ctx.strokeStyle = '#00ff8844';
        ctx.lineWidth = 1;
        for (let r = 20; r <= radius; r += 20) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Cross
        ctx.beginPath();
        ctx.moveTo(cx - radius, cy);
        ctx.lineTo(cx + radius, cy);
        ctx.moveTo(cx, cy - radius);
        ctx.lineTo(cx, cy + radius);
        ctx.stroke();

        // Sweep
        const sweepAngle = (Date.now() * 0.002) % (Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 255, 136, 0.2)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, sweepAngle, sweepAngle + 0.5);
        ctx.closePath();
        ctx.fill();

        // Blips
        this.radarBlips.forEach(blip => {
            const x = cx + Math.cos(blip.angle) * blip.distance;
            const y = cy + Math.sin(blip.angle) * blip.distance;
            ctx.fillStyle = `rgba(0, 255, 136, ${blip.life})`;
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Label
        ctx.fillStyle = '#00ff88';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('RADAR', cx, cy + radius + 25);
    }

    renderTelemetry() {
        const ctx = this.ctx;
        const x = 250;
        const y = 70;

        // Panel
        ctx.fillStyle = '#051015';
        ctx.fillRect(x, y, 200, 180);
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 200, 180);

        // Title
        ctx.fillStyle = '#00ccff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TELEMETRY', x + 100, y + 20);

        // Data
        const data = [
            { label: 'ALT', value: `${(this.telemetry.altitude / 1000).toFixed(1)} km`, color: '#00ff88' },
            { label: 'VEL', value: `${this.telemetry.velocity.toFixed(0)} m/s`, color: '#ffcc00' },
            { label: 'TEMP', value: `${this.telemetry.temperature.toFixed(1)}°C`, color: '#ff6644' },
            { label: 'O2', value: `${this.telemetry.oxygen.toFixed(1)}%`, color: '#00ccff' },
            { label: 'PWR', value: `${this.telemetry.power.toFixed(0)}%`, color: '#ff66ff' }
        ];

        ctx.font = '9px JetBrains Mono';
        ctx.textAlign = 'left';
        data.forEach((d, i) => {
            ctx.fillStyle = '#888';
            ctx.fillText(d.label, x + 15, y + 50 + i * 28);
            ctx.fillStyle = d.color;
            ctx.textAlign = 'right';
            ctx.fillText(d.value, x + 185, y + 50 + i * 28);
            ctx.textAlign = 'left';
        });
    }

    renderGraphs() {
        const ctx = this.ctx;
        const x = 470;
        const y = 70;
        const graphW = 180;
        const graphH = 40;

        const graphs = [
            { data: this.cpuHistory, label: 'CPU', color: '#00ff88' },
            { data: this.memHistory, label: 'MEM', color: '#ffcc00' },
            { data: this.netHistory, label: 'NET', color: '#00ccff' }
        ];

        graphs.forEach((graph, i) => {
            const gy = y + i * 60;

            // Background
            ctx.fillStyle = '#051015';
            ctx.fillRect(x, gy, graphW, graphH);
            ctx.strokeStyle = graph.color + '44';
            ctx.strokeRect(x, gy, graphW, graphH);

            // Label
            ctx.fillStyle = graph.color;
            ctx.font = '8px "Press Start 2P", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(graph.label, x + 5, gy + 12);

            // Line
            ctx.strokeStyle = graph.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            graph.data.forEach((val, j) => {
                const gx = x + (j / graph.data.length) * graphW;
                const gy2 = gy + graphH - (val / 100) * graphH;
                if (j === 0) ctx.moveTo(gx, gy2);
                else ctx.lineTo(gx, gy2);
            });
            ctx.stroke();

            // Current value
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'right';
            ctx.fillText(`${graph.data[graph.data.length - 1].toFixed(0)}%`, x + graphW - 5, gy + 12);
        });
    }

    renderTransmissions() {
        const ctx = this.ctx;
        const x = 670;
        const y = 70;

        // Panel
        ctx.fillStyle = '#051015';
        ctx.fillRect(x, y, 220, 180);
        ctx.strokeStyle = '#ffcc00';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 220, 180);

        // Title
        ctx.fillStyle = '#ffcc00';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TRANSMISSIONS', x + 110, y + 20);

        // Messages
        ctx.font = '8px JetBrains Mono';
        ctx.textAlign = 'left';
        this.transmissions.forEach((t, i) => {
            const age = (Date.now() - t.time) / 1000;
            const alpha = Math.max(0.3, 1 - age / 30);
            ctx.fillStyle = t.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
            ctx.fillText(t.message.substring(0, 28), x + 10, y + 45 + i * 18);
        });
    }

    renderOrbitalView() {
        const ctx = this.ctx;
        const cx = 120;
        const cy = 400;
        const radius = 60;

        // Earth
        ctx.fillStyle = '#1a4a7a';
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        // Continents (simplified)
        ctx.fillStyle = '#2a6a4a';
        ctx.beginPath();
        ctx.arc(cx - 20, cy - 10, 20, 0, Math.PI * 2);
        ctx.arc(cx + 30, cy + 10, 15, 0, Math.PI * 2);
        ctx.fill();

        // Orbit path
        ctx.strokeStyle = '#00ff8844';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius + 25, radius + 15, 0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Satellite
        const satX = cx + Math.cos(this.orbitalAngle) * (radius + 25);
        const satY = cy + Math.sin(this.orbitalAngle) * (radius + 15);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(satX - 4, satY - 2, 8, 4);
        ctx.fillStyle = '#00ccff';
        ctx.fillRect(satX - 10, satY - 1, 6, 2);
        ctx.fillRect(satX + 4, satY - 1, 6, 2);

        // Label
        ctx.fillStyle = '#00ff88';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ORBIT', cx, cy + radius + 35);
    }

    renderScanlines() {
        const ctx = this.ctx;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.02)';
        for (let y = 0; y < this.canvas.height; y += 2) {
            ctx.fillRect(0, y, this.canvas.width, 1);
        }
    }
}
