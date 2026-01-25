// HybridAudioSystem - Universal audio system for Agent Arcade
// Combines audio samples, Web Audio synthesis, ambient loops, and speech synthesis
// Used by all games to provide rich audio experiences with graceful fallbacks

export class HybridAudioSystem {
    constructor(options = {}) {
        this.enabled = true;
        this.masterVolume = options.volume || 0.7;
        this.theme = options.theme || 'default'; // retro, military, scifi, medical, nature
        this.context = null;
        this.masterGain = null;

        // Audio sample buffers
        this.samples = {};
        this.samplesLoaded = false;
        this.samplePaths = options.samples || {};

        // Reverb
        this.convolver = null;
        this.reverbGain = null;
        this.dryGain = null;
        this.reverbAmount = options.reverb || 0.3;

        // Ambient/background loops
        this.ambientTracks = options.ambientTracks || {};
        this.currentAmbient = null;
        this.ambientSource = null;
        this.ambientGain = null;
        this.ambientBuffer = null;

        // Speech synthesis
        this.speechEnabled = options.enableSpeech !== false;
        this.voiceProfile = options.voiceProfile || { pitch: 1.0, rate: 1.0 };
        this.speechQueue = [];
        this.isSpeaking = false;

        // Looping sound state
        this.loopingSounds = new Map();

        // Active one-shot sounds
        this.activeSounds = new Set();

        // Window focus handling
        this.windowFocused = true;
        this.wasAmbientPlaying = false;

        // Sound mode: 'full' | 'minimal' | 'mute'
        this.soundMode = 'full';

        // Theme-specific synthesizers
        this.synthPresets = this.getThemeSynthPresets();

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
            this.dryGain.gain.value = 1 - this.reverbAmount;
            this.dryGain.connect(this.masterGain);

            this.reverbGain = this.context.createGain();
            this.reverbGain.gain.value = this.reverbAmount;
            this.reverbGain.connect(this.masterGain);

            // Convolver for reverb
            this.convolver = this.context.createConvolver();
            this.convolver.connect(this.reverbGain);

            // Generate synthetic reverb
            this.generateReverbImpulse();

            // Load samples in background
            this.loadSamples();

        } catch (e) {
            console.warn('Web Audio API not supported:', e);
            this.enabled = false;
        }
    }

    getThemeSynthPresets() {
        const presets = {
            default: {
                beep: { type: 'sine', freq: 800, duration: 0.1, decay: 0.1 },
                hit: { type: 'square', freq: 200, duration: 0.15, decay: 0.15, noise: true },
                success: { type: 'sine', freqs: [523, 659, 784], duration: 0.3 },
                error: { type: 'sawtooth', freq: 150, duration: 0.4, wobble: true },
                levelUp: { type: 'sine', freqs: [523, 659, 784, 1047], duration: 0.5 }
            },
            retro: {
                beep: { type: 'square', freq: 440, duration: 0.05, decay: 0.05 },
                hit: { type: 'square', freq: 100, duration: 0.1, decay: 0.1 },
                eat: { type: 'square', freqs: [200, 250, 300], duration: 0.1 },
                happy: { type: 'square', freqs: [523, 659, 784], duration: 0.15 },
                sad: { type: 'square', freqs: [294, 262, 220], duration: 0.2 },
                evolve: { type: 'square', freqs: [262, 330, 392, 523, 659, 784], duration: 0.6 },
                death: { type: 'square', freqs: [440, 392, 349, 294, 262], duration: 0.8 },
                success: { type: 'square', freqs: [523, 659, 784, 1047], duration: 0.4 },
                error: { type: 'square', freqs: [200, 150, 100], duration: 0.3 },
                levelup: { type: 'square', freqs: [392, 494, 587, 784, 988], duration: 0.5 },
                revive: { type: 'square', freqs: [262, 330, 392, 494, 587, 784], duration: 0.7 }
            },
            military: {
                beep: { type: 'sine', freq: 1000, duration: 0.08, decay: 0.05 },
                alarm: { type: 'sawtooth', freq: 800, duration: 0.5, wobble: true, wobbleSpeed: 8 },
                radio: { type: 'sine', freq: 600, duration: 0.02, decay: 0.01 },
                explosion: { noise: true, duration: 0.5, lowpass: 400 },
                gunshot: { noise: true, duration: 0.1, highpass: 1000 }
            },
            scifi: {
                beep: { type: 'sine', freq: 1200, duration: 0.1, decay: 0.1 },
                warp: { type: 'sine', freqStart: 100, freqEnd: 2000, duration: 1.5 },
                shield: { type: 'sine', freq: 300, duration: 0.3, wobble: true, wobbleSpeed: 20 },
                engine: { noise: true, duration: 2.0, lowpass: 200, loop: true },
                alert: { type: 'sawtooth', freq: 600, duration: 0.3, wobble: true }
            },
            medical: {
                beep: { type: 'sine', freq: 880, duration: 0.15, decay: 0.1 },
                flatline: { type: 'sine', freq: 440, duration: 2.0 },
                heartbeat: { type: 'sine', freqs: [80, 60], duration: 0.3 },
                cure: { type: 'sine', freqs: [523, 659, 784], duration: 0.3 },
                alarm: { type: 'square', freq: 600, duration: 0.2, wobble: true }
            },
            nature: {
                bubble: { type: 'sine', freqStart: 800, freqEnd: 1200, duration: 0.2 },
                splash: { noise: true, duration: 0.3, highpass: 500 },
                chirp: { type: 'sine', freqs: [1000, 1200, 1400], duration: 0.1 },
                wind: { noise: true, duration: 1.0, lowpass: 400, loop: true }
            },
            arcade: {
                shoot: { type: 'square', freqStart: 1000, freqEnd: 100, duration: 0.1 },
                hit: { type: 'square', freq: 150, duration: 0.1, noise: true },
                powerup: { type: 'square', freqs: [523, 659, 784, 1047], duration: 0.3 },
                death: { noise: true, duration: 0.5, lowpass: 300 },
                coin: { type: 'square', freqs: [988, 1319], duration: 0.1 }
            }
        };

        return presets[this.theme] || presets.default;
    }

    async loadSamples() {
        const loadPromises = Object.entries(this.samplePaths).map(async ([name, path]) => {
            try {
                const response = await fetch(path);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const arrayBuffer = await response.arrayBuffer();
                this.samples[name] = await this.context.decodeAudioData(arrayBuffer);
            } catch (e) {
                // Sample not found - will use synthesis fallback
                this.samples[name] = null;
            }
        });

        await Promise.all(loadPromises);
        this.samplesLoaded = true;
    }

    generateReverbImpulse() {
        const duration = 2.0;
        const sampleRate = this.context.sampleRate;
        const length = sampleRate * duration;
        const impulse = this.context.createBuffer(2, length, sampleRate);

        for (let channel = 0; channel < 2; channel++) {
            const data = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                const t = i / sampleRate;
                const decay = Math.exp(-t * 3);
                data[i] = (Math.random() * 2 - 1) * decay * 0.4;
            }
        }

        this.convolver.buffer = impulse;
    }

    setupFocusHandlers() {
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.onWindowBlur();
            } else {
                this.onWindowFocus();
            }
        });

        window.addEventListener('blur', () => this.onWindowBlur());
        window.addEventListener('focus', () => this.onWindowFocus());
    }

    onWindowBlur() {
        if (!this.context) return;
        this.windowFocused = false;
        this.wasAmbientPlaying = !!this.ambientSource;

        // Stop all looping sounds
        this.stopAmbient();
        this.stopAllLoops();

        if (this.context.state === 'running') {
            this.context.suspend();
        }
    }

    onWindowFocus() {
        if (!this.context) return;
        this.windowFocused = true;

        if (this.context.state === 'suspended') {
            this.context.resume().then(() => {
                if (this.wasAmbientPlaying && this.enabled && this.currentAmbient) {
                    this.playAmbient(this.currentAmbient);
                }
            });
        }
    }

    resume() {
        if (this.context && this.context.state === 'suspended') {
            this.context.resume();
        }
    }

    // Sound mode management
    setSoundMode(mode) {
        this.soundMode = mode;
        if (mode === 'mute') {
            this.masterGain.gain.value = 0;
            this.stopAmbient();
            this.stopAllLoops();
        } else {
            this.masterGain.gain.value = this.masterVolume;
        }
    }

    shouldPlay(type = 'normal') {
        if (this.soundMode === 'mute') return false;
        if (this.soundMode === 'minimal') {
            const importantTypes = ['levelUp', 'gameOver', 'achievement', 'error', 'evolve', 'death'];
            return importantTypes.includes(type);
        }
        return true;
    }

    toggle() {
        this.enabled = !this.enabled;
        if (this.masterGain) {
            this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;
        }
        if (!this.enabled) {
            this.stopAmbient();
            this.stopAllLoops();
        }
    }

    // Play a sound - tries sample first, falls back to synthesis
    play(name, options = {}) {
        if (!this.enabled || !this.context || !this.windowFocused) return;
        if (!this.shouldPlay(name)) return;

        this.resume();

        // Try to play sample if available
        if (this.samples[name]) {
            this.playSample(name, options);
        } else {
            // Fall back to synthesis
            this.synthesize(name, options);
        }
    }

    playSample(name, options = {}) {
        const buffer = this.samples[name];
        if (!buffer) return;

        const source = this.context.createBufferSource();
        source.buffer = buffer;

        const gain = this.context.createGain();
        gain.gain.value = options.volume || 1.0;

        // Optional pitch shift
        if (options.pitch) {
            source.playbackRate.value = options.pitch;
        }

        source.connect(gain);
        gain.connect(this.dryGain);
        if (this.reverbAmount > 0) {
            gain.connect(this.convolver);
        }

        source.start();
        this.activeSounds.add(source);
        source.onended = () => this.activeSounds.delete(source);
    }

    // Synthesize a sound based on theme presets
    synthesize(name, options = {}) {
        const preset = this.synthPresets[name];
        if (!preset) {
            // Generate a default beep
            this.synthBeep(options.freq || 440, options.duration || 0.1);
            return;
        }

        if (preset.noise) {
            this.synthNoise(preset, options);
        } else if (preset.freqs) {
            this.synthArpeggio(preset, options);
        } else if (preset.freqStart && preset.freqEnd) {
            this.synthSweep(preset, options);
        } else {
            this.synthTone(preset, options);
        }
    }

    synthBeep(freq, duration) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();

        osc.type = 'sine';
        osc.frequency.value = freq;

        gain.gain.setValueAtTime(0.3, this.context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.dryGain);

        osc.start();
        osc.stop(this.context.currentTime + duration);
    }

    synthTone(preset, options = {}) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();

        osc.type = preset.type || 'sine';
        osc.frequency.value = options.freq || preset.freq || 440;

        const duration = options.duration || preset.duration || 0.2;
        const decay = preset.decay || duration;
        const volume = options.volume || 0.3;

        gain.gain.setValueAtTime(volume, this.context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + decay);

        // Optional wobble/vibrato
        if (preset.wobble) {
            const lfo = this.context.createOscillator();
            const lfoGain = this.context.createGain();
            lfo.frequency.value = preset.wobbleSpeed || 5;
            lfoGain.gain.value = 50;
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);
            lfo.start();
            lfo.stop(this.context.currentTime + duration);
        }

        osc.connect(gain);
        gain.connect(this.dryGain);

        osc.start();
        osc.stop(this.context.currentTime + duration);
    }

    synthArpeggio(preset, options = {}) {
        const freqs = preset.freqs;
        const duration = (options.duration || preset.duration || 0.3) / freqs.length;

        freqs.forEach((freq, i) => {
            setTimeout(() => {
                const osc = this.context.createOscillator();
                const gain = this.context.createGain();

                osc.type = preset.type || 'sine';
                osc.frequency.value = freq;

                gain.gain.setValueAtTime(0.25, this.context.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration * 0.9);

                osc.connect(gain);
                gain.connect(this.dryGain);

                osc.start();
                osc.stop(this.context.currentTime + duration);
            }, i * duration * 1000);
        });
    }

    synthSweep(preset, options = {}) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();

        osc.type = preset.type || 'sine';
        const duration = options.duration || preset.duration || 0.5;

        osc.frequency.setValueAtTime(preset.freqStart, this.context.currentTime);
        osc.frequency.exponentialRampToValueAtTime(preset.freqEnd, this.context.currentTime + duration);

        gain.gain.setValueAtTime(0.3, this.context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.dryGain);

        osc.start();
        osc.stop(this.context.currentTime + duration);
    }

    synthNoise(preset, options = {}) {
        const duration = options.duration || preset.duration || 0.3;
        const bufferSize = this.context.sampleRate * duration;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const source = this.context.createBufferSource();
        source.buffer = buffer;

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(options.volume || 0.3, this.context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);

        let output = source;

        // Optional filters
        if (preset.lowpass) {
            const filter = this.context.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = preset.lowpass;
            output.connect(filter);
            output = filter;
        }

        if (preset.highpass) {
            const filter = this.context.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = preset.highpass;
            output.connect(filter);
            output = filter;
        }

        output.connect(gain);
        gain.connect(this.dryGain);

        source.start();
        source.stop(this.context.currentTime + duration);
    }

    // Ambient/background music
    async playAmbient(trackName, volume = 0.4) {
        if (!this.enabled || !this.context) return;
        this.resume();

        this.currentAmbient = trackName;

        // Stop current ambient
        this.stopAmbient();

        // Try to load and play sample
        const trackConfig = this.ambientTracks[trackName];
        if (trackConfig && trackConfig.path) {
            try {
                const response = await fetch(trackConfig.path);
                if (response.ok) {
                    const arrayBuffer = await response.arrayBuffer();
                    this.ambientBuffer = await this.context.decodeAudioData(arrayBuffer);
                    this.startAmbientLoop(trackConfig.volume || volume);
                    return;
                }
            } catch (e) {
                // Fall back to synthesis
            }
        }

        // Synthesize ambient based on theme
        this.synthAmbient(trackName, volume);
    }

    startAmbientLoop(volume) {
        if (!this.ambientBuffer || !this.context) return;

        this.ambientSource = this.context.createBufferSource();
        this.ambientSource.buffer = this.ambientBuffer;
        this.ambientSource.loop = true;

        this.ambientGain = this.context.createGain();
        this.ambientGain.gain.value = volume;

        this.ambientSource.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);

        this.ambientSource.start();
    }

    synthAmbient(name, volume) {
        // Create a simple themed ambient drone
        const themes = {
            'chiptune': { type: 'square', freq: 110, lfoFreq: 0.5, volume: 0.1 },
            'lullaby': { type: 'sine', freq: 220, lfoFreq: 0.2, volume: 0.08 },
            'engine': { noise: true, lowpass: 150, volume: 0.15 },
            'hum': { type: 'sine', freq: 60, volume: 0.1 },
            'nature': { noise: true, lowpass: 400, volume: 0.05 },
            'space': { type: 'sine', freq: 55, lfoFreq: 0.1, volume: 0.08 }
        };

        const config = themes[name] || themes['hum'];
        // Ambient synthesis is continuous - handled differently
        // For now, just play a short repeating pattern
    }

    crossfadeAmbient(newTrack, durationMs = 2000) {
        const currentGain = this.ambientGain;
        const fadeTime = durationMs / 1000;

        if (currentGain) {
            currentGain.gain.linearRampToValueAtTime(0, this.context.currentTime + fadeTime);
            setTimeout(() => {
                this.stopAmbient();
                this.playAmbient(newTrack);
            }, durationMs);
        } else {
            this.playAmbient(newTrack);
        }
    }

    stopAmbient() {
        if (this.ambientSource) {
            try {
                this.ambientSource.stop();
            } catch (e) { /* already stopped */ }
            this.ambientSource = null;
        }
        if (this.ambientGain) {
            this.ambientGain.disconnect();
            this.ambientGain = null;
        }
    }

    // Looping sounds management
    startLoop(name, options = {}) {
        if (!this.enabled || !this.context || this.loopingSounds.has(name)) return;
        this.resume();

        // Create oscillator or noise for continuous loop
        const preset = this.synthPresets[name];
        if (!preset || !preset.loop) return;

        const nodes = {};

        if (preset.noise) {
            // Create noise loop
            const bufferSize = this.context.sampleRate * 2;
            const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            nodes.source = this.context.createBufferSource();
            nodes.source.buffer = buffer;
            nodes.source.loop = true;

            nodes.gain = this.context.createGain();
            nodes.gain.gain.value = options.volume || preset.volume || 0.2;

            let output = nodes.source;
            if (preset.lowpass) {
                nodes.filter = this.context.createBiquadFilter();
                nodes.filter.type = 'lowpass';
                nodes.filter.frequency.value = preset.lowpass;
                output.connect(nodes.filter);
                output = nodes.filter;
            }

            output.connect(nodes.gain);
            nodes.gain.connect(this.masterGain);
            nodes.source.start();
        }

        this.loopingSounds.set(name, nodes);
    }

    stopLoop(name) {
        const nodes = this.loopingSounds.get(name);
        if (nodes) {
            if (nodes.source) {
                try { nodes.source.stop(); } catch (e) { }
            }
            if (nodes.gain) {
                nodes.gain.disconnect();
            }
            this.loopingSounds.delete(name);
        }
    }

    stopAllLoops() {
        for (const name of this.loopingSounds.keys()) {
            this.stopLoop(name);
        }
    }

    // Speech synthesis with optional radio effect
    speak(text, options = {}) {
        if (!this.speechEnabled || !this.enabled) return;
        if (!this.shouldPlay('speech')) return;
        if (!window.speechSynthesis) return;

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = options.pitch || this.voiceProfile.pitch;
        utterance.rate = options.rate || this.voiceProfile.rate;
        utterance.volume = options.volume || 0.8;

        // Queue speech
        this.speechQueue.push(utterance);
        this.processSpeechQueue();
    }

    processSpeechQueue() {
        if (this.isSpeaking || this.speechQueue.length === 0) return;

        this.isSpeaking = true;
        const utterance = this.speechQueue.shift();

        utterance.onend = () => {
            this.isSpeaking = false;
            setTimeout(() => this.processSpeechQueue(), 300);
        };

        utterance.onerror = () => {
            this.isSpeaking = false;
            this.processSpeechQueue();
        };

        window.speechSynthesis.speak(utterance);
    }

    // Quick access methods for common sounds
    playClick() { this.play('beep', { volume: 0.2 }); }
    playError() { this.play('error'); }
    playSuccess() { this.play('success'); }
    playHit() { this.play('hit'); }
    playLevelUp() { this.play('levelUp'); }

    // Cleanup
    destroy() {
        this.stopAmbient();
        this.stopAllLoops();
        if (this.context) {
            this.context.close();
        }
    }
}
