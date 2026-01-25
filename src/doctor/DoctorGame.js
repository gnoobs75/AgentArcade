// Dr. Mario: Bug Exterminator - Game Engine
// Match colored pills to eliminate bugs in your codebase

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

class DoctorSoundManager {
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
            return ['levelClear', 'bugKill', 'error', 'combo'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        switch (type) {
            case 'pillDrop':
                oscillator.frequency.setValueAtTime(400, now);
                oscillator.frequency.exponentialRampToValueAtTime(200, now + 0.1);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                oscillator.start(now);
                oscillator.stop(now + 0.1);
                break;

            case 'pillRotate':
                oscillator.frequency.setValueAtTime(600, now);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.15, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                oscillator.start(now);
                oscillator.stop(now + 0.05);
                break;

            case 'pillLand':
                oscillator.frequency.setValueAtTime(150, now);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                oscillator.start(now);
                oscillator.stop(now + 0.08);
                break;

            case 'match':
                oscillator.frequency.setValueAtTime(523, now);
                oscillator.frequency.setValueAtTime(659, now + 0.1);
                oscillator.frequency.setValueAtTime(784, now + 0.2);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                oscillator.start(now);
                oscillator.stop(now + 0.35);
                break;

            case 'bugKill':
                oscillator.frequency.setValueAtTime(800, now);
                oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.3);
                oscillator.type = 'sawtooth';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                oscillator.start(now);
                oscillator.stop(now + 0.3);
                break;

            case 'levelClear':
                const freqs = [523, 659, 784, 1047];
                freqs.forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.15);
                    osc.type = 'sine';
                    gain.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.15);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.2);
                    osc.start(now + i * 0.15);
                    osc.stop(now + i * 0.15 + 0.2);
                });
                break;

            case 'combo':
                oscillator.frequency.setValueAtTime(600, now);
                oscillator.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.35, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                oscillator.start(now);
                oscillator.stop(now + 0.2);
                break;

            case 'error':
                // Warning beep for errors
                oscillator.frequency.setValueAtTime(200, now);
                oscillator.frequency.setValueAtTime(150, now + 0.1);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                oscillator.start(now);
                oscillator.stop(now + 0.2);
                break;

            case 'spawn':
                // Subtle spawn sound
                oscillator.frequency.setValueAtTime(440, now);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.1, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                oscillator.start(now);
                oscillator.stop(now + 0.05);
                break;
        }
    }
}

