// GhostRider - Hybrid Sound System
// Real audio samples + synthesis fallback + convolution reverb

export class SoundSystem {
    constructor() {
        this.enabled = true;
        this.masterVolume = 0.7;
        this.context = null;
        this.masterGain = null;

        // Audio sample buffers
        this.samples = {};
        this.samplesLoaded = false;
        this.samplePaths = {
            'gatling-burst': 'src/ghostrider/audio/gatling-burst.mp3',
            'bofors-fire': 'src/ghostrider/audio/bofors-fire.mp3',
            'howitzer-fire': 'src/ghostrider/audio/howitzer-fire.mp3',
            'explosion-small': 'src/ghostrider/audio/explosion-small.mp3',
            'explosion-medium': 'src/ghostrider/audio/explosion-medium.mp3',
            'explosion-large': 'src/ghostrider/audio/explosion-large.mp3',
            'aircraft-ambient': 'src/ghostrider/audio/aircraft-ambient.mp3',
            'reverb-impulse': 'src/ghostrider/audio/reverb-impulse.mp3'
        };

        // Reverb convolver
        this.convolver = null;
        this.reverbGain = null;
        this.dryGain = null;

        // Gatling state
        this.gatlingSource = null;
        this.gatlingGain = null;
        this.gatlingActive = false;
        this.gatlingStartTime = 0;

        // Ambient state
        this.ambientSource = null;
        this.ambientGain = null;

        // Active one-shot sounds for cleanup
        this.activeSounds = new Set();

        // Track if window is focused to prevent audio loops getting stuck
        this.windowFocused = true;
        this.wasGatlingActive = false;
        this.wasAmbientActive = false;

        this.init();
        this.setupFocusHandlers();
    }

