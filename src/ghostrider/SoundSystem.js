// GhostRider - Sound System
// Synthesized audio for AC-130 weapons and effects

export class SoundSystem {
    constructor() {
        this.enabled = true;
        this.masterVolume = 0.6;
        this.context = null;
        this.masterGain = null;

        // Track active sounds for cleanup
        this.activeSounds = new Set();

        // Gatling spin state
        this.gatlingOscillator = null;
        this.gatlingGain = null;
        this.gatlingSpinning = false;
        this.gatlingActive = false;
        this.gatlingNoise = null;
        this.gatlingFilter = null;
        this.gatlingRumble = null;
        this.gatlingRumbleGain = null;
        this.gatlingMainGain = null;

        // Ambient drone
        this.ambientDrone = null;
        this.ambientGain = null;

        this.init();
    }

    init() {
        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.context.createGain();
            this.masterGain.gain.value = this.masterVolume;
            this.masterGain.connect(this.context.destination);
        } catch (e) {
            console.warn('Web Audio API not supported');
            this.enabled = false;
        }
    }

    // Resume audio context (required after user interaction)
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

    play(soundName) {
        if (!this.enabled || !this.context) return;
        this.resume();

        switch (soundName) {
            case 'gatling':
                this.playGatling();
                break;
            case 'cannon':
                this.playCannon();
                break;
            case 'howitzer':
                this.playHowitzer();
                break;
            case 'hit_small':
                this.playExplosion(0.3, 800, 0.2);
                break;
            case 'hit_medium':
                this.playExplosion(0.5, 400, 0.4);
                break;
            case 'hit_large':
                this.playExplosion(1.0, 150, 0.8);
                break;
            case 'explosion':
                this.playExplosion(0.5, 300, 0.4);
                break;
            default:
                // Generic click for unknown sounds
                this.playClick();
        }
    }

    // 25mm GAU-12 Gatling - continuous BRRRRRRT sound
    playGatling() {
        // Don't restart if already playing
        if (this.gatlingActive) return;
        this.startGatlingBrrrt();
    }

    // Start continuous gatling BRRRRT
    startGatlingBrrrt() {
        if (!this.context || this.gatlingActive) return;
        this.resume();

        this.gatlingActive = true;
        const now = this.context.currentTime;

        // Create long noise buffer for continuous BRRRRT
        const duration = 2.0; // 2 second buffer, will loop
        const sampleRate = this.context.sampleRate;
        const bufferSize = sampleRate * duration;
        const buffer = this.context.createBuffer(1, bufferSize, sampleRate);
        const data = buffer.getChannelData(0);

        // Generate "string of pearls" sound - rapid pulsing noise
        const roundsPerSecond = 70; // ~4200 RPM
        const samplesPerRound = sampleRate / roundsPerSecond;

        for (let i = 0; i < bufferSize; i++) {
            // Position within each "round"
            const roundPos = (i % samplesPerRound) / samplesPerRound;
            // Sharp attack, quick decay per round
            const envelope = Math.exp(-roundPos * 8) * 0.8 + 0.2;
            // Noise with envelope
            data[i] = (Math.random() * 2 - 1) * envelope;
        }

        this.gatlingNoise = this.context.createBufferSource();
        this.gatlingNoise.buffer = buffer;
        this.gatlingNoise.loop = true;

        // Bandpass filter for mechanical grinding sound
        this.gatlingFilter = this.context.createBiquadFilter();
        this.gatlingFilter.type = 'bandpass';
        this.gatlingFilter.frequency.value = 1500;
        this.gatlingFilter.Q.value = 2;

        // Low frequency rumble oscillator
        this.gatlingRumble = this.context.createOscillator();
        this.gatlingRumble.type = 'sawtooth';
        this.gatlingRumble.frequency.value = 80;

        this.gatlingRumbleGain = this.context.createGain();
        this.gatlingRumbleGain.gain.value = 0.25;

        // Main gain with spin-up
        this.gatlingMainGain = this.context.createGain();
        this.gatlingMainGain.gain.setValueAtTime(0.01, now);
        this.gatlingMainGain.gain.linearRampToValueAtTime(0.5, now + 0.15); // Quick spin-up

        // Distortion for extra grit
        const distortion = this.context.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(10);

        // Connect noise path
        this.gatlingNoise.connect(this.gatlingFilter);
        this.gatlingFilter.connect(distortion);
        distortion.connect(this.gatlingMainGain);
        this.gatlingMainGain.connect(this.masterGain);

        // Connect rumble
        this.gatlingRumble.connect(this.gatlingRumbleGain);
        this.gatlingRumbleGain.connect(this.masterGain);

        // Start
        this.gatlingNoise.start(now);
        this.gatlingRumble.start(now);
    }

    // Stop gatling sound with spin-down
    stopGatlingBrrrt() {
        if (!this.gatlingActive || !this.context) return;

        const now = this.context.currentTime;

        // Spin down
        if (this.gatlingMainGain) {
            this.gatlingMainGain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        }
        if (this.gatlingRumbleGain) {
            this.gatlingRumbleGain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        }

        // Stop after spin-down
        setTimeout(() => {
            if (this.gatlingNoise) {
                this.gatlingNoise.stop();
                this.gatlingNoise.disconnect();
                this.gatlingNoise = null;
            }
            if (this.gatlingFilter) {
                this.gatlingFilter.disconnect();
                this.gatlingFilter = null;
            }
            if (this.gatlingRumble) {
                this.gatlingRumble.stop();
                this.gatlingRumble.disconnect();
                this.gatlingRumble = null;
            }
            if (this.gatlingRumbleGain) {
                this.gatlingRumbleGain.disconnect();
                this.gatlingRumbleGain = null;
            }
            if (this.gatlingMainGain) {
                this.gatlingMainGain.disconnect();
                this.gatlingMainGain = null;
            }
            this.gatlingActive = false;
        }, 350);

        this.gatlingActive = false;
    }

    // 40mm Bofors - deep thump cannon
    playCannon() {
        if (!this.context) return;

        const now = this.context.currentTime;
        const duration = 0.3;

        // Main thump - low frequency
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // Noise burst for crack
        const bufferSize = this.context.sampleRate * 0.1;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.15));
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(0.4, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2000;

        // Connect
        osc.connect(gain);
        gain.connect(this.masterGain);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.masterGain);

        // Play
        osc.start(now);
        osc.stop(now + duration);
        noise.start(now);
        noise.stop(now + 0.15);

        // Cleanup
        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            noise.disconnect();
            filter.disconnect();
            noiseGain.disconnect();
        };
    }

    // 105mm Howitzer - massive BOOM
    playHowitzer() {
        if (!this.context) return;

        const now = this.context.currentTime;
        const duration = 1.2;

        // Deep bass boom
        const osc1 = this.context.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(60, now);
        osc1.frequency.exponentialRampToValueAtTime(20, now + 0.5);

        const gain1 = this.context.createGain();
        gain1.gain.setValueAtTime(0.9, now);
        gain1.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // Sub-bass rumble
        const osc2 = this.context.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(30, now);
        osc2.frequency.exponentialRampToValueAtTime(15, now + duration);

        const gain2 = this.context.createGain();
        gain2.gain.setValueAtTime(0.6, now);
        gain2.gain.exponentialRampToValueAtTime(0.01, now + duration * 0.8);

        // Impact crack - noise
        const bufferSize = this.context.sampleRate * 0.2;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.08));
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(0.7, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

        // Filter for the crack
        const filter = this.context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 800;
        filter.Q.value = 0.8;

        // Distortion for grit
        const distortion = this.context.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(20);

        // Connect bass
        osc1.connect(gain1);
        gain1.connect(distortion);
        distortion.connect(this.masterGain);

        osc2.connect(gain2);
        gain2.connect(this.masterGain);

        // Connect crack
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.masterGain);

        // Play
        osc1.start(now);
        osc1.stop(now + duration);
        osc2.start(now);
        osc2.stop(now + duration);
        noise.start(now);
        noise.stop(now + 0.25);

        // Cleanup
        osc1.onended = () => {
            osc1.disconnect();
            gain1.disconnect();
            osc2.disconnect();
            gain2.disconnect();
            noise.disconnect();
            filter.disconnect();
            noiseGain.disconnect();
            distortion.disconnect();
        };
    }

    // Explosion with configurable size
    playExplosion(intensity = 0.5, freq = 300, duration = 0.4) {
        if (!this.context) return;

        const now = this.context.currentTime;

        // Bass thump
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.3, now + duration);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(intensity * 0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // Noise for debris
        const bufferSize = this.context.sampleRate * duration * 0.5;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
        }

        const noise = this.context.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.context.createGain();
        noiseGain.gain.setValueAtTime(intensity * 0.5, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + duration * 0.5);

        const filter = this.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;

        // Connect
        osc.connect(gain);
        gain.connect(this.masterGain);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.masterGain);

        // Play
        osc.start(now);
        osc.stop(now + duration);
        noise.start(now);
        noise.stop(now + duration * 0.5);

        // Cleanup
        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            noise.disconnect();
            filter.disconnect();
            noiseGain.disconnect();
        };
    }

    // Simple click for UI
    playClick() {
        if (!this.context) return;

        const now = this.context.currentTime;

        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 1000;

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.05);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    // Weapon switch sound
    playWeaponSwitch() {
        if (!this.context) return;

        const now = this.context.currentTime;

        // Mechanical click
        const osc = this.context.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.setValueAtTime(600, now + 0.03);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.setValueAtTime(0.1, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.08);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    // Target lock tone
    playTargetLock() {
        if (!this.context) return;

        const now = this.context.currentTime;

        // Rising tone
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.15);

        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.setValueAtTime(0.25, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.2);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    // Start ambient engine drone
    startAmbient() {
        if (!this.context || this.ambientDrone) return;

        // Low frequency rumble
        this.ambientDrone = this.context.createOscillator();
        this.ambientDrone.type = 'sine';
        this.ambientDrone.frequency.value = 45;

        // Modulation for variation
        const lfo = this.context.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.5;

        const lfoGain = this.context.createGain();
        lfoGain.gain.value = 5;

        lfo.connect(lfoGain);
        lfoGain.connect(this.ambientDrone.frequency);

        this.ambientGain = this.context.createGain();
        this.ambientGain.gain.value = 0.08;

        this.ambientDrone.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);

        this.ambientDrone.start();
        lfo.start();
    }

    stopAmbient() {
        if (this.ambientDrone) {
            this.ambientDrone.stop();
            this.ambientDrone.disconnect();
            this.ambientDrone = null;
        }
        if (this.ambientGain) {
            this.ambientGain.disconnect();
            this.ambientGain = null;
        }
    }

    // Distortion curve for howitzer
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
