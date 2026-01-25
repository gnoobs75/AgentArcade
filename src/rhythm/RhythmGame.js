// Guitar Hero: Code Shred - Rhythm game where tool events create notes to hit
// Watch as Claude's coding creates a musical performance

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

export class RhythmGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx);

        // Highway settings
        this.lanes = 5;
        this.laneWidth = 60;
        this.highwayWidth = this.lanes * this.laneWidth;
        this.highwayX = (this.width - this.highwayWidth) / 2;
        this.hitLineY = this.height - 100;
        this.noteSpeed = 4;

        // Notes
        this.notes = [];
        this.noteIdCounter = 0;

        // Lane colors (GRYBO like Guitar Hero)
        this.laneColors = ['#00ff00', '#ff0000', '#ffff00', '#0088ff', '#ff8800'];
        this.laneNames = ['Read', 'Write', 'Edit', 'Bash', 'Task'];

        // Tool to lane mapping
        this.toolToLane = {
            'Read': 0,
            'Grep': 0,
            'Glob': 0,
            'Write': 1,
            'Edit': 2,
            'Bash': 3,
            'Task': 4,
            'WebFetch': 4,
            'WebSearch': 4,
            'TodoWrite': 2
        };

        // Scoring
        this.combo = 0;
        this.maxCombo = 0;
        this.multiplier = 1;
        this.streak = 0;
        this.perfectHits = 0;
        this.goodHits = 0;
        this.missedNotes = 0;

        // Rock meter
        this.rockMeter = 50;
        this.maxRockMeter = 100;

        // Visual effects
        this.hitEffects = [];
        this.starPower = 0;
        this.starPowerActive = false;
        this.fretGlow = [0, 0, 0, 0, 0];

        // Background elements
        this.crowd = this.generateCrowd();
        this.stageBeats = [];

        // Sound
        this.sounds = new RhythmSoundManager();

        // Visual effects manager for enhanced effects
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'arcade',
            maxParticles: 200,
            enableDecals: false
        });

        // Auto-play timing
        this.autoPlayWindow = 50; // ms window for auto-hit

        // Enhanced telemetry
        this.lastErrorCount = 0;
        this.notesHit = 0;

        // Combo milestone tracking
        this.lastComboMilestone = 0;
    }

    generateCrowd() {
        const crowd = [];
        for (let i = 0; i < 50; i++) {
            crowd.push({
                x: Math.random() * this.width,
                y: this.height - 200 + Math.random() * 100,
                phase: Math.random() * Math.PI * 2,
                speed: 0.5 + Math.random() * 0.5,
                size: 8 + Math.random() * 8,
                color: `hsl(${Math.random() * 360}, 70%, 50%)`
            });
        }
        return crowd;
    }

    // Extract language from task's file path
    getTaskLanguage(task) {
        const filePath = task.eventData?.tool_input?.file_path ||
                        task.eventData?.tool_input?.path ||
                        '';
        const ext = filePath.split('.').pop()?.toLowerCase();
        const extToLang = {
            'js': 'javascript', 'jsx': 'javascript', 'mjs': 'javascript',
            'ts': 'typescript', 'tsx': 'typescript',
            'py': 'python', 'java': 'java', 'go': 'go', 'rs': 'rust',
            'c': 'c', 'cpp': 'cpp', 'cs': 'csharp', 'rb': 'ruby',
            'php': 'php', 'swift': 'swift', 'kt': 'kotlin',
            'html': 'html', 'css': 'css', 'json': 'json',
            'yaml': 'yaml', 'yml': 'yaml', 'md': 'markdown',
            'sh': 'shell', 'bash': 'shell', 'sql': 'sql'
        };
        return extToLang[ext] || null;
    }

    start() {
        super.start();
        this.notes = [];
        this.combo = 0;
        this.maxCombo = 0;
        this.multiplier = 1;
        this.rockMeter = 50;
        this.score = 0;
        this.sounds.init();
    }

    queueTask(task) {
        super.queueTask(task);

        // Check for errors
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
            this.sounds.play('error');
        }
        this.lastErrorCount = currentErrors;

        // Create note for this task
        const lane = this.toolToLane[task.tool] ?? Math.floor(Math.random() * this.lanes);
        const isError = currentErrors > this.lastErrorCount;

        // Get language color if available
        const lang = this.getTaskLanguage(task);
        let noteColor = this.laneColors[lane];
        if (lang) {
            noteColor = this.getLanguageColor(lang);
        }
        if (isError) {
            noteColor = '#ff0000';
        }

        this.notes.push({
            id: this.noteIdCounter++,
            lane: lane,
            y: -30,
            tool: task.tool,
            task: task,
            hit: false,
            missed: false,
            holdLength: 0,
            color: noteColor,
            language: lang,
            isError: isError
        });

        // Maybe spawn chord (multiple notes) for complex tools
        if (task.tool === 'Task' && Math.random() > 0.5) {
            const extraLane = Math.floor(Math.random() * (this.lanes - 1));
            this.notes.push({
                id: this.noteIdCounter++,
                lane: extraLane >= lane ? extraLane + 1 : extraLane,
                y: -30,
                tool: task.tool,
                task: task,
                hit: false,
                missed: false,
                holdLength: 0,
                color: this.laneColors[extraLane >= lane ? extraLane + 1 : extraLane]
            });
        }
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        super.update(deltaTime);

        // Update notes
        this.updateNotes(deltaTime);

        // Auto-hit notes when they reach the hit line
        this.autoHitNotes();

        // Update hit effects
        this.updateHitEffects(deltaTime);

        // Update crowd animation
        this.updateCrowd(deltaTime);

        // Update stage beats
        this.updateStageBeats(deltaTime);

        // Update fret glow
        for (let i = 0; i < this.fretGlow.length; i++) {
            this.fretGlow[i] = Math.max(0, this.fretGlow[i] - deltaTime * 0.005);
        }

        // Decay rock meter slowly
        if (!this.starPowerActive) {
            this.rockMeter = Math.max(0, this.rockMeter - deltaTime * 0.005);
        }

        // Check game over
        if (this.rockMeter <= 0) {
            this.failSong();
        }

        // Star power decay
        if (this.starPowerActive) {
            this.starPower -= deltaTime * 0.02;
            if (this.starPower <= 0) {
                this.starPower = 0;
                this.starPowerActive = false;
            }
        }

        // Update visual effects
        this.vfx.update(deltaTime);

        // Check combo milestones
        this.checkComboMilestones();
    }

    checkComboMilestones() {
        const milestones = [10, 25, 50, 100, 200];
        for (const milestone of milestones) {
            if (this.combo >= milestone && this.lastComboMilestone < milestone) {
                this.lastComboMilestone = milestone;
                this.sounds.play('combo');
                this.vfx.spawnFireworks(this.width / 2, this.height / 3, 6);
                this.vfx.flash('#ffff00', 0.3, 200);
                this.addFloatingText(
                    this.width / 2,
                    this.height / 3,
                    `${milestone} COMBO!`,
                    '#ffff00',
                    { size: 24 }
                );
            }
        }
        if (this.combo === 0) {
            this.lastComboMilestone = 0;
        }
    }

    updateNotes(deltaTime) {
        for (let i = this.notes.length - 1; i >= 0; i--) {
            const note = this.notes[i];

            if (!note.hit && !note.missed) {
                note.y += this.noteSpeed * deltaTime * 0.1;

                // Check if note passed hit line and was missed
                if (note.y > this.hitLineY + 50) {
                    note.missed = true;
                    this.missNote(note);
                }
            } else if (note.hit) {
                // Remove hit notes after animation
                note.y += this.noteSpeed * deltaTime * 0.1;
                if (note.y > this.height + 50) {
                    this.notes.splice(i, 1);
                }
            } else if (note.missed) {
                // Remove missed notes
                note.y += this.noteSpeed * deltaTime * 0.1;
                if (note.y > this.height + 50) {
                    this.notes.splice(i, 1);
                }
            }
        }
    }

    autoHitNotes() {
        for (const note of this.notes) {
            if (note.hit || note.missed) continue;

            // Check if note is in hit window
            const distance = Math.abs(note.y - this.hitLineY);

            if (distance < 30) {
                // Perfect hit
                this.hitNote(note, 'perfect');
            } else if (distance < 50) {
                // Good hit
                this.hitNote(note, 'good');
            }
        }
    }

    hitNote(note, quality) {
        note.hit = true;

        const basePoints = quality === 'perfect' ? 100 : 50;
        const points = basePoints * this.multiplier * (this.starPowerActive ? 2 : 1);

        this.score += points;
        this.combo++;
        this.streak++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);

        if (quality === 'perfect') {
            this.perfectHits++;
        } else {
            this.goodHits++;
        }

        // Update multiplier based on combo
        if (this.combo >= 30) this.multiplier = 4;
        else if (this.combo >= 20) this.multiplier = 3;
        else if (this.combo >= 10) this.multiplier = 2;
        else this.multiplier = 1;

        // Rock meter
        this.rockMeter = Math.min(this.maxRockMeter, this.rockMeter + 2);

        // Star power
        if (!this.starPowerActive && quality === 'perfect') {
            this.starPower = Math.min(100, this.starPower + 5);
        }

        // Visual effects
        const hitX = this.highwayX + note.lane * this.laneWidth + this.laneWidth / 2;
        this.hitEffects.push({
            x: hitX,
            y: this.hitLineY,
            quality: quality,
            alpha: 1,
            scale: 1,
            color: note.color
        });

        this.fretGlow[note.lane] = 1;

        // Enhanced VFX particles on hit
        if (quality === 'perfect') {
            this.vfx.spawn('powerup', hitX, this.hitLineY, { count: 12 });
            if (this.combo > 5) {
                this.vfx.spawnSparkle(hitX, this.hitLineY - 20);
            }
        } else {
            this.vfx.spawn('coin', hitX, this.hitLineY, { count: 6 });
        }

        // Add stage beat
        this.stageBeats.push({
            x: Math.random() * this.width,
            y: this.height - 150,
            size: 20 + Math.random() * 30,
            alpha: 1,
            color: note.color
        });

        // Sound
        this.sounds.play(quality === 'perfect' ? 'perfect' : 'good');

        // Floating text
        this.addFloatingText(
            this.highwayX + note.lane * this.laneWidth + this.laneWidth / 2,
            this.hitLineY - 30,
            quality === 'perfect' ? 'PERFECT!' : 'GOOD',
            quality === 'perfect' ? '#00ffff' : '#ffff00',
            { size: quality === 'perfect' ? 16 : 12 }
        );

        this.metrics.tasksCompleted++;
        this.emit('noteHit', { note, quality, combo: this.combo });
    }

    missNote(note) {
        this.missedNotes++;
        this.combo = 0;
        this.multiplier = 1;
        this.streak = 0;

        // Rock meter penalty
        this.rockMeter = Math.max(0, this.rockMeter - 5);

        // Sound
        this.sounds.play('miss');

        // VFX for miss - subtle shake and red flash at fret
        if (this.combo > 10) {
            // Big combo break - dramatic!
            this.vfx.shake(8);
            this.vfx.flash('#ff0000', 0.2, 150);
        }

        const missX = this.highwayX + note.lane * this.laneWidth + this.laneWidth / 2;
        this.vfx.spawn('hit', missX, this.hitLineY, { colors: ['#ff0000', '#880000'] });

        this.metrics.tasksFailed++;
        this.emit('noteMissed', { note });
    }

    activateStarPower() {
        if (this.starPower >= 50 && !this.starPowerActive) {
            this.starPowerActive = true;
            this.sounds.play('starPower');
            this.vfx.flash('#00ffff', 0.5, 300);
            this.vfx.shake(10);

            // Explosive star power activation
            for (let i = 0; i < 20; i++) {
                setTimeout(() => {
                    this.vfx.spawn('energy', this.width / 2, this.height / 2, { count: 8 });
                }, i * 30);
            }

            this.addFloatingText(
                this.width / 2,
                this.height / 2 - 50,
                'STAR POWER!',
                '#00ffff',
                { size: 28 }
            );
        }
    }

    failSong() {
        this.sounds.play('fail');
        this.vfx.flash('#ff0000', 0.6, 500);
        this.vfx.shake(15);

        // Dramatic fail explosion
        this.vfx.spawn('explosion', this.width / 2, this.height / 2, { count: 30 });

        this.addFloatingText(
            this.width / 2,
            this.height / 2,
            'FAILED!',
            '#ff0000',
            { size: 32 }
        );

        // Reset and continue
        this.rockMeter = 30;
        this.combo = 0;
        this.multiplier = 1;
    }

    updateHitEffects(deltaTime) {
        for (let i = this.hitEffects.length - 1; i >= 0; i--) {
            const effect = this.hitEffects[i];
            effect.alpha -= deltaTime * 0.003;
            effect.scale += deltaTime * 0.005;
            effect.y -= deltaTime * 0.05;

            if (effect.alpha <= 0) {
                this.hitEffects.splice(i, 1);
            }
        }
    }

    updateCrowd(deltaTime) {
        this.crowd.forEach(person => {
            person.phase += person.speed * deltaTime * 0.01;
        });
    }

    updateStageBeats(deltaTime) {
        for (let i = this.stageBeats.length - 1; i >= 0; i--) {
            const beat = this.stageBeats[i];
            beat.alpha -= deltaTime * 0.003;
            beat.size += deltaTime * 0.05;

            if (beat.alpha <= 0) {
                this.stageBeats.splice(i, 1);
            }
        }
    }

    render() {
        const ctx = this.ctx;

        ctx.save();
        this.applyScreenShake();

        // Draw background
        this.drawBackground();

        // Draw crowd
        this.drawCrowd();

        // Draw stage beats
        this.drawStageBeats();

        // Draw highway
        this.drawHighway();

        // Draw notes
        this.drawNotes();

        // Draw hit effects
        this.drawHitEffects();

        // Draw HUD
        this.drawHUD();

        // Draw particles and effects
        this.renderParticles();
        this.renderFloatingTexts();

        // Render VFX particles
        this.vfx.render();

        ctx.restore();
    }

    drawBackground() {
        const ctx = this.ctx;

        // Stage background
        const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#1a0033');
        gradient.addColorStop(0.5, '#330066');
        gradient.addColorStop(1, '#000000');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        // Stage lights
        if (this.starPowerActive || this.combo > 10) {
            const lightColor = this.starPowerActive ? '#00ffff' : this.laneColors[this.combo % 5];
            ctx.globalAlpha = 0.3 + Math.sin(Date.now() * 0.01) * 0.2;

            for (let i = 0; i < 5; i++) {
                const x = 100 + i * 150;
                const gradient2 = ctx.createRadialGradient(x, 0, 0, x, 0, 200);
                gradient2.addColorStop(0, lightColor);
                gradient2.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient2;
                ctx.fillRect(x - 200, 0, 400, 300);
            }

            ctx.globalAlpha = 1;
        }
    }

    drawCrowd() {
        const ctx = this.ctx;

        this.crowd.forEach(person => {
            const bounce = Math.sin(person.phase) * 5;
            ctx.fillStyle = person.color;
            ctx.globalAlpha = 0.6;
            ctx.fillRect(
                person.x - person.size / 2,
                person.y - person.size / 2 + bounce,
                person.size,
                person.size * 1.5
            );
        });

        ctx.globalAlpha = 1;
    }

    drawStageBeats() {
        const ctx = this.ctx;

        this.stageBeats.forEach(beat => {
            ctx.globalAlpha = beat.alpha;
            ctx.strokeStyle = beat.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(beat.x, beat.y, beat.size, 0, Math.PI * 2);
            ctx.stroke();
        });

        ctx.globalAlpha = 1;
    }

    drawHighway() {
        const ctx = this.ctx;

        // Highway background with perspective
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.beginPath();
        ctx.moveTo(this.highwayX - 50, 0);
        ctx.lineTo(this.highwayX - 10, this.height);
        ctx.lineTo(this.highwayX + this.highwayWidth + 10, this.height);
        ctx.lineTo(this.highwayX + this.highwayWidth + 50, 0);
        ctx.fill();

        // Lane dividers
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        for (let i = 0; i <= this.lanes; i++) {
            const x = this.highwayX + i * this.laneWidth;
            ctx.beginPath();
            ctx.moveTo(x + (i - 2.5) * 10, 0);
            ctx.lineTo(x, this.height);
            ctx.stroke();
        }

        // Hit line
        ctx.fillStyle = '#fff';
        ctx.fillRect(this.highwayX - 10, this.hitLineY - 2, this.highwayWidth + 20, 4);

        // Fret buttons
        for (let i = 0; i < this.lanes; i++) {
            const x = this.highwayX + i * this.laneWidth + this.laneWidth / 2;
            const color = this.laneColors[i];
            const glow = this.fretGlow[i];

            // Glow effect
            if (glow > 0) {
                ctx.globalAlpha = glow;
                ctx.shadowColor = color;
                ctx.shadowBlur = 30;
            }

            // Button
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, this.hitLineY, 25, 0, Math.PI * 2);
            ctx.fill();

            // Inner circle
            ctx.fillStyle = glow > 0 ? '#fff' : '#000';
            ctx.beginPath();
            ctx.arc(x, this.hitLineY, 15, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;

            // Lane label
            ctx.fillStyle = '#888';
            ctx.font = '8px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.laneNames[i], x, this.hitLineY + 45);
        }
    }

    drawNotes() {
        const ctx = this.ctx;

        for (const note of this.notes) {
            if (note.hit) {
                // Hit note fading out
                ctx.globalAlpha = 0.5;
            } else if (note.missed) {
                // Missed note
                ctx.globalAlpha = 0.3;
            }

            const x = this.highwayX + note.lane * this.laneWidth + this.laneWidth / 2;
            const y = note.y;

            // Note glow
            ctx.shadowColor = note.color;
            ctx.shadowBlur = 15;

            // Note gem
            ctx.fillStyle = note.missed ? '#666' : note.color;
            ctx.beginPath();
            ctx.arc(x, y, 20, 0, Math.PI * 2);
            ctx.fill();

            // Note shine
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(x - 5, y - 5, 8, 0, Math.PI * 2);
            ctx.fill();

            // Tool icon
            if (note.tool) {
                ctx.fillStyle = '#000';
                ctx.font = '12px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(this.getToolIcon(note.tool), x, y);
            }

            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
        }
    }

    drawHitEffects() {
        const ctx = this.ctx;

        this.hitEffects.forEach(effect => {
            ctx.globalAlpha = effect.alpha;

            // Ring effect
            ctx.strokeStyle = effect.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, 30 * effect.scale, 0, Math.PI * 2);
            ctx.stroke();

            // Text
            ctx.fillStyle = effect.quality === 'perfect' ? '#00ffff' : '#ffff00';
            ctx.font = `${12 * effect.scale}px "Press Start 2P", monospace`;
            ctx.textAlign = 'center';
            ctx.fillText(
                effect.quality === 'perfect' ? '★' : '●',
                effect.x,
                effect.y - 20 * effect.scale
            );
        });

        ctx.globalAlpha = 1;
    }

    drawHUD() {
        const ctx = this.ctx;

        // Score
        ctx.fillStyle = '#fff';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE: ${this.formatNumber(this.score)}`, 20, 30);

        // Combo
        if (this.combo > 0) {
            ctx.fillStyle = this.combo >= 10 ? '#ffff00' : '#fff';
            ctx.font = '24px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${this.combo}x`, this.width / 2, 50);

            ctx.font = '10px "Press Start 2P", monospace';
            ctx.fillText('COMBO', this.width / 2, 70);
        }

        // Multiplier
        ctx.fillStyle = this.multiplier >= 4 ? '#ff00ff' : '#00ff88';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${this.multiplier}x MULT`, this.width - 20, 30);

        // Rock meter
        this.drawRockMeter();

        // Star power
        this.drawStarPower();

        // Stats
        ctx.fillStyle = '#888';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Perfect: ${this.perfectHits}  Good: ${this.goodHits}  Miss: ${this.missedNotes}`, 20, this.height - 15);

        ctx.textAlign = 'right';
        ctx.fillText(`Max Combo: ${this.maxCombo}`, this.width - 20, this.height - 15);
    }

    drawRockMeter() {
        const ctx = this.ctx;
        const x = 20;
        const y = 50;
        const width = 150;
        const height = 20;

        // Background
        ctx.fillStyle = '#333';
        ctx.fillRect(x, y, width, height);

        // Fill
        const fillWidth = (this.rockMeter / this.maxRockMeter) * width;
        let fillColor;
        if (this.rockMeter > 70) fillColor = '#00ff00';
        else if (this.rockMeter > 30) fillColor = '#ffff00';
        else fillColor = '#ff0000';

        ctx.fillStyle = fillColor;
        ctx.fillRect(x, y, fillWidth, height);

        // Border
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, width, height);

        // Label
        ctx.fillStyle = '#fff';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('ROCK', x, y - 5);
    }

    drawStarPower() {
        const ctx = this.ctx;
        const x = this.width - 170;
        const y = 50;
        const width = 150;
        const height = 20;

        // Background
        ctx.fillStyle = '#333';
        ctx.fillRect(x, y, width, height);

        // Fill
        const fillWidth = (this.starPower / 100) * width;
        ctx.fillStyle = this.starPowerActive ? '#00ffff' : '#0088ff';
        ctx.fillRect(x, y, fillWidth, height);

        // Border
        ctx.strokeStyle = this.starPower >= 50 ? '#00ffff' : '#666';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, width, height);

        // Label
        ctx.fillStyle = this.starPower >= 50 ? '#00ffff' : '#888';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('STAR POWER', x + width, y - 5);
    }
}

