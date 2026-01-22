// Agent Tapper - Sound Manager (Web Audio API based)

export class SoundManager {
    constructor() {
        this.enabled = true;
        this.volume = 0.3;

        // Create audio context lazily (requires user interaction)
        this.audioContext = null;
        this.sounds = {};

        // Initialize on first user interaction
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;

        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
            this.generateSounds();
        } catch (e) {
            console.warn('Web Audio API not supported:', e);
            this.enabled = false;
        }
    }

    generateSounds() {
        // Generate all sound effects procedurally
        this.sounds = {
            serve: this.createServeSound(),
            catch: this.createCatchSound(),
            served: this.createServedSound(),
            fail: this.createFailSound(),
            drop: this.createDropSound(),
            move: this.createMoveSound(),
            gameOver: this.createGameOverSound(),
            levelUp: this.createLevelUpSound()
        };
    }

    createServeSound() {
        // Whoosh/slide sound for serving beer
        return () => {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(400, ctx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.15);

            gainNode.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.15);
        };
    }

    createCatchSound() {
        // Quick catch sound
        return () => {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'square';
            oscillator.frequency.setValueAtTime(600, ctx.currentTime);
            oscillator.frequency.setValueAtTime(800, ctx.currentTime + 0.05);

            gainNode.gain.setValueAtTime(this.volume * 0.3, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.1);
        };
    }

    createServedSound() {
        // Happy ding for successful service
        return () => {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
            oscillator.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
            oscillator.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5

            gainNode.gain.setValueAtTime(this.volume * 0.4, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.3);
        };
    }

    createFailSound() {
        // Sad/failure sound
        return () => {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(200, ctx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3);

            gainNode.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.3);
        };
    }

    createDropSound() {
        // Glass breaking/drop sound
        return () => {
            const ctx = this.audioContext;

            // Create noise burst
            const bufferSize = ctx.sampleRate * 0.2;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);

            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.1));
            }

            const source = ctx.createBufferSource();
            const gainNode = ctx.createGain();
            const filter = ctx.createBiquadFilter();

            source.buffer = buffer;
            source.connect(filter);
            filter.connect(gainNode);
            gainNode.connect(ctx.destination);

            filter.type = 'highpass';
            filter.frequency.setValueAtTime(2000, ctx.currentTime);

            gainNode.gain.setValueAtTime(this.volume * 0.6, ctx.currentTime);

            source.start(ctx.currentTime);
        };
    }

    createMoveSound() {
        // Quick movement sound
        return () => {
            const ctx = this.audioContext;
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(300, ctx.currentTime);
            oscillator.frequency.setValueAtTime(350, ctx.currentTime + 0.03);

            gainNode.gain.setValueAtTime(this.volume * 0.2, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);

            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.05);
        };
    }

    createGameOverSound() {
        // Dramatic game over
        return () => {
            const ctx = this.audioContext;

            [200, 180, 160, 140].forEach((freq, i) => {
                const oscillator = ctx.createOscillator();
                const gainNode = ctx.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(ctx.destination);

                oscillator.type = 'sawtooth';
                oscillator.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.2);

                gainNode.gain.setValueAtTime(this.volume * 0.4, ctx.currentTime + i * 0.2);
                gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.2 + 0.2);

                oscillator.start(ctx.currentTime + i * 0.2);
                oscillator.stop(ctx.currentTime + i * 0.2 + 0.2);
            });
        };
    }

    createLevelUpSound() {
        // Triumphant level up
        return () => {
            const ctx = this.audioContext;
            const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

            notes.forEach((freq, i) => {
                const oscillator = ctx.createOscillator();
                const gainNode = ctx.createGain();

                oscillator.connect(gainNode);
                gainNode.connect(ctx.destination);

                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);

                gainNode.gain.setValueAtTime(this.volume * 0.3, ctx.currentTime + i * 0.1);
                gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.1 + 0.15);

                oscillator.start(ctx.currentTime + i * 0.1);
                oscillator.stop(ctx.currentTime + i * 0.1 + 0.15);
            });
        };
    }

    play(soundName) {
        if (!this.enabled) return;

        // Initialize on first play (requires user interaction)
        if (!this.initialized) {
            this.init();
        }

        if (this.sounds[soundName]) {
            try {
                this.sounds[soundName]();
            } catch (e) {
                console.warn('Sound play error:', e);
            }
        }
    }

    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}