export class DoctorGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#1a0a2a'
        });

        this.sounds = new DoctorSoundManager();

        // Board dimensions
        this.cols = 8;
        this.rows = 16;
        this.cellSize = 32;
        this.boardOffsetX = (canvas.width - this.cols * this.cellSize) / 2;
        this.boardOffsetY = 50;

        // Game board
        this.board = [];
        this.initBoard();

        // Colors for pills and bugs
        this.colors = ['#ff4444', '#00ff88', '#ffff00']; // Red, Green, Yellow
        this.colorNames = ['Red', 'Green', 'Yellow'];

        // Current pill
        this.currentPill = null;
        this.nextPill = null;

        // Bugs
        this.bugs = [];
        this.bugsRemaining = 0;

        // Game state
        this.dropTimer = 0;
        this.dropInterval = 1000;
        this.level = 1;
        this.combo = 0;
        this.maxCombo = 0;
        this.bugsKilled = 0;

        // Animation
        this.clearingCells = [];
        this.clearAnimTimer = 0;
        this.fallingPieces = [];

        // Tool to color mapping
        this.toolToColor = {
            'Read': 0,      // Red
            'Grep': 0,
            'Write': 1,     // Green
            'Glob': 1,
            'Edit': 2,      // Yellow
            'TodoWrite': 2,
            'Bash': 0,
            'Task': 1
        };

        // Visual effects
        this.backgroundParticles = [];
        this.generateBackgroundParticles();

        // Enhanced visual effects manager
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'medical',
            maxParticles: 150,
            enableDecals: false
        });

        // Start with bugs
        this.spawnBugs();
        this.generateNextPill();
    }

    initBoard() {
        this.board = [];
        for (let y = 0; y < this.rows; y++) {
            this.board[y] = [];
            for (let x = 0; x < this.cols; x++) {
                this.board[y][x] = null;
            }
        }
    }

    generateBackgroundParticles() {
        for (let i = 0; i < 30; i++) {
            this.backgroundParticles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                size: Math.random() * 3 + 1,
                speed: Math.random() * 0.5 + 0.2,
                color: this.colors[Math.floor(Math.random() * this.colors.length)]
            });
        }
    }

    spawnBugs() {
        const bugCount = 4 + this.level * 2;
        this.bugs = [];

        for (let i = 0; i < bugCount; i++) {
            let placed = false;
            let attempts = 0;

            while (!placed && attempts < 100) {
                const x = Math.floor(Math.random() * this.cols);
                const y = Math.floor(Math.random() * (this.rows - 6)) + 6; // Bottom half

                if (!this.board[y][x] && !this.bugs.some(b => b.x === x && b.y === y)) {
                    const colorIndex = Math.floor(Math.random() * this.colors.length);
                    const bug = {
                        x, y,
                        colorIndex,
                        color: this.colors[colorIndex],
                        isBug: true,
                        animPhase: Math.random() * Math.PI * 2
                    };
                    this.bugs.push(bug);
                    this.board[y][x] = bug;
                    placed = true;
                }
                attempts++;
            }
        }

        this.bugsRemaining = this.bugs.length;
    }

    generateNextPill() {
        this.nextPill = {
            color1: Math.floor(Math.random() * this.colors.length),
            color2: Math.floor(Math.random() * this.colors.length)
        };
    }

    spawnPill(colorOverride = null) {
        if (this.currentPill) return;

        const color1 = colorOverride !== null ? colorOverride : this.nextPill.color1;
        const color2 = this.nextPill.color2;

        this.currentPill = {
            x: Math.floor(this.cols / 2) - 1,
            y: 0,
            orientation: 'horizontal', // horizontal or vertical
            parts: [
                { colorIndex: color1, color: this.colors[color1] },
                { colorIndex: color2, color: this.colors[color2] }
            ]
        };

        this.generateNextPill();

        // Check if spawn position is blocked
        if (this.board[0][this.currentPill.x] || this.board[0][this.currentPill.x + 1]) {
            this.gameOver();
        }
    }

    queueTask(task) {
        super.queueTask(task);
    }

    processTaskQueue() {
        while (this.taskQueue.length > 0) {
            const task = this.taskQueue.shift();
            // Use tool color for next pill
            const colorIndex = this.toolToColor[task.tool] ?? Math.floor(Math.random() * this.colors.length);
            if (!this.currentPill) {
                this.spawnPill(colorIndex);
            }
        }
    }

    gameOver() {
        this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, 'GAME OVER', '#ff0000', 40);
        // Reset after delay
        setTimeout(() => {
            this.initBoard();
            this.level = 1;
            this.score = 0;
            this.bugsKilled = 0;
            this.spawnBugs();
        }, 3000);
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        this.processTaskQueue();

        // Update background particles
        this.backgroundParticles.forEach(p => {
            p.y -= p.speed;
            if (p.y < 0) {
                p.y = this.canvas.height;
                p.x = Math.random() * this.canvas.width;
            }
        });

        // Handle clearing animation
        if (this.clearingCells.length > 0) {
            this.clearAnimTimer += deltaTime;
            if (this.clearAnimTimer > 300) {
                this.finishClearing();
            }
            return;
        }

        // Auto-spawn pill
        if (!this.currentPill && this.bugsRemaining > 0) {
            this.spawnPill();
        }

        // Auto-drop pill
        if (this.currentPill) {
            this.dropTimer += deltaTime;

            // Auto-move and rotate randomly
            if (Math.random() < 0.02) {
                const dir = Math.random() < 0.5 ? -1 : 1;
                this.movePill(dir);
            }
            if (Math.random() < 0.01) {
                this.rotatePill();
            }

            if (this.dropTimer >= this.dropInterval) {
                this.dropPill();
                this.dropTimer = 0;
            }
        }

        // Update bug animations
        this.bugs.forEach(bug => {
            bug.animPhase += deltaTime * 0.005;
        });

        // Check level clear
        if (this.bugsRemaining <= 0 && this.clearingCells.length === 0) {
            this.levelUp();
        }

        // Update visual effects
        this.vfx.update(deltaTime);

        super.update(deltaTime);
    }

    movePill(dir) {
        if (!this.currentPill) return;

        const newX = this.currentPill.x + dir;
        if (this.canPlace(newX, this.currentPill.y, this.currentPill.orientation)) {
            this.currentPill.x = newX;
        }
    }

    rotatePill() {
        if (!this.currentPill) return;

        const newOrientation = this.currentPill.orientation === 'horizontal' ? 'vertical' : 'horizontal';

        if (this.canPlace(this.currentPill.x, this.currentPill.y, newOrientation)) {
            this.currentPill.orientation = newOrientation;
            this.sounds.play('pillRotate');
        }
    }

    canPlace(x, y, orientation) {
        const positions = this.getPillPositions(x, y, orientation);

        for (const pos of positions) {
            if (pos.x < 0 || pos.x >= this.cols || pos.y < 0 || pos.y >= this.rows) {
                return false;
            }
            if (this.board[pos.y][pos.x]) {
                return false;
            }
        }
        return true;
    }

    getPillPositions(x, y, orientation) {
        if (orientation === 'horizontal') {
            return [{ x, y }, { x: x + 1, y }];
        } else {
            return [{ x, y }, { x, y: y + 1 }];
        }
    }

    dropPill() {
        if (!this.currentPill) return;

        const newY = this.currentPill.y + 1;

        if (this.canPlace(this.currentPill.x, newY, this.currentPill.orientation)) {
            this.currentPill.y = newY;
            this.sounds.play('pillDrop');
        } else {
            this.landPill();
        }
    }

    landPill() {
        if (!this.currentPill) return;

        const positions = this.getPillPositions(
            this.currentPill.x,
            this.currentPill.y,
            this.currentPill.orientation
        );

        // Place pill parts on board
        positions.forEach((pos, i) => {
            this.board[pos.y][pos.x] = {
                colorIndex: this.currentPill.parts[i].colorIndex,
                color: this.currentPill.parts[i].color,
                isBug: false
            };
        });

        this.sounds.play('pillLand');
        this.currentPill = null;

        // Check for matches
        this.checkMatches();
    }

    checkMatches() {
        const toRemove = new Set();
        this.combo = 0;

        // Check horizontal matches
        for (let y = 0; y < this.rows; y++) {
            let matchStart = 0;
            let matchColor = -1;
            let matchLength = 0;

            for (let x = 0; x <= this.cols; x++) {
                const cell = x < this.cols ? this.board[y][x] : null;
                const cellColor = cell ? cell.colorIndex : -1;

                if (cellColor === matchColor && matchColor !== -1) {
                    matchLength++;
                } else {
                    if (matchLength >= 4) {
                        for (let i = matchStart; i < matchStart + matchLength; i++) {
                            toRemove.add(`${i},${y}`);
                        }
                    }
                    matchStart = x;
                    matchColor = cellColor;
                    matchLength = 1;
                }
            }
        }

        // Check vertical matches
        for (let x = 0; x < this.cols; x++) {
            let matchStart = 0;
            let matchColor = -1;
            let matchLength = 0;

            for (let y = 0; y <= this.rows; y++) {
                const cell = y < this.rows ? this.board[y][x] : null;
                const cellColor = cell ? cell.colorIndex : -1;

                if (cellColor === matchColor && matchColor !== -1) {
                    matchLength++;
                } else {
                    if (matchLength >= 4) {
                        for (let i = matchStart; i < matchStart + matchLength; i++) {
                            toRemove.add(`${x},${i}`);
                        }
                    }
                    matchStart = y;
                    matchColor = cellColor;
                    matchLength = 1;
                }
            }
        }

        if (toRemove.size > 0) {
            this.clearingCells = Array.from(toRemove).map(key => {
                const [x, y] = key.split(',').map(Number);
                return { x, y };
            });
            this.clearAnimTimer = 0;
            this.sounds.play('match');

            // Count bugs in matches
            let bugsInMatch = 0;
            this.clearingCells.forEach(cell => {
                if (this.board[cell.y][cell.x]?.isBug) {
                    bugsInMatch++;
                }
            });

            if (bugsInMatch > 0) {
                this.combo++;
                this.sounds.play('bugKill');
                this.score += bugsInMatch * 100 * this.combo;
                this.addFloatingText(
                    this.boardOffsetX + this.cols * this.cellSize / 2,
                    this.boardOffsetY + 50,
                    `${bugsInMatch} BUGS x${this.combo}`,
                    '#00ff88',
                    24
                );

                // VFX for bug kills
                this.vfx.spawn('cure',
                    this.boardOffsetX + this.cols * this.cellSize / 2,
                    this.boardOffsetY + 100,
                    { count: 15 * bugsInMatch }
                );

                if (this.combo > 1) {
                    this.vfx.shake(5 * this.combo);
                    this.vfx.flash('#00ff88', 0.2 + this.combo * 0.05, 200);
                }
            }
        }
    }

    finishClearing() {
        // Remove cleared cells
        let bugsKilledThisRound = 0;

        this.clearingCells.forEach(cell => {
            const piece = this.board[cell.y][cell.x];
            if (piece?.isBug) {
                bugsKilledThisRound++;
                const bugIndex = this.bugs.findIndex(b => b.x === cell.x && b.y === cell.y);
                if (bugIndex !== -1) {
                    this.bugs.splice(bugIndex, 1);
                }
            }
            this.spawnParticles(
                this.boardOffsetX + cell.x * this.cellSize + this.cellSize / 2,
                this.boardOffsetY + cell.y * this.cellSize + this.cellSize / 2,
                piece?.color || '#ffffff',
                10
            );
            this.board[cell.y][cell.x] = null;
        });

        this.bugsKilled += bugsKilledThisRound;
        this.bugsRemaining = this.bugs.length;

        this.clearingCells = [];

        // Apply gravity
        this.applyGravity();
    }

    applyGravity() {
        let fell = false;

        for (let x = 0; x < this.cols; x++) {
            for (let y = this.rows - 2; y >= 0; y--) {
                if (this.board[y][x] && !this.board[y][x].isBug) {
                    let newY = y;
                    while (newY + 1 < this.rows && !this.board[newY + 1][x]) {
                        newY++;
                    }
                    if (newY !== y) {
                        this.board[newY][x] = this.board[y][x];
                        this.board[y][x] = null;
                        fell = true;
                    }
                }
            }
        }

        if (fell) {
            // Check for new matches after gravity
            setTimeout(() => this.checkMatches(), 100);
        }
    }

    levelUp() {
        this.level++;
        this.score += 1000 * this.level;
        this.dropInterval = Math.max(200, 1000 - this.level * 50);
        this.sounds.play('levelClear');
        this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, `LEVEL ${this.level}!`, '#ffcc00', 40);

        // Massive celebration VFX
        this.vfx.flash('#00ff88', 0.5, 400);
        this.vfx.shake(15);

        // Fireworks across the board
        for (let i = 0; i < 6; i++) {
            setTimeout(() => {
                this.vfx.spawn('cure',
                    this.boardOffsetX + Math.random() * this.cols * this.cellSize,
                    this.boardOffsetY + Math.random() * this.rows * this.cellSize,
                    { count: 20 }
                );
            }, i * 150);
        }

        // Reset board and spawn new bugs
        setTimeout(() => {
            this.initBoard();
            this.spawnBugs();
        }, 2000);
    }

    render() {
        const ctx = this.ctx;

        // Background
        ctx.fillStyle = this.options.backgroundColor;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Background particles
        this.backgroundParticles.forEach(p => {
            ctx.fillStyle = p.color + '44';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });

        // Board background
        ctx.fillStyle = '#000';
        ctx.fillRect(
            this.boardOffsetX - 5,
            this.boardOffsetY - 5,
            this.cols * this.cellSize + 10,
            this.rows * this.cellSize + 10
        );

        // Grid lines
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 1;
        for (let x = 0; x <= this.cols; x++) {
            ctx.beginPath();
            ctx.moveTo(this.boardOffsetX + x * this.cellSize, this.boardOffsetY);
            ctx.lineTo(this.boardOffsetX + x * this.cellSize, this.boardOffsetY + this.rows * this.cellSize);
            ctx.stroke();
        }
        for (let y = 0; y <= this.rows; y++) {
            ctx.beginPath();
            ctx.moveTo(this.boardOffsetX, this.boardOffsetY + y * this.cellSize);
            ctx.lineTo(this.boardOffsetX + this.cols * this.cellSize, this.boardOffsetY + y * this.cellSize);
            ctx.stroke();
        }

        // Draw board pieces
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                const cell = this.board[y][x];
                if (cell) {
                    const px = this.boardOffsetX + x * this.cellSize;
                    const py = this.boardOffsetY + y * this.cellSize;

                    if (cell.isBug) {
                        this.renderBug(px, py, cell);
                    } else {
                        this.renderPillPart(px, py, cell.color);
                    }
                }
            }
        }

        // Draw clearing animation
        if (this.clearingCells.length > 0) {
            const flash = Math.floor(this.clearAnimTimer / 50) % 2 === 0;
            this.clearingCells.forEach(cell => {
                const px = this.boardOffsetX + cell.x * this.cellSize;
                const py = this.boardOffsetY + cell.y * this.cellSize;
                ctx.fillStyle = flash ? '#ffffff' : '#000000';
                ctx.fillRect(px + 2, py + 2, this.cellSize - 4, this.cellSize - 4);
            });
        }

        // Draw current pill
        if (this.currentPill) {
            const positions = this.getPillPositions(
                this.currentPill.x,
                this.currentPill.y,
                this.currentPill.orientation
            );

            positions.forEach((pos, i) => {
                const px = this.boardOffsetX + pos.x * this.cellSize;
                const py = this.boardOffsetY + pos.y * this.cellSize;
                this.renderPillPart(px, py, this.currentPill.parts[i].color);
            });
        }

        // Draw next pill preview
        this.renderNextPill();

        // Draw UI
        this.renderUI();

        // Render VFX
        this.vfx.render();

        // Base effects
        super.render();
    }

    renderBug(px, py, bug) {
        const ctx = this.ctx;
        const cx = px + this.cellSize / 2;
        const cy = py + this.cellSize / 2;
        const wobble = Math.sin(bug.animPhase) * 2;

        // Bug body
        ctx.fillStyle = bug.color;
        ctx.beginPath();
        ctx.ellipse(cx + wobble, cy, this.cellSize / 3, this.cellSize / 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bug eyes
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(cx - 5 + wobble, cy - 5, 4, 0, Math.PI * 2);
        ctx.arc(cx + 5 + wobble, cy - 5, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(cx - 5 + wobble, cy - 5, 2, 0, Math.PI * 2);
        ctx.arc(cx + 5 + wobble, cy - 5, 2, 0, Math.PI * 2);
        ctx.fill();

        // Legs
        ctx.strokeStyle = bug.color;
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(cx - 10 + wobble, cy + i * 6);
            ctx.lineTo(cx - 15 + wobble, cy + i * 6 + Math.sin(bug.animPhase + i) * 3);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + 10 + wobble, cy + i * 6);
            ctx.lineTo(cx + 15 + wobble, cy + i * 6 + Math.sin(bug.animPhase + i) * 3);
            ctx.stroke();
        }
    }

    renderPillPart(px, py, color) {
        const ctx = this.ctx;
        const cx = px + this.cellSize / 2;
        const cy = py + this.cellSize / 2;

        // Pill capsule
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(px + 4, py + 6, this.cellSize - 8, this.cellSize - 12, 8);
        ctx.fill();

        // Shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.ellipse(cx - 3, cy - 3, 4, 2, -0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    renderNextPill() {
        const ctx = this.ctx;
        const previewX = this.boardOffsetX + this.cols * this.cellSize + 30;
        const previewY = this.boardOffsetY + 20;

        ctx.fillStyle = '#333';
        ctx.fillRect(previewX - 10, previewY - 10, 90, 70);
        ctx.strokeStyle = '#666';
        ctx.strokeRect(previewX - 10, previewY - 10, 90, 70);

        ctx.fillStyle = '#888';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NEXT', previewX + 35, previewY + 5);

        if (this.nextPill) {
            this.renderPillPart(previewX, previewY + 15, this.colors[this.nextPill.color1]);
            this.renderPillPart(previewX + this.cellSize, previewY + 15, this.colors[this.nextPill.color2]);
        }
    }

    renderUI() {
        const ctx = this.ctx;
        const rightX = this.boardOffsetX + this.cols * this.cellSize + 30;

        // Bugs remaining
        ctx.fillStyle = '#ff4444';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('BUGS', rightX, this.boardOffsetY + 130);
        ctx.font = '20px "Press Start 2P", monospace';
        ctx.fillText(this.bugsRemaining.toString(), rightX, this.boardOffsetY + 160);

        // Color legend
        ctx.font = '8px JetBrains Mono';
        ctx.fillStyle = '#888';
        ctx.fillText('TOOLS:', rightX, this.boardOffsetY + 200);

        const toolColors = [
            { name: 'Read', color: this.colors[0] },
            { name: 'Write', color: this.colors[1] },
            { name: 'Edit', color: this.colors[2] }
        ];

        toolColors.forEach((tc, i) => {
            ctx.fillStyle = tc.color;
            ctx.fillRect(rightX, this.boardOffsetY + 215 + i * 20, 12, 12);
            ctx.fillStyle = '#aaa';
            ctx.fillText(tc.name, rightX + 18, this.boardOffsetY + 225 + i * 20);
        });
    }
}
