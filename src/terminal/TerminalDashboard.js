// 80s Hacker Terminal Dashboard
// A retro green-screen terminal showing Claude Code activity as hacker commands

import { BaseGame } from '../shared/BaseGame.js';

class TerminalSoundManager {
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
            return ['access', 'error', 'levelUp'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;

        switch (type) {
            case 'keypress': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(800 + Math.random() * 200, now);
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
                osc.start(now);
                osc.stop(now + 0.02);
                break;
            }

            case 'beep': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(1000, now);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            }

            case 'access': {
                [400, 500, 600, 800].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.08);
                    osc.type = 'square';
                    gain.gain.setValueAtTime(this.masterVolume * 0.25, now + i * 0.08);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.08);
                    osc.start(now + i * 0.08);
                    osc.stop(now + i * 0.08 + 0.08);
                });
                break;
            }

            case 'error': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(200, now);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'levelUp': {
                [500, 700, 900, 1200].forEach((freq, i) => {
                    const o = this.audioContext.createOscillator();
                    const g = this.audioContext.createGain();
                    o.connect(g);
                    g.connect(this.audioContext.destination);
                    o.frequency.setValueAtTime(freq, now + i * 0.1);
                    o.type = 'square';
                    g.gain.setValueAtTime(this.masterVolume * 0.25, now + i * 0.1);
                    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.1);
                    o.start(now + i * 0.1);
                    o.stop(now + i * 0.1 + 0.1);
                });
                break;
            }
        }
    }
}

