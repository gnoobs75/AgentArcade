// TamagotchiGame - Virtual pet system for Agent Arcade
// Pet health is driven by agent activity

import { HybridAudioSystem } from '../shared/HybridAudioSystem.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

export class TamagotchiGame {
    constructor(canvas, ctx) {
        this.canvas = canvas;
        this.ctx = ctx;

        // Pet state
        this.pet = this.loadPet() || this.createNewPet();

        // Activity tracking
        this.lastActivity = Date.now();
        this.taskQueue = [];

        // Animation state
        this.frame = 0;
        this.animationTimer = 0;

        // Event callbacks
        this.callbacks = {};

        // Initialize sound system with retro chiptune theme
        this.sounds = new HybridAudioSystem({
            theme: 'retro',
            volume: 0.6,
            reverb: 0.2,
            enableSpeech: false
        });

        // Initialize visual effects with cute theme
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'cute',
            enableDecals: false,
            maxParticles: 100
        });

        // Sound mode: 'full' | 'minimal' | 'mute'
        this.soundMode = 'full';

        // Ambient state tracking
        this.currentAmbientMood = null;

        // Start decay timer
        this.startDecayTimer();
    }

    // Sound mode cycling
    cycleSoundMode() {
        const modes = ['full', 'minimal', 'mute'];
        const idx = modes.indexOf(this.soundMode);
        this.soundMode = modes[(idx + 1) % modes.length];
        this.sounds.setSoundMode(this.soundMode);
        return this.soundMode;
    }

    createNewPet() {
        return {
            name: 'Claude-chan',
            hunger: 80,
            happiness: 80,
            energy: 100,
            age: 0,
            birthTime: Date.now(),
            evolution: 0,  // 0=egg, 1=baby, 2=child, 3=teen, 4=adult, 5=elder
            mood: 'happy',
            personality: null,
            totalTasksFed: 0,
            toolStats: {},
            isDead: false,
            deathCount: 0,
            lastFed: Date.now(),
            lastSlept: Date.now()
        };
    }

    loadPet() {
        try {
            const saved = localStorage.getItem('tamagotchi_pet');
            if (saved) {
                const pet = JSON.parse(saved);
                // Calculate time-based decay since last load
                const timeSinceLastSave = Date.now() - (pet.lastSaved || Date.now());
                const minutesPassed = timeSinceLastSave / 60000;

                // Decay stats based on time away
                pet.hunger = Math.max(0, pet.hunger - minutesPassed * 0.5);
                pet.happiness = Math.max(0, pet.happiness - minutesPassed * 0.3);
                pet.energy = Math.min(100, pet.energy + minutesPassed * 0.2);

                // Check if pet died while away
                if (pet.hunger <= 0 && !pet.isDead) {
                    pet.isDead = true;
                    pet.deathCount++;
                }

                return pet;
            }
        } catch (e) {
            console.error('Failed to load pet:', e);
        }
        return null;
    }

    savePet() {
        try {
            this.pet.lastSaved = Date.now();
            localStorage.setItem('tamagotchi_pet', JSON.stringify(this.pet));
        } catch (e) {
            console.error('Failed to save pet:', e);
        }
    }

    startDecayTimer() {
        // Decay every 30 seconds
        setInterval(() => {
            if (this.pet.isDead) return;

            // Hunger decay
            this.pet.hunger = Math.max(0, this.pet.hunger - 0.5);

            // Happiness decay (slower)
            this.pet.happiness = Math.max(0, this.pet.happiness - 0.2);

            // Energy recovery when idle
            const timeSinceActivity = Date.now() - this.lastActivity;
            if (timeSinceActivity > 60000) {
                this.pet.energy = Math.min(100, this.pet.energy + 1);
                if (this.pet.mood !== 'sleeping' && this.pet.energy < 30) {
                    this.pet.mood = 'sleeping';
                }
            }

            // Check death
            if (this.pet.hunger <= 0) {
                this.pet.isDead = true;
                this.pet.deathCount++;

                // Death sound and effects
                this.sounds.play('death', { pitch: 0.6 });
                this.vfx.flash('#000000', 0.4, 800);
                this.vfx.shake(10);

                // Stop any ambient music
                this.sounds.stopAmbient();

                this.emit('death');
            }

            // Update mood
            this.updateMood();

            // Age up (every real hour = 1 pet day)
            const ageInDays = (Date.now() - this.pet.birthTime) / 3600000;
            if (Math.floor(ageInDays) > this.pet.age) {
                this.pet.age = Math.floor(ageInDays);
                this.checkEvolution();
            }

            this.savePet();
        }, 30000);
    }

    // Feed the pet with a task
    feedTask(task) {
        if (this.pet.isDead) return;

        this.lastActivity = Date.now();
        this.pet.lastFed = Date.now();

        // Different tools provide different nutrition
        const nutrition = this.getTaskNutrition(task);

        this.pet.hunger = Math.min(100, this.pet.hunger + nutrition.hunger);
        this.pet.happiness = Math.min(100, this.pet.happiness + nutrition.happiness);
        this.pet.energy = Math.max(0, this.pet.energy - nutrition.energyCost);

        this.pet.totalTasksFed++;

        // Track tool stats for personality/evolution
        const tool = task.tool || 'unknown';
        this.pet.toolStats[tool] = (this.pet.toolStats[tool] || 0) + 1;

        // Wake up if sleeping
        if (this.pet.mood === 'sleeping') {
            this.pet.mood = 'happy';
        }

        // Check for evolution
        this.checkEvolution();

        // Play eating sound and spawn hearts
        this.sounds.play('eat', { pitch: 0.9 + Math.random() * 0.2 });

        // Spawn heart particles for happiness
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                this.vfx.spawnHeart(
                    this.canvas.width / 2 + (Math.random() - 0.5) * 60,
                    this.canvas.height / 2 - 40
                );
            }, i * 100);
        }

        // Trigger eating animation
        this.emit('eating', { tool, nutrition });

        this.savePet();
    }

    getTaskNutrition(task) {
        const tool = task.tool || 'unknown';

        const nutritionMap = {
            'Read': { hunger: 5, happiness: 2, energyCost: 1 },
            'Write': { hunger: 15, happiness: 8, energyCost: 3 },
            'Edit': { hunger: 12, happiness: 6, energyCost: 2 },
            'Grep': { hunger: 4, happiness: 3, energyCost: 1 },
            'Glob': { hunger: 3, happiness: 2, energyCost: 1 },
            'Bash': { hunger: 10, happiness: 5, energyCost: 2 },
            'Task': { hunger: 20, happiness: 15, energyCost: 5 },
            'WebFetch': { hunger: 8, happiness: 4, energyCost: 2 },
            'WebSearch': { hunger: 10, happiness: 6, energyCost: 2 },
            'TodoWrite': { hunger: 5, happiness: 3, energyCost: 1 }
        };

        return nutritionMap[tool] || { hunger: 5, happiness: 3, energyCost: 1 };
    }

    // Handle errors - makes pet sad
    handleError(error) {
        if (this.pet.isDead) return;

        this.pet.happiness = Math.max(0, this.pet.happiness - 10);
        this.pet.mood = 'sad';

        // Play sad sound and screen shake
        this.sounds.play('error', { pitch: 0.7 });
        this.vfx.shake(5);

        // Spawn sad particles (tears)
        for (let i = 0; i < 2; i++) {
            setTimeout(() => {
                this.vfx.spawn('sad',
                    this.canvas.width / 2 + (i === 0 ? -15 : 15),
                    this.canvas.height / 2 - 50
                );
            }, i * 200);
        }

        this.emit('error');
        this.savePet();
    }

    // Handle git commit - celebration!
    handleCommit(message) {
        if (this.pet.isDead) return;

        this.pet.hunger = Math.min(100, this.pet.hunger + 25);
        this.pet.happiness = Math.min(100, this.pet.happiness + 20);
        this.pet.mood = 'celebrating';

        // Play celebration fanfare!
        this.sounds.play('success', { pitch: 1.2 });
        this.sounds.synthArpeggio('celebration', {
            notes: [523, 659, 784, 1047],  // C major arpeggio
            duration: 150
        });

        // Fireworks explosion!
        this.vfx.spawnFireworks(this.canvas.width / 2, this.canvas.height / 2 - 30, 8);
        this.vfx.flash('#ffff00', 0.3, 200);

        // Spawn celebration particles
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                this.vfx.spawnStar(
                    this.canvas.width / 2 + (Math.random() - 0.5) * 80,
                    this.canvas.height / 2 - 60 + (Math.random() - 0.5) * 40
                );
            }, i * 100);
        }

        this.emit('commit', { message });

        setTimeout(() => {
            if (this.pet.mood === 'celebrating') {
                this.pet.mood = 'happy';
            }
        }, 3000);

        this.savePet();
    }

    updateMood() {
        if (this.pet.isDead) {
            this.pet.mood = 'dead';
            this.updateAmbientMood('dead');
            return;
        }

        if (this.pet.mood === 'celebrating') return;  // Don't interrupt celebrations

        const { hunger, happiness, energy } = this.pet;
        let newMood;

        if (energy < 20) {
            newMood = 'sleeping';
        } else if (hunger < 20) {
            newMood = 'hungry';
        } else if (happiness < 30) {
            newMood = 'sad';
        } else if (hunger > 80 && happiness > 80) {
            newMood = 'ecstatic';
        } else if (hunger > 50 && happiness > 50) {
            newMood = 'happy';
        } else {
            newMood = 'content';
        }

        this.pet.mood = newMood;
        this.updateAmbientMood(newMood);
    }

    // Update ambient music based on mood
    updateAmbientMood(mood) {
        if (mood === this.currentAmbientMood) return;
        this.currentAmbientMood = mood;

        // Map moods to ambient tracks
        const moodAmbient = {
            'happy': 'happy',
            'ecstatic': 'happy',
            'content': 'calm',
            'sleeping': 'sleep',
            'sad': 'sad',
            'hungry': 'sad',
            'dead': null,
            'celebrating': 'happy'
        };

        const ambient = moodAmbient[mood];
        if (ambient) {
            this.sounds.playAmbient(ambient, 0.3);
        } else {
            this.sounds.stopAmbient();
        }
    }

    checkEvolution() {
        const { totalTasksFed, age, evolution } = this.pet;

        // Evolution thresholds
        const thresholds = [
            { tasks: 0, days: 0 },      // Egg
            { tasks: 50, days: 0 },     // Baby
            { tasks: 200, days: 1 },    // Child
            { tasks: 500, days: 3 },    // Teen
            { tasks: 1500, days: 7 },   // Adult
            { tasks: 5000, days: 30 }   // Elder
        ];

        for (let i = thresholds.length - 1; i > evolution; i--) {
            if (totalTasksFed >= thresholds[i].tasks && age >= thresholds[i].days) {
                this.pet.evolution = i;
                this.determinePersonality();

                // EVOLUTION! Big celebration
                this.sounds.play('levelup', { pitch: 1.0 });
                this.sounds.synthArpeggio('evolution', {
                    notes: [262, 330, 392, 523, 659, 784],
                    duration: 120
                });

                // Dramatic flash and sparkles
                this.vfx.flash('#ffffff', 0.5, 400);
                this.vfx.shake(8);

                // Spawn lots of sparkles around the pet
                for (let j = 0; j < 12; j++) {
                    setTimeout(() => {
                        const angle = (j / 12) * Math.PI * 2;
                        const radius = 40 + Math.random() * 20;
                        this.vfx.spawnSparkle(
                            this.canvas.width / 2 + Math.cos(angle) * radius,
                            this.canvas.height / 2 - 20 + Math.sin(angle) * radius
                        );
                    }, j * 50);
                }

                this.emit('evolution', { newStage: i });
                break;
            }
        }
    }

    determinePersonality() {
        // Personality based on most-used tool
        const stats = this.pet.toolStats;
        let maxTool = null;
        let maxCount = 0;

        for (const [tool, count] of Object.entries(stats)) {
            if (count > maxCount) {
                maxCount = count;
                maxTool = tool;
            }
        }

        const personalities = {
            'Read': 'Scholar',
            'Write': 'Author',
            'Edit': 'Artisan',
            'Bash': 'Engineer',
            'Grep': 'Detective',
            'Task': 'Commander',
            'WebFetch': 'Explorer',
            'WebSearch': 'Researcher'
        };

        this.pet.personality = personalities[maxTool] || 'Sage';
    }

    revive() {
        if (!this.pet.isDead) return;

        this.pet.isDead = false;
        this.pet.hunger = 50;
        this.pet.happiness = 50;
        this.pet.energy = 100;
        this.pet.mood = 'content';
        // Keep age and evolution, but reset some progress
        this.pet.totalTasksFed = Math.floor(this.pet.totalTasksFed * 0.8);

        // Revival sound and effects!
        this.sounds.play('revive', { pitch: 1.0 });
        this.sounds.synthArpeggio('magic', {
            notes: [196, 262, 330, 392, 523],
            duration: 100
        });

        // Heavenly flash effect
        this.vfx.flash('#ffffff', 0.6, 500);

        // Sparkles rising up
        for (let i = 0; i < 8; i++) {
            setTimeout(() => {
                this.vfx.spawn('rise',
                    this.canvas.width / 2 + (Math.random() - 0.5) * 60,
                    this.canvas.height / 2 + 20
                );
            }, i * 80);
        }

        this.emit('revive');
        this.savePet();
    }

    rename(newName) {
        this.pet.name = newName.substring(0, 20);
        this.savePet();
    }

    // Event system
    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }

    emit(event, data = {}) {
        if (this.callbacks[event]) {
            this.callbacks[event].forEach(cb => cb(data));
        }
    }

    // Get evolution name
    getEvolutionName() {
        const names = ['Egg', 'Baby', 'Child', 'Teen', 'Adult', 'Elder'];
        return names[this.pet.evolution] || 'Unknown';
    }

    // Get form name (personality + evolution)
    getFormName() {
        if (this.pet.evolution < 2) return this.getEvolutionName();
        return `${this.pet.personality || 'Sage'} ${this.getEvolutionName()}`;
    }

    // Animation update
    update(deltaTime) {
        this.animationTimer += deltaTime;
        if (this.animationTimer > 200) {
            this.frame = (this.frame + 1) % 4;
            this.animationTimer = 0;
        }

        // Update visual effects
        this.vfx.update(deltaTime);
    }

    // Render the pet
    render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Apply screen shake from VFX
        ctx.save();
        if (this.vfx.screenShake && this.vfx.screenShake.intensity > 0) {
            const shakeX = (Math.random() - 0.5) * this.vfx.screenShake.intensity;
            const shakeY = (Math.random() - 0.5) * this.vfx.screenShake.intensity;
            ctx.translate(shakeX, shakeY);
        }

        // Clear with LCD-style background
        ctx.fillStyle = '#9bbc0f';  // Classic Game Boy green
        ctx.fillRect(0, 0, width, height);

        // Draw pet
        this.drawPet(width / 2, height / 2 - 20);

        // Render visual effects (particles)
        this.vfx.render(ctx);

        // Draw stats bars at bottom
        this.drawStats();

        // Draw status text
        this.drawStatus();

        ctx.restore();

        // Apply screen flash overlay
        if (this.vfx.screenFlash && this.vfx.screenFlash.alpha > 0) {
            ctx.fillStyle = this.vfx.screenFlash.color;
            ctx.globalAlpha = this.vfx.screenFlash.alpha;
            ctx.fillRect(0, 0, width, height);
            ctx.globalAlpha = 1;
        }
    }

    drawPet(x, y) {
        const ctx = this.ctx;
        const { evolution, mood, isDead } = this.pet;

        // Pet size based on evolution
        const sizes = [20, 30, 40, 50, 60, 70];
        const size = sizes[evolution] || 40;

        ctx.save();

        if (isDead) {
            // Dead pet - ghost
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#306230';
            this.drawGhost(x, y, size);
        } else {
            // Living pet
            ctx.fillStyle = '#0f380f';  // Dark LCD green

            switch (mood) {
                case 'sleeping':
                    this.drawSleepingPet(x, y, size);
                    break;
                case 'eating':
                    this.drawEatingPet(x, y, size);
                    break;
                case 'celebrating':
                    this.drawCelebratingPet(x, y, size);
                    break;
                case 'sad':
                case 'hungry':
                    this.drawSadPet(x, y, size);
                    break;
                case 'ecstatic':
                    this.drawEcstaticPet(x, y, size);
                    break;
                default:
                    this.drawHappyPet(x, y, size);
            }
        }

        ctx.restore();
    }

    // Simple pixel art pet shapes
    drawHappyPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;
        const bounce = Math.sin(this.frame * Math.PI / 2) * 2;

        // Body
        ctx.fillRect(x - 3 * s, y - 4 * s + bounce, 6 * s, 5 * s);

        // Head
        ctx.fillRect(x - 4 * s, y - 8 * s + bounce, 8 * s, 4 * s);

        // Eyes
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s, y - 7 * s + bounce, s, s);
        ctx.fillRect(x + s, y - 7 * s + bounce, s, s);

        // Smile
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(x - s, y - 5 * s + bounce, 2 * s, s);

        // Feet
        ctx.fillRect(x - 3 * s, y + s + bounce, 2 * s, s);
        ctx.fillRect(x + s, y + s + bounce, 2 * s, s);
    }

    drawSadPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;

        // Body (droopy)
        ctx.fillRect(x - 3 * s, y - 3 * s, 6 * s, 5 * s);

        // Head (lowered)
        ctx.fillRect(x - 4 * s, y - 6 * s, 8 * s, 4 * s);

        // Eyes (sad)
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s, y - 5 * s, s, s);
        ctx.fillRect(x + s, y - 5 * s, s, s);

        // Frown
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(x - s, y - 3 * s, 2 * s, s);

        // Tear
        if (this.frame % 2 === 0) {
            ctx.fillRect(x + 2 * s, y - 4 * s, s, 2 * s);
        }
    }

    drawSleepingPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;

        // Body (lying down)
        ctx.fillRect(x - 4 * s, y - 2 * s, 8 * s, 3 * s);

        // Head
        ctx.fillRect(x - 5 * s, y - 4 * s, 4 * s, 3 * s);

        // Closed eyes
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 4 * s, y - 3 * s, 2 * s, s);

        // Z's
        ctx.fillStyle = '#0f380f';
        const zOffset = (this.frame % 4) * s;
        ctx.font = `${s * 2}px monospace`;
        ctx.fillText('z', x + 3 * s, y - 5 * s - zOffset);
        ctx.fillText('Z', x + 5 * s, y - 7 * s - zOffset);
    }

    drawEatingPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;
        const chomp = this.frame % 2 === 0 ? 0 : s;

        // Body
        ctx.fillRect(x - 3 * s, y - 4 * s, 6 * s, 5 * s);

        // Head (mouth open)
        ctx.fillRect(x - 4 * s, y - 8 * s, 8 * s, 4 * s + chomp);

        // Eyes (happy)
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s, y - 7 * s, s, s);
        ctx.fillRect(x + s, y - 7 * s, s, s);

        // Food particle
        if (this.frame % 2 === 0) {
            ctx.fillStyle = '#0f380f';
            ctx.fillRect(x, y - 4 * s, s, s);
        }
    }

    drawCelebratingPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;
        const jump = Math.abs(Math.sin(this.frame * Math.PI / 2)) * 4 * s;

        // Body (jumping)
        ctx.fillRect(x - 3 * s, y - 4 * s - jump, 6 * s, 5 * s);

        // Head
        ctx.fillRect(x - 4 * s, y - 8 * s - jump, 8 * s, 4 * s);

        // Star eyes
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s, y - 7 * s - jump, s, s);
        ctx.fillRect(x + s, y - 7 * s - jump, s, s);

        // Big smile
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(x - 2 * s, y - 5 * s - jump, 4 * s, s);

        // Arms up
        ctx.fillRect(x - 5 * s, y - 7 * s - jump, 2 * s, s);
        ctx.fillRect(x + 3 * s, y - 7 * s - jump, 2 * s, s);

        // Sparkles
        ctx.fillRect(x - 6 * s, y - 10 * s - jump, s, s);
        ctx.fillRect(x + 5 * s, y - 9 * s - jump, s, s);
    }

    drawEcstaticPet(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;
        const wiggle = Math.sin(this.frame * Math.PI) * s;

        // Body
        ctx.fillRect(x - 3 * s + wiggle, y - 4 * s, 6 * s, 5 * s);

        // Head
        ctx.fillRect(x - 4 * s + wiggle, y - 8 * s, 8 * s, 4 * s);

        // Heart eyes
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s + wiggle, y - 7 * s, s, s);
        ctx.fillRect(x + s + wiggle, y - 7 * s, s, s);

        // Big grin
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(x - 2 * s + wiggle, y - 5 * s, 4 * s, s);
        ctx.fillRect(x - 3 * s + wiggle, y - 6 * s, s, s);
        ctx.fillRect(x + 2 * s + wiggle, y - 6 * s, s, s);
    }

    drawGhost(x, y, size) {
        const ctx = this.ctx;
        const s = size / 10;
        const float = Math.sin(this.frame * Math.PI / 2) * 3;

        // Ghost body
        ctx.fillRect(x - 3 * s, y - 6 * s + float, 6 * s, 6 * s);

        // Ghost bottom (wavy)
        ctx.fillRect(x - 3 * s, y + float, 2 * s, 2 * s);
        ctx.fillRect(x + s, y + float, 2 * s, 2 * s);

        // Eyes
        ctx.fillStyle = '#9bbc0f';
        ctx.fillRect(x - 2 * s, y - 4 * s + float, s, 2 * s);
        ctx.fillRect(x + s, y - 4 * s + float, s, 2 * s);

        // Halo
        ctx.fillStyle = '#306230';
        ctx.fillRect(x - 2 * s, y - 8 * s + float, 4 * s, s);
    }

    drawStats() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const barWidth = 60;
        const barHeight = 8;
        const startY = height - 45;

        const stats = [
            { label: 'HUNGER', value: this.pet.hunger, color: '#0f380f' },
            { label: 'HAPPY', value: this.pet.happiness, color: '#0f380f' },
            { label: 'ENERGY', value: this.pet.energy, color: '#0f380f' }
        ];

        stats.forEach((stat, i) => {
            const y = startY + i * 12;

            // Label
            ctx.fillStyle = '#306230';
            ctx.font = '8px monospace';
            ctx.fillText(stat.label, 10, y + 7);

            // Bar background
            ctx.fillStyle = '#306230';
            ctx.fillRect(width - barWidth - 10, y, barWidth, barHeight);

            // Bar fill
            ctx.fillStyle = stat.color;
            ctx.fillRect(width - barWidth - 10, y, (stat.value / 100) * barWidth, barHeight);
        });
    }

    drawStatus() {
        const ctx = this.ctx;
        const width = this.canvas.width;

        ctx.fillStyle = '#0f380f';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';

        // Pet name
        ctx.fillText(this.pet.name, width / 2, 20);

        // Evolution stage
        ctx.font = '8px monospace';
        ctx.fillText(this.getFormName(), width / 2, 35);

        // Age
        ctx.fillStyle = '#306230';
        ctx.fillText(`Age: ${this.pet.age} days`, width / 2, 50);

        if (this.pet.isDead) {
            ctx.fillStyle = '#0f380f';
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.fillText('GAME OVER', width / 2, 100);
            ctx.font = '8px monospace';
            ctx.fillText('Click to revive', width / 2, 120);
        }

        ctx.textAlign = 'left';
    }
}