// Rhythm game sound manager - Enhanced
class RhythmSoundManager {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
        this.enabled = true;
        this.volume = 0.3;
        this.mode = 'full'; // 'full', 'minimal', 'mute'
    }

    init() {
        if (this.initialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            this.enabled = false;
        }
    }

    setMode(mode) {
        this.mode = mode;
    }

    shouldPlay(soundType) {
        if (this.mode === 'mute') return false;
        if (this.mode === 'minimal') {
            return ['starPower', 'fail', 'error', 'combo'].includes(soundType);
        }
        return true;
    }

    play(sound) {
        if (!this.enabled || !this.initialized) return;
        if (!this.shouldPlay(sound)) return;

        switch (sound) {
            case 'perfect':
                this.playChord([523, 659, 784], 0.15);
                break;
            case 'good':
                this.playTone(440, 0.1, 'sine', 0.3);
                break;
            case 'miss':
                this.playTone(150, 0.2, 'sawtooth', 0.2);
                break;
            case 'starPower':
                [523, 659, 784, 1047].forEach((f, i) => {
                    setTimeout(() => this.playTone(f, 0.2, 'sine', 0.4), i * 50);
                });
                break;
            case 'fail':
                [300, 250, 200, 150].forEach((f, i) => {
                    setTimeout(() => this.playTone(f, 0.3, 'sawtooth', 0.3), i * 100);
                });
                break;

            // New enhanced sounds
            case 'error':
                this.playTone(200, 0.15, 'square', 0.3);
                setTimeout(() => this.playTone(150, 0.2, 'square', 0.25), 100);
                break;

            case 'combo':
                // Ascending combo celebration
                [660, 880, 1100, 1320].forEach((f, i) => {
                    setTimeout(() => this.playTone(f, 0.08, 'sine', 0.25), i * 40);
                });
                break;

            case 'streak':
                // Streak milestone sound
                this.playChord([440, 554, 659, 880], 0.2);
                break;
        }
    }

    playTone(freq, duration, type = 'sine', vol = 0.3) {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(vol * this.volume, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
    }

    playChord(freqs, duration) {
        freqs.forEach(f => this.playTone(f, duration, 'sine', 0.2));
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}