export class TerminalDashboard extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#001100'
        });

        this.sounds = new TerminalSoundManager();

        // Terminal settings
        this.lineHeight = 16;
        this.charWidth = 9;
        this.padding = 20;
        this.maxLines = 30;

        // Terminal content
        this.lines = [];
        this.currentLine = '';
        this.cursorVisible = true;
        this.cursorTimer = 0;

        // Typing animation
        this.typingQueue = [];
        this.typingTimer = 0;
        this.typingSpeed = 20;

        // Stats
        this.filesAccessed = 0;
        this.commandsRun = 0;
        this.bytesProcessed = 0;
        this.hackingLevel = 1;
        this.securityBypassed = 0;

        // Hacker phrases
        this.hackerPhrases = [
            'BYPASSING MAINFRAME SECURITY...',
            'DECRYPTING CIPHER PROTOCOLS...',
            'INJECTING PAYLOAD SEQUENCE...',
            'ANALYZING NEURAL PATHWAYS...',
            'SCANNING PORT VECTORS...',
            'ESTABLISHING GHOST PROTOCOL...',
            'ROUTING THROUGH PROXY MATRIX...',
            'EXTRACTING MEMORY CLUSTERS...'
        ];

        // Boot sequence
        this.booted = false;
        this.bootMessages = [
            'INITIALIZING NEURAL INTERFACE...',
            'LOADING COGNITIVE MATRICES...',
            'ESTABLISHING QUANTUM LINK...',
            'CONNECTING TO ANTHROPIC MAINFRAME...',
            '>>> CLAUDE-OS v4.5 ONLINE <<<',
            '',
            'READY FOR INPUT_'
        ];

        // Visual effects
        this.glitchTimer = 0;
        this.scanlineOffset = 0;

        // Error tracking
        this.lastErrorCount = 0;
        this.errorMessages = 0;

        // Initialize
        this.startBootSequence();
    }

    startBootSequence() {
        this.bootMessages.forEach((msg, i) => {
            setTimeout(() => {
                this.addLine(msg, '#00ff00');
                if (msg.includes('READY')) {
                    this.booted = true;
                    this.sounds.play('access');
                }
            }, i * 500);
        });
    }

    addLine(text, color = '#00ff00') {
        this.lines.push({ text, color, time: Date.now() });
        if (this.lines.length > this.maxLines) {
            this.lines.shift();
        }
    }

    queueTyping(text, color = '#00ff00') {
        this.typingQueue.push({ text, color, index: 0 });
    }

    queueTask(task) {
        super.queueTask(task);

        if (!this.booted) return;

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
        }
        this.lastErrorCount = currentErrors;

        // Generate hacker-style output
        const toolCommands = {
            'Read': [`cat /data/${this.randomFile()}`, `ACCESS GRANTED - Reading ${this.randomBytes()} bytes`],
            'Grep': [`grep -r "pattern" /sys/${this.randomDir()}`, `SCANNING... ${Math.floor(Math.random() * 100)} matches`],
            'Glob': [`find /root -name "*.${this.randomExt()}"`, `INDEXING... ${Math.floor(Math.random() * 50)} files`],
            'Write': [`echo $PAYLOAD > /etc/${this.randomFile()}`, `INJECTED ${this.randomBytes()} bytes`],
            'Edit': [`vim /config/${this.randomFile()}`, `MODIFIED - checksum updated`],
            'Bash': [`./exploit.sh --target=${this.randomIP()}`, `EXECUTING... shell acquired`],
            'Task': [`ssh root@${this.randomIP()}`, `CONNECTED to remote system`]
        };

        const commands = toolCommands[task.tool] || ['UNKNOWN COMMAND', 'ERROR'];

        // Add command
        this.addLine(`claude@mainframe:~$ ${commands[0]}`, '#00ff00');
        this.sounds.play('keypress');

        // Add response after delay
        setTimeout(() => {
            this.addLine(`  ${commands[1]}`, '#00cc00');
            this.sounds.play('beep');
            this.updateStats(task.tool);
        }, 300);

        // Occasionally add hacker phrase
        if (Math.random() < 0.2) {
            setTimeout(() => {
                const phrase = this.hackerPhrases[Math.floor(Math.random() * this.hackerPhrases.length)];
                this.addLine(`[SYSTEM] ${phrase}`, '#ffcc00');
            }, 600);
        }
    }

    onNewError(count) {
        this.errorMessages += count;
        this.sounds.play('error');
        this.glitchTimer = 0; // Trigger glitch effect
        this.triggerScreenFlash('#ff0000', 0.3);

        // Add error messages
        this.addLine(`[ERROR] SECURITY BREACH DETECTED!`, '#ff0000');
        this.addLine(`  >>> ${count} intrusion attempt${count > 1 ? 's' : ''} blocked`, '#ff4444');
    }

    updateStats(tool) {
        this.commandsRun++;
        this.bytesProcessed += Math.floor(Math.random() * 10000) + 1000;

        if (['Read', 'Grep', 'Glob'].includes(tool)) {
            this.filesAccessed++;
        }

        if (['Bash', 'Task'].includes(tool)) {
            this.securityBypassed++;
            if (this.securityBypassed % 5 === 0) {
                this.hackingLevel++;
                this.addLine(`[!] HACKING LEVEL UP: ${this.hackingLevel}`, '#ff00ff');
                this.sounds.play('access');
            }
        }
    }

    randomFile() {
        const names = ['config', 'passwd', 'shadow', 'hosts', 'secrets', 'keys', 'data', 'core'];
        const exts = ['dat', 'bin', 'sys', 'cfg', 'key', 'enc'];
        return names[Math.floor(Math.random() * names.length)] + '.' + exts[Math.floor(Math.random() * exts.length)];
    }

    randomDir() {
        const dirs = ['kernel', 'proc', 'var', 'lib', 'usr', 'home', 'root', 'etc'];
        return dirs[Math.floor(Math.random() * dirs.length)];
    }

    randomExt() {
        const exts = ['js', 'py', 'c', 'h', 'sh', 'conf', 'log'];
        return exts[Math.floor(Math.random() * exts.length)];
    }

    randomIP() {
        return `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
    }

    randomBytes() {
        return `${(Math.random() * 1000).toFixed(0)}KB`;
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        // Cursor blink
        this.cursorTimer += deltaTime;
        if (this.cursorTimer >= 500) {
            this.cursorVisible = !this.cursorVisible;
            this.cursorTimer = 0;
        }

        // Typing animation
        if (this.typingQueue.length > 0) {
            this.typingTimer += deltaTime;
            if (this.typingTimer >= this.typingSpeed) {
                const current = this.typingQueue[0];
                if (current.index < current.text.length) {
                    current.index++;
                    this.sounds.play('keypress');
                } else {
                    this.addLine(current.text, current.color);
                    this.typingQueue.shift();
                }
                this.typingTimer = 0;
            }
        }

        // Glitch effect
        this.glitchTimer += deltaTime;
        if (Math.random() < 0.001) {
            this.glitchTimer = 0;
        }

        // Scanline animation
        this.scanlineOffset = (this.scanlineOffset + 0.5) % 4;

        super.update(deltaTime);
    }

    render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Background with subtle gradient
        const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        bgGrad.addColorStop(0, '#002200');
        bgGrad.addColorStop(1, '#001100');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // CRT curvature effect (dark edges)
        this.renderCRTEffect();

        // Terminal content
        this.renderTerminal();

        // Stats panel
        this.renderStatsPanel();

        // Scanlines
        this.renderScanlines();

        // Glitch effect
        if (this.glitchTimer < 100) {
            this.renderGlitch();
        }

        // Screen glow
        this.renderGlow();

        super.render();
    }

    renderTerminal() {
        const ctx = this.ctx;
        const startY = this.padding;
        const maxWidth = this.canvas.width - 250; // Leave room for stats panel

        ctx.font = '14px "Courier New", monospace';

        // Render lines
        this.lines.forEach((line, i) => {
            const y = startY + i * this.lineHeight;
            const age = (Date.now() - line.time) / 1000;
            const alpha = Math.min(1, 0.5 + (1 - Math.min(age / 30, 1)) * 0.5);

            ctx.fillStyle = line.color;
            ctx.globalAlpha = alpha;
            ctx.fillText(line.text, this.padding, y + this.lineHeight);
        });

        ctx.globalAlpha = 1;

        // Render typing queue
        if (this.typingQueue.length > 0) {
            const current = this.typingQueue[0];
            const y = startY + this.lines.length * this.lineHeight;
            ctx.fillStyle = current.color;
            ctx.fillText(current.text.substring(0, current.index), this.padding, y + this.lineHeight);
        }

        // Cursor
        if (this.cursorVisible && this.booted) {
            const cursorY = startY + this.lines.length * this.lineHeight;
            let cursorX = this.padding;

            if (this.typingQueue.length > 0) {
                cursorX += ctx.measureText(this.typingQueue[0].text.substring(0, this.typingQueue[0].index)).width;
            }

            ctx.fillStyle = '#00ff00';
            ctx.fillRect(cursorX, cursorY + 3, this.charWidth, this.lineHeight - 2);
        }
    }

    renderStatsPanel() {
        const ctx = this.ctx;
        const panelX = this.canvas.width - 220;
        const panelY = 20;
        const panelW = 200;
        const panelH = this.canvas.height - 40;

        // Panel border
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 2;
        ctx.strokeRect(panelX, panelY, panelW, panelH);

        // Header
        ctx.fillStyle = '#00ff00';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SYSTEM STATUS', panelX + panelW / 2, panelY + 25);

        // Stats
        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'left';

        const stats = [
            { label: 'HACK LEVEL', value: this.hackingLevel, color: '#ff00ff' },
            { label: 'COMMANDS', value: this.commandsRun, color: '#00ff00' },
            { label: 'FILES', value: this.filesAccessed, color: '#00ccff' },
            { label: 'BYPASSED', value: this.securityBypassed, color: '#ffcc00' },
            { label: 'BYTES', value: this.formatBytes(this.bytesProcessed), color: '#00ff88' },
            { label: 'SESSIONS', value: this.sessions.size, color: '#ff6644' }
        ];

        let y = panelY + 60;
        stats.forEach(stat => {
            ctx.fillStyle = '#00aa00';
            ctx.fillText(stat.label + ':', panelX + 15, y);

            ctx.fillStyle = stat.color;
            ctx.textAlign = 'right';
            ctx.fillText(stat.value.toString(), panelX + panelW - 15, y);
            ctx.textAlign = 'left';

            y += 30;
        });

        // ASCII art logo
        ctx.fillStyle = '#004400';
        ctx.font = '8px monospace';
        const logo = [
            ' ██████╗██╗      █████╗ ██╗   ██╗██████╗ ███████╗',
            '██╔════╝██║     ██╔══██╗██║   ██║██╔══██╗██╔════╝',
            '██║     ██║     ███████║██║   ██║██║  ██║█████╗  ',
            '██║     ██║     ██╔══██║██║   ██║██║  ██║██╔══╝  ',
            '╚██████╗███████╗██║  ██║╚██████╔╝██████╔╝███████╗',
            ' ╚═════╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═════╝ ╚══════╝'
        ];

        y = panelY + panelH - 80;
        logo.forEach((line, i) => {
            ctx.fillText(line, panelX + 10, y + i * 10);
        });

        // Time
        ctx.fillStyle = '#00ff00';
        ctx.font = '10px "Courier New", monospace';
        ctx.textAlign = 'center';
        const time = new Date().toLocaleTimeString('en-US', { hour12: false });
        ctx.fillText(time, panelX + panelW / 2, panelY + panelH - 15);
    }

    formatBytes(bytes) {
        if (bytes < 1024) return bytes + 'B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
        return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
    }

    renderCRTEffect() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Vignette
        const gradient = ctx.createRadialGradient(w / 2, h / 2, h / 4, w / 2, h / 2, h);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.2)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    }

    renderScanlines() {
        const ctx = this.ctx;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';

        for (let y = this.scanlineOffset; y < this.canvas.height; y += 4) {
            ctx.fillRect(0, y, this.canvas.width, 2);
        }
    }

    renderGlitch() {
        const ctx = this.ctx;

        // Random horizontal displacement
        for (let i = 0; i < 5; i++) {
            const y = Math.random() * this.canvas.height;
            const h = Math.random() * 10 + 2;
            const offset = (Math.random() - 0.5) * 20;

            ctx.drawImage(
                this.canvas,
                0, y, this.canvas.width, h,
                offset, y, this.canvas.width, h
            );
        }

        // Color channel separation
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255, 0, 0, 0.03)';
        ctx.fillRect(2, 0, this.canvas.width, this.canvas.height);
        ctx.fillStyle = 'rgba(0, 255, 0, 0.03)';
        ctx.fillRect(-2, 0, this.canvas.width, this.canvas.height);
        ctx.globalCompositeOperation = 'source-over';
    }

    renderGlow() {
        const ctx = this.ctx;

        // Phosphor glow
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(0, 50, 0, 0.1)';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.globalCompositeOperation = 'source-over';
    }
}