    async init() {
        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();

            // Master gain
            this.masterGain = this.context.createGain();
            this.masterGain.gain.value = this.masterVolume;
            this.masterGain.connect(this.context.destination);

            // Dry/wet mix for reverb
            this.dryGain = this.context.createGain();
            this.dryGain.gain.value = 0.7;
            this.dryGain.connect(this.masterGain);

            this.reverbGain = this.context.createGain();
            this.reverbGain.gain.value = 0.4;
            this.reverbGain.connect(this.masterGain);

            // Create convolver for reverb
            this.convolver = this.context.createConvolver();
            this.convolver.connect(this.reverbGain);

            // Load samples in background
            this.loadSamples();

            // Generate synthetic reverb impulse if no file
            this.generateReverbImpulse();

        } catch (e) {
            console.warn('Web Audio API not supported:', e);
            this.enabled = false;
        }
    }

    async loadSamples() {
        const loadPromises = Object.entries(this.samplePaths).map(async ([name, path]) => {
            try {
                const response = await fetch(path);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const arrayBuffer = await response.arrayBuffer();
                this.samples[name] = await this.context.decodeAudioData(arrayBuffer);
                console.log(`Loaded audio sample: ${name}`);
            } catch (e) {
                // Sample not found - will use synthesis fallback
                console.log(`Audio sample not found (using synthesis): ${name}`);
                this.samples[name] = null;
            }
        });

        await Promise.all(loadPromises);
        this.samplesLoaded = true;

        // Apply loaded reverb impulse if available
        if (this.samples['reverb-impulse']) {
            this.convolver.buffer = this.samples['reverb-impulse'];
        }
    }

    // Generate synthetic reverb impulse response
    generateReverbImpulse() {
        const duration = 2.5;
        const sampleRate = this.context.sampleRate;
        const length = sampleRate * duration;
        const impulse = this.context.createBuffer(2, length, sampleRate);

        for (let channel = 0; channel < 2; channel++) {
            const data = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                // Exponential decay with some diffusion
                const t = i / sampleRate;
                const decay = Math.exp(-t * 2.5);
                // Add some early reflections
                const earlyReflection = i < sampleRate * 0.1 ?
                    Math.random() * 0.3 * Math.exp(-t * 15) : 0;
                data[i] = (Math.random() * 2 - 1) * decay * 0.5 + earlyReflection;
            }
        }

        // Only use synthetic if no real impulse loaded
        if (!this.samples['reverb-impulse']) {
            this.convolver.buffer = impulse;
        }
    }

    // Handle window focus/blur to prevent audio loops getting stuck
    setupFocusHandlers() {
        // Visibility change (tab switch)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.onWindowBlur();
            } else {
                this.onWindowFocus();
            }
        });

        // Window blur/focus (alt-tab, clicking outside)
        window.addEventListener('blur', () => this.onWindowBlur());
        window.addEventListener('focus', () => this.onWindowFocus());
    }

    onWindowBlur() {
        if (!this.context) return;

        this.windowFocused = false;

        // Remember what was playing
        this.wasGatlingActive = this.gatlingActive;
        this.wasAmbientActive = !!this.ambientSource;

        // Stop all looping sounds to prevent stuck audio
        this.stopGatlingBrrrt();
        this.stopAmbient();

        // Suspend the audio context to fully stop processing
        if (this.context.state === 'running') {
            this.context.suspend();
        }
    }

    onWindowFocus() {
        if (!this.context) return;

        this.windowFocused = true;

        // Resume audio context
        if (this.context.state === 'suspended') {
            this.context.resume().then(() => {
                // Restart ambient if it was playing (gatling is handled by game state)
                if (this.wasAmbientActive && this.enabled) {
                    this.startAmbient();
                }
            });
        }
    }

    resume() {
        if (this.context && this.context.state === 'suspended') {
            this.context.resume();
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        if (this.masterGain) {
            this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;
        }
        if (!this.enabled) {
            this.stopGatlingBrrrt();
            this.stopAmbient();
        }
        return this.enabled;
    }

    setVolume(vol) {
        this.masterVolume = Math.max(0, Math.min(1, vol));
        if (this.masterGain && this.enabled) {
            this.masterGain.gain.value = this.masterVolume;
        }
    }

    // Set reverb mix (0 = dry, 1 = full reverb)
    setReverbMix(mix) {
        if (this.dryGain && this.reverbGain) {
            this.dryGain.gain.value = 1 - mix * 0.5;
            this.reverbGain.gain.value = mix * 0.6;
        }
    }

    play(soundName, options = {}) {
        if (!this.enabled || !this.context) return;
        this.resume();

        const distance = options.distance || 0; // 0-1, affects reverb

        switch (soundName) {
            case 'gatling':
                this.playGatling();
                break;
            case 'cannon':
                this.playBofors(distance);
                break;
            case 'howitzer':
                this.playHowitzer(distance);
                break;
            case 'hit_small':
                this.playExplosion('small', distance);
                break;
            case 'hit_medium':
                this.playExplosion('medium', distance);
                break;
            case 'hit_large':
                this.playExplosion('large', distance);
                break;
            case 'explosion':
                this.playExplosion('medium', distance);
                break;
            default:
                this.playClick();
        }
    }

    // ==================== GATLING GUN ====================
    // Continuous BRRRRT - uses sample if available, otherwise synthesis

    playGatling() {
        if (this.gatlingActive) return;
        this.startGatlingBrrrt();
    }

    startGatlingBrrrt() {
        if (!this.context) return;
        // Don't start looping sounds when window isn't focused
        if (!this.windowFocused) return;

        // If already active, don't restart
        if (this.gatlingActive) return;

        // Clean up any orphaned nodes from previous run before starting new one
        this.cleanupGatlingNodes();

        this.resume();

        this.gatlingActive = true;
        this.gatlingStartTime = this.context.currentTime;

        // Try to use sample
        if (this.samples['gatling-burst']) {
            this.startGatlingSample();
        } else {
            this.startGatlingSynthesis();
        }
    }

    startGatlingSample() {
        const now = this.context.currentTime;

        this.gatlingSource = this.context.createBufferSource();
        this.gatlingSource.buffer = this.samples['gatling-burst'];
        this.gatlingSource.loop = true;

        // Gain with spin-up
        this.gatlingGain = this.context.createGain();
        this.gatlingGain.gain.setValueAtTime(0.01, now);
        this.gatlingGain.gain.linearRampToValueAtTime(0.8, now + 0.2);

        // Add low-pass filter for distance effect
        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 8000;

        // Connect: source -> filter -> gain -> dry + reverb
        this.gatlingSource.connect(filter);
        filter.connect(this.gatlingGain);
        this.gatlingGain.connect(this.dryGain);
        this.gatlingGain.connect(this.convolver);

        // Add synthetic bass rumble layer
        this.gatlingRumble = this.context.createOscillator();
        this.gatlingRumble.type = 'sawtooth';
        this.gatlingRumble.frequency.value = 75;

        this.gatlingRumbleGain = this.context.createGain();
        this.gatlingRumbleGain.gain.setValueAtTime(0.01, now);
        this.gatlingRumbleGain.gain.linearRampToValueAtTime(0.15, now + 0.2);

        this.gatlingRumble.connect(this.gatlingRumbleGain);
        this.gatlingRumbleGain.connect(this.dryGain);

        this.gatlingSource.start(now);
        this.gatlingRumble.start(now);
    }

    startGatlingSynthesis() {
        const now = this.context.currentTime;

        // Create long noise buffer for continuous BRRRRT
        const duration = 2.0;
        const sampleRate = this.context.sampleRate;
        const bufferSize = sampleRate * duration;
        const buffer = this.context.createBuffer(2, bufferSize, sampleRate);

        // Generate "string of pearls" sound - rapid pulsing noise
        const roundsPerSecond = 70; // ~4200 RPM
        const samplesPerRound = sampleRate / roundsPerSecond;

        for (let channel = 0; channel < 2; channel++) {
            const data = buffer.getChannelData(channel);
            for (let i = 0; i < bufferSize; i++) {
                const roundPos = (i % samplesPerRound) / samplesPerRound;
                // Sharp attack, quick decay per round
                const envelope = Math.exp(-roundPos * 10) * 0.85 + 0.15;
                // Stereo variation
                const stereoOffset = channel === 0 ? 0 : Math.random() * 0.1;
                data[i] = (Math.random() * 2 - 1 + stereoOffset) * envelope;
            }
        }

        this.gatlingSource = this.context.createBufferSource();
        this.gatlingSource.buffer = buffer;
        this.gatlingSource.loop = true;

        // Bandpass filter for mechanical grinding
        const filter = this.context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        filter.Q.value = 1.5;

        // High shelf for presence
        const highShelf = this.context.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.value = 3000;
        highShelf.gain.value = 4;

        // Distortion for grit
        const distortion = this.context.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(15);

        // Gain with spin-up
        this.gatlingGain = this.context.createGain();
        this.gatlingGain.gain.setValueAtTime(0.01, now);
        this.gatlingGain.gain.linearRampToValueAtTime(0.55, now + 0.15);

        // Bass rumble
        this.gatlingRumble = this.context.createOscillator();
        this.gatlingRumble.type = 'sawtooth';
        this.gatlingRumble.frequency.value = 80;

        this.gatlingRumbleGain = this.context.createGain();
        this.gatlingRumbleGain.gain.setValueAtTime(0.01, now);
        this.gatlingRumbleGain.gain.linearRampToValueAtTime(0.2, now + 0.15);

        // Connect noise path
        this.gatlingSource.connect(filter);
        filter.connect(highShelf);
        highShelf.connect(distortion);
        distortion.connect(this.gatlingGain);
        this.gatlingGain.connect(this.dryGain);
        this.gatlingGain.connect(this.convolver);

        // Connect rumble
        this.gatlingRumble.connect(this.gatlingRumbleGain);
        this.gatlingRumbleGain.connect(this.dryGain);

        this.gatlingSource.start(now);
        this.gatlingRumble.start(now);
    }

    stopGatlingBrrrt() {
        // Always set inactive first to prevent restarts
        this.gatlingActive = false;

        if (!this.context) {
            this.cleanupGatlingNodes();
            return;
        }

        // Try graceful spin-down if context is running
        if (this.context.state === 'running') {
            const now = this.context.currentTime;

            if (this.gatlingGain) {
                try {
                    this.gatlingGain.gain.cancelScheduledValues(now);
                    this.gatlingGain.gain.linearRampToValueAtTime(0.01, now + 0.25);
                } catch(e) {}
            }
            if (this.gatlingRumbleGain) {
                try {
                    this.gatlingRumbleGain.gain.cancelScheduledValues(now);
                    this.gatlingRumbleGain.gain.linearRampToValueAtTime(0.01, now + 0.3);
                } catch(e) {}
            }
        }

        // Clean up nodes - immediate if context suspended, delayed otherwise
        const cleanupDelay = this.context.state === 'running' ? 350 : 0;
        setTimeout(() => this.cleanupGatlingNodes(), cleanupDelay);
    }

    cleanupGatlingNodes() {
        if (this.gatlingSource) {
            try { this.gatlingSource.stop(); } catch(e) {}
            try { this.gatlingSource.disconnect(); } catch(e) {}
            this.gatlingSource = null;
        }
        if (this.gatlingGain) {
            try { this.gatlingGain.disconnect(); } catch(e) {}
            this.gatlingGain = null;
        }
        if (this.gatlingRumble) {
            try { this.gatlingRumble.stop(); } catch(e) {}
            try { this.gatlingRumble.disconnect(); } catch(e) {}
            this.gatlingRumble = null;
        }
        if (this.gatlingRumbleGain) {
            try { this.gatlingRumbleGain.disconnect(); } catch(e) {}
            this.gatlingRumbleGain = null;
        }
    }

    // ==================== 40MM BOFORS ====================

    playBofors(distance = 0) {
        if (!this.context) return;

        if (this.samples['bofors-fire']) {
            this.playBoforsSample(distance);
        } else {
            this.playBoforsSynthesis(distance);
        }
    }

    playBoforsSample(distance) {
        const now = this.context.currentTime;

        const source = this.context.createBufferSource();
        source.buffer = this.samples['bofors-fire'];

        const gain = this.context.createGain();
        gain.gain.value = 0.75 * (1 - distance * 0.3);

        // Low-pass filter increases with distance
        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 8000 - distance * 4000;

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);

        // Layer with synthetic thump for extra bass
        this.addSyntheticThump(100, 0.4, 0.25);

        source.start(now);
        source.onended = () => {
            source.disconnect();
            filter.disconnect();
            gain.disconnect();
        };
    }

    playBoforsSynthesis(distance) {
        const now = this.context.currentTime;
        const duration = 0.35;

        // Main thump - low frequency
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);

        const gain = this.context.createGain();
        const vol = 0.75 * (1 - distance * 0.3);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // Noise burst for crack
        const bufferSize = this.context.sampleRate * 0.12;
        const buffer = this.context.createBuffer(2, bufferSize, this.context.sampleRate);

        for (let ch = 0; ch < 2; ch++) {
            const data = buffer.getChannelData(ch);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.12));
            }
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(0.5, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

        const filter = this.context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1500 - distance * 800;
        filter.Q.value = 1.2;

        // Connect
        osc.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.dryGain);
        noiseGain.connect(this.convolver);

        osc.start(now);
        osc.stop(now + duration);
        noise.start(now);
        noise.stop(now + 0.18);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            noise.disconnect();
            filter.disconnect();
            noiseGain.disconnect();
        };
    }

    // ==================== 105MM HOWITZER ====================

    playHowitzer(distance = 0) {
        if (!this.context) return;

        if (this.samples['howitzer-fire']) {
            this.playHowitzerSample(distance);
        } else {
            this.playHowitzerSynthesis(distance);
        }
    }

    playHowitzerSample(distance) {
        const now = this.context.currentTime;

        const source = this.context.createBufferSource();
        source.buffer = this.samples['howitzer-fire'];

        const gain = this.context.createGain();
        gain.gain.value = 0.9 * (1 - distance * 0.2);

        // Filter for distance
        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 10000 - distance * 5000;

        // Compressor for punch
        const compressor = this.context.createDynamicsCompressor();
        compressor.threshold.value = -20;
        compressor.knee.value = 10;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.002;
        compressor.release.value = 0.1;

        source.connect(filter);
        filter.connect(compressor);
        compressor.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);

        // Layer with synthetic sub-bass for chest thump
        this.addSyntheticThump(35, 0.7, 0.8);
        this.addSyntheticThump(55, 0.5, 0.6);

        source.start(now);
        source.onended = () => {
            source.disconnect();
            filter.disconnect();
            compressor.disconnect();
            gain.disconnect();
        };
    }

    playHowitzerSynthesis(distance) {
        const now = this.context.currentTime;
        const duration = 1.4;

        // Deep bass boom
        const osc1 = this.context.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(55, now);
        osc1.frequency.exponentialRampToValueAtTime(18, now + 0.6);

        const gain1 = this.context.createGain();
        const vol = 0.9 * (1 - distance * 0.2);
        gain1.gain.setValueAtTime(vol, now);
        gain1.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // Sub-bass layer
        const osc2 = this.context.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(28, now);
        osc2.frequency.exponentialRampToValueAtTime(12, now + duration);

        const gain2 = this.context.createGain();
        gain2.gain.setValueAtTime(0.65, now);
        gain2.gain.exponentialRampToValueAtTime(0.01, now + duration * 0.85);

        // Mid crack
        const osc3 = this.context.createOscillator();
        osc3.type = 'sawtooth';
        osc3.frequency.setValueAtTime(200, now);
        osc3.frequency.exponentialRampToValueAtTime(80, now + 0.2);

        const gain3 = this.context.createGain();
        gain3.gain.setValueAtTime(0.35, now);
        gain3.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

        // Noise burst for debris/crack
        const bufferSize = this.context.sampleRate * 0.3;
        const buffer = this.context.createBuffer(2, bufferSize, this.context.sampleRate);

        for (let ch = 0; ch < 2; ch++) {
            const data = buffer.getChannelData(ch);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.06));
            }
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(0.7, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        const noiseFilter = this.context.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = 900;
        noiseFilter.Q.value = 0.7;

        // Distortion
        const distortion = this.context.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(25);

        // Connect bass
        osc1.connect(gain1);
        gain1.connect(distortion);
        distortion.connect(this.dryGain);
        distortion.connect(this.convolver);

        osc2.connect(gain2);
        gain2.connect(this.dryGain);

        osc3.connect(gain3);
        gain3.connect(this.dryGain);
        gain3.connect(this.convolver);

        // Connect crack
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.dryGain);
        noiseGain.connect(this.convolver);

        // Start all
        osc1.start(now);
        osc1.stop(now + duration);
        osc2.start(now);
        osc2.stop(now + duration);
        osc3.start(now);
        osc3.stop(now + 0.25);
        noise.start(now);
        noise.stop(now + 0.35);

        osc1.onended = () => {
            osc1.disconnect();
            gain1.disconnect();
            osc2.disconnect();
            gain2.disconnect();
            osc3.disconnect();
            gain3.disconnect();
            noise.disconnect();
            noiseFilter.disconnect();
            noiseGain.disconnect();
            distortion.disconnect();
        };
    }

    // ==================== EXPLOSIONS ====================

    playExplosion(size = 'medium', distance = 0) {
        if (!this.context) return;

        const sampleName = `explosion-${size}`;

        if (this.samples[sampleName]) {
            this.playExplosionSample(sampleName, distance);
        } else {
            this.playExplosionSynthesis(size, distance);
        }
    }

    playExplosionSample(sampleName, distance) {
        const now = this.context.currentTime;

        const source = this.context.createBufferSource();
        source.buffer = this.samples[sampleName];

        // Slightly randomize playback rate for variation
        source.playbackRate.value = 0.9 + Math.random() * 0.2;

        const gain = this.context.createGain();
        gain.gain.value = 0.7 * (1 - distance * 0.4);

        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 8000 - distance * 5000;

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);

        source.start(now);
        source.onended = () => {
            source.disconnect();
            filter.disconnect();
            gain.disconnect();
        };
    }

    playExplosionSynthesis(size, distance) {
        const params = {
            small: { freq: 600, duration: 0.25, intensity: 0.35 },
            medium: { freq: 350, duration: 0.45, intensity: 0.55 },
            large: { freq: 150, duration: 0.8, intensity: 0.85 }
        }[size] || { freq: 350, duration: 0.45, intensity: 0.55 };

        const now = this.context.currentTime;
        const vol = params.intensity * (1 - distance * 0.4);

        // Bass thump
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(params.freq, now);
        osc.frequency.exponentialRampToValueAtTime(params.freq * 0.25, now + params.duration);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + params.duration);

        // Noise debris
        const bufferSize = this.context.sampleRate * params.duration * 0.6;
        const buffer = this.context.createBuffer(2, bufferSize, this.context.sampleRate);

        for (let ch = 0; ch < 2; ch++) {
            const data = buffer.getChannelData(ch);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.15));
            }
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(vol * 0.6, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + params.duration * 0.6);

        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2000 - distance * 1000;

        // Connect
        osc.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.dryGain);
        noiseGain.connect(this.convolver);

        osc.start(now);
        osc.stop(now + params.duration);
        noise.start(now);
        noise.stop(now + params.duration * 0.6);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            noise.disconnect();
            filter.disconnect();
            noiseGain.disconnect();
        };
    }

    // ==================== HELPER SOUNDS ====================

    // Add synthetic bass thump layer to samples
    addSyntheticThump(freq, volume, duration) {
        const now = this.context.currentTime;

        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + duration * 0.5);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        osc.connect(gain);
        gain.connect(this.dryGain);

        osc.start(now);
        osc.stop(now + duration);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    playClick() {
        if (!this.context) return;

        const now = this.context.currentTime;

        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 1000;

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.04);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    playWeaponSwitch() {
        if (!this.context) return;

        const now = this.context.currentTime;

        // Mechanical click
        const osc = this.context.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(450, now);
        osc.frequency.setValueAtTime(650, now + 0.025);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.setValueAtTime(0.08, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.07);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    playTargetLock() {
        if (!this.context) return;

        const now = this.context.currentTime;

        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(850, now);
        osc.frequency.linearRampToValueAtTime(1250, now + 0.12);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.setValueAtTime(0.22, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.18);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    // ==================== AMBIENT ====================

    startAmbient() {
        if (!this.context || this.ambientSource) return;
        // Don't start looping sounds when window isn't focused
        if (!this.windowFocused) return;

        if (this.samples['aircraft-ambient']) {
            this.startAmbientSample();
        } else {
            this.startAmbientSynthesis();
        }
    }

    startAmbientSample() {
        this.ambientSource = this.context.createBufferSource();
        this.ambientSource.buffer = this.samples['aircraft-ambient'];
        this.ambientSource.loop = true;

        this.ambientGain = this.context.createGain();
        this.ambientGain.gain.value = 0.15;

        this.ambientSource.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);

        this.ambientSource.start();
    }

    startAmbientSynthesis() {
        // Low frequency rumble
        this.ambientSource = this.context.createOscillator();
        this.ambientSource.type = 'sine';
        this.ambientSource.frequency.value = 42;

        // Modulation for variation
        const lfo = this.context.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.4;

        const lfoGain = this.context.createGain();
        lfoGain.gain.value = 4;

        lfo.connect(lfoGain);
        lfoGain.connect(this.ambientSource.frequency);

        // Secondary harmonic
        const osc2 = this.context.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 85;

        const osc2Gain = this.context.createGain();
        osc2Gain.gain.value = 0.03;

        this.ambientGain = this.context.createGain();
        this.ambientGain.gain.value = 0.07;

        this.ambientSource.connect(this.ambientGain);
        osc2.connect(osc2Gain);
        osc2Gain.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);

        this.ambientSource.start();
        lfo.start();
        osc2.start();

        // Store for cleanup
        this.ambientLfo = lfo;
        this.ambientOsc2 = osc2;
    }

    stopAmbient() {
        if (this.ambientSource) {
            try { this.ambientSource.stop(); } catch(e) {}
            try { this.ambientSource.disconnect(); } catch(e) {}
            this.ambientSource = null;
        }
        if (this.ambientGain) {
            try { this.ambientGain.disconnect(); } catch(e) {}
            this.ambientGain = null;
        }
        if (this.ambientLfo) {
            try { this.ambientLfo.stop(); } catch(e) {}
            try { this.ambientLfo.disconnect(); } catch(e) {}
            this.ambientLfo = null;
        }
        if (this.ambientOsc2) {
            try { this.ambientOsc2.stop(); } catch(e) {}
            try { this.ambientOsc2.disconnect(); } catch(e) {}
            this.ambientOsc2 = null;
        }
    }

    // Emergency stop all looping sounds - call if audio gets stuck
    stopAllLoops() {
        this.stopGatlingBrrrt();
        this.stopAmbient();
        this.gatlingActive = false;
        this.wasGatlingActive = false;
        this.wasAmbientActive = false;
    }

    // Sync gatling state with game state - call this from game update
    // Ensures audio state matches what the game expects
    syncGatlingState(shouldBeFiring) {
        if (shouldBeFiring && !this.gatlingActive && this.windowFocused) {
            // Game says firing but we're not - start
            this.startGatlingBrrrt();
        } else if (!shouldBeFiring && this.gatlingActive) {
            // Game says not firing but we are - stop
            this.stopGatlingBrrrt();
        } else if (!shouldBeFiring && (this.gatlingSource || this.gatlingGain || this.gatlingRumble)) {
            // Not supposed to be firing but we have orphaned nodes - clean up
            this.cleanupGatlingNodes();
        }
    }

    // ==================== UTILITIES ====================

    makeDistortionCurve(amount) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;

        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }

        return curve;
    }
}
