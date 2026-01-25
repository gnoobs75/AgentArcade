// GhostRider - Radio Chatter System
// Realistic crew communications with radio filter effects

export class RadioChatter {
    constructor(audioContext, masterGain) {
        this.context = audioContext;
        this.masterGain = masterGain;
        this.enabled = true;
        this.volume = 0.8;

        // Speech synthesis
        this.synth = window.speechSynthesis;
        this.voices = [];
        this.voicesLoaded = false;

        // Audio processing for radio effect
        this.radioGain = null;
        this.radioFilter = null;
        this.radioDistortion = null;
        this.radioCompressor = null;

        // Queue system to prevent overlapping
        this.queue = [];
        this.isSpeaking = false;
        this.lastCallout = 0;
        this.minInterval = 5000; // Min ms between callouts (5 seconds - less chatty)

        // Crew voice assignments (pitch modifiers)
        this.crew = {
            fco: { name: 'Fire Control', pitch: 0.9, rate: 1.0 },      // Fire Control Officer
            pilot: { name: 'Pilot', pitch: 1.1, rate: 0.95 },          // Pilot
            sensor: { name: 'Sensor', pitch: 1.0, rate: 1.05 },        // Sensor Operator
            nav: { name: 'Nav', pitch: 0.85, rate: 1.0 },              // Navigator
            ground: { name: 'Ground', pitch: 1.15, rate: 1.1 },        // Ground Forces (different radio)
            command: { name: 'Command', pitch: 0.8, rate: 0.9 }        // Command Center
        };

        // Callout phrases organized by event type
        this.phrases = {
            // Weapon firing
            firing: {
                gatling: [
                    { text: "Guns guns guns", crew: 'fco' },
                    { text: "Engaging with twenty-five mike mike", crew: 'fco' },
                    { text: "Rounds away", crew: 'fco' },
                    { text: "Firing", crew: 'sensor' }
                ],
                bofors: [
                    { text: "Forty mike mike, rounds out", crew: 'fco' },
                    { text: "Bofors engaging", crew: 'fco' },
                    { text: "Shot out", crew: 'sensor' }
                ],
                howitzer: [
                    { text: "Shot, one oh five", crew: 'fco' },
                    { text: "Howitzer round away", crew: 'fco' },
                    { text: "One oh five, shot out", crew: 'sensor' },
                    { text: "Big gun firing", crew: 'fco' }
                ]
            },

            // Target effects
            impact: {
                small: [
                    { text: "Impact", crew: 'sensor' },
                    { text: "Rounds on target", crew: 'fco' },
                    { text: "Good hits", crew: 'sensor' }
                ],
                medium: [
                    { text: "Good effect on target", crew: 'fco' },
                    { text: "Target hit", crew: 'sensor' },
                    { text: "Direct hit", crew: 'fco' }
                ],
                large: [
                    { text: "Splash, over", crew: 'fco' },
                    { text: "Target destroyed", crew: 'sensor' },
                    { text: "That's a kill", crew: 'fco' },
                    { text: "Shack", crew: 'sensor' }
                ]
            },

            // Kill confirmations
            kill: {
                infantry: [
                    { text: "Infantry down", crew: 'sensor' },
                    { text: "Hostile eliminated", crew: 'fco' },
                    { text: "Tango down", crew: 'sensor' },
                    { text: "Got him", crew: 'sensor' },
                    { text: "Good kill", crew: 'fco' }
                ],
                vehicle: [
                    { text: "Vehicle neutralized", crew: 'fco' },
                    { text: "That vehicle is done", crew: 'sensor' },
                    { text: "Technical destroyed", crew: 'fco' },
                    { text: "Vehicle kill confirmed", crew: 'sensor' }
                ],
                armor: [
                    { text: "Armor kill", crew: 'fco' },
                    { text: "Tank destroyed", crew: 'sensor' },
                    { text: "Armored target eliminated", crew: 'fco' }
                ],
                structure: [
                    { text: "Structure destroyed", crew: 'sensor' },
                    { text: "Building down", crew: 'fco' },
                    { text: "Bunker eliminated", crew: 'sensor' }
                ],
                multi: [
                    { text: "Multiple hostiles down", crew: 'fco' },
                    { text: "Good effect, multiple kills", crew: 'sensor' },
                    { text: "Got several there", crew: 'sensor' },
                    { text: "Multiple tangos eliminated", crew: 'fco' }
                ]
            },

            // Secondary explosions
            secondary: [
                { text: "Secondary explosion", crew: 'sensor' },
                { text: "Secondaries observed", crew: 'fco' },
                { text: "Good secondaries", crew: 'sensor' },
                { text: "Cooking off", crew: 'sensor' },
                { text: "Ammo cooking off", crew: 'fco' }
            ],

            // Target acquisition
            target: {
                newContact: [
                    { text: "New contacts on screen", crew: 'sensor' },
                    { text: "I've got movement", crew: 'sensor' },
                    { text: "Tally, new targets", crew: 'fco' },
                    { text: "Multiple movers", crew: 'sensor' }
                ],
                locked: [
                    { text: "Target locked", crew: 'sensor' },
                    { text: "Tracking", crew: 'sensor' },
                    { text: "I've got tone", crew: 'fco' }
                ],
                lost: [
                    { text: "Lost visual", crew: 'sensor' },
                    { text: "Target obscured", crew: 'sensor' },
                    { text: "No joy on target", crew: 'fco' }
                ],
                runners: [
                    { text: "I've got runners", crew: 'sensor' },
                    { text: "They're moving", crew: 'sensor' },
                    { text: "Squirters heading south", crew: 'fco' },
                    { text: "Personnel egressing the vehicle", crew: 'sensor' }
                ]
            },

            // Weapon status
            weapon: {
                switch: [
                    { text: "Switching weapons", crew: 'fco' },
                    { text: "Changing guns", crew: 'fco' }
                ],
                lowAmmo: [
                    { text: "Running low on ammo", crew: 'fco' },
                    { text: "Ammo state yellow", crew: 'fco' },
                    { text: "Getting low", crew: 'sensor' }
                ],
                reloading: [
                    { text: "Reloading", crew: 'fco' },
                    { text: "Gun reloading, stand by", crew: 'fco' },
                    { text: "Reload in progress", crew: 'sensor' }
                ],
                ready: [
                    { text: "Weapon up", crew: 'fco' },
                    { text: "Gun's hot", crew: 'fco' },
                    { text: "Ready to engage", crew: 'sensor' }
                ]
            },

            // Aircraft status
            aircraft: {
                orbit: [
                    { text: "Continuing orbit", crew: 'pilot' },
                    { text: "Coming around for another pass", crew: 'pilot' },
                    { text: "Repositioning", crew: 'pilot' }
                ],
                onStation: [
                    { text: "Spooky two one, on station", crew: 'pilot' },
                    { text: "We're overhead and ready", crew: 'fco' },
                    { text: "Aircraft in position", crew: 'nav' }
                ],
                bingo: [
                    { text: "Bingo fuel in thirty mikes", crew: 'pilot' },
                    { text: "Fuel state getting low", crew: 'nav' }
                ]
            },

            // Ground communications
            ground: {
                requestFire: [
                    { text: "Spooky, requesting fire support, over", crew: 'ground' },
                    { text: "We need fire on that position", crew: 'ground' },
                    { text: "Can you hit that building?", crew: 'ground' }
                ],
                goodHits: [
                    { text: "Good hits, good hits", crew: 'ground' },
                    { text: "That's right on target", crew: 'ground' },
                    { text: "You got 'em", crew: 'ground' }
                ],
                checkFire: [
                    { text: "Check fire, check fire, friendlies in the area", crew: 'ground' },
                    { text: "Cease fire, we've got people down there", crew: 'ground' }
                ],
                thanks: [
                    { text: "Thanks for the support Spooky", crew: 'ground' },
                    { text: "Good work up there", crew: 'ground' },
                    { text: "Appreciate the help", crew: 'ground' }
                ]
            },

            // General callouts
            general: {
                standby: [
                    { text: "Standing by", crew: 'fco' },
                    { text: "Ready when you are", crew: 'sensor' }
                ],
                copy: [
                    { text: "Copy that", crew: 'fco' },
                    { text: "Roger", crew: 'sensor' },
                    { text: "Affirm", crew: 'pilot' }
                ],
                scanning: [
                    { text: "Scanning the area", crew: 'sensor' },
                    { text: "Looking for targets", crew: 'sensor' },
                    { text: "Searching", crew: 'fco' }
                ]
            },

            // Rank/promotion callouts
            promotion: [
                { text: "Congratulations on the promotion", crew: 'command' },
                { text: "Good work out there, you've earned it", crew: 'command' },
                { text: "Command acknowledges your performance", crew: 'command' }
            ],

            // Commendation callouts
            commendation: [
                { text: "Outstanding performance, medal awarded", crew: 'command' },
                { text: "Your actions have been recognized", crew: 'command' },
                { text: "Decoration authorized", crew: 'command' }
            ],

            // Badass one-liners (occasional intimidation)
            oneLiners: [
                { text: "You can run, but you'll only die tired", crew: 'sensor' },
                { text: "Death from above", crew: 'fco' },
                { text: "Nowhere to hide", crew: 'sensor' },
                { text: "We own the night", crew: 'fco' },
                { text: "You can't outrun radio waves", crew: 'sensor' }
            ]
        };

        // Recent phrases to avoid repetition
        this.recentPhrases = [];
        this.maxRecent = 5;

        // Initialize
        this.init();
    }

    async init() {
        // Wait for voices to load
        if (this.synth) {
            this.loadVoices();
            this.synth.onvoiceschanged = () => this.loadVoices();
        }

        // Setup radio audio processing chain
        if (this.context) {
            this.setupRadioEffect();
        }
    }

    loadVoices() {
        this.voices = this.synth.getVoices();
        // Prefer English voices
        this.voices = this.voices.filter(v => v.lang.startsWith('en'));
        this.voicesLoaded = this.voices.length > 0;
    }

    setupRadioEffect() {
        // Radio bandpass filter (300Hz - 3000Hz)
        this.radioFilter = this.context.createBiquadFilter();
        this.radioFilter.type = 'bandpass';
        this.radioFilter.frequency.value = 1500;
        this.radioFilter.Q.value = 0.7;

        // Compression for radio punch
        this.radioCompressor = this.context.createDynamicsCompressor();
        this.radioCompressor.threshold.value = -24;
        this.radioCompressor.knee.value = 5;
        this.radioCompressor.ratio.value = 8;
        this.radioCompressor.attack.value = 0.003;
        this.radioCompressor.release.value = 0.1;

        // Slight distortion
        this.radioDistortion = this.context.createWaveShaper();
        this.radioDistortion.curve = this.makeRadioDistortion(8);

        // Output gain
        this.radioGain = this.context.createGain();
        this.radioGain.gain.value = this.volume;

        // High shelf cut for that tinny radio sound
        this.radioHighCut = this.context.createBiquadFilter();
        this.radioHighCut.type = 'highshelf';
        this.radioHighCut.frequency.value = 3500;
        this.radioHighCut.gain.value = -10;

        // Connect chain: filter -> compressor -> distortion -> high cut -> gain -> master
        this.radioFilter.connect(this.radioCompressor);
        this.radioCompressor.connect(this.radioDistortion);
        this.radioDistortion.connect(this.radioHighCut);
        this.radioHighCut.connect(this.radioGain);
        this.radioGain.connect(this.masterGain);
    }

    makeRadioDistortion(amount) {
        const samples = 44100;
        const curve = new Float32Array(samples);

        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            // Soft clipping
            curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
        }

        return curve;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.radioGain) {
            this.radioGain.gain.value = this.volume;
        }
    }

    // Play radio click sound
    playRadioClick(isStart = true) {
        if (!this.context || !this.enabled) return;

        const now = this.context.currentTime;

        // Short noise burst for click
        const bufferSize = this.context.sampleRate * 0.03;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            const env = isStart ?
                Math.exp(-i / (bufferSize * 0.3)) :
                Math.exp(-(bufferSize - i) / (bufferSize * 0.3));
            data[i] = (Math.random() * 2 - 1) * env * 0.3;
        }

        const source = this.context.createBufferSource();
        source.buffer = buffer;

        const clickGain = this.context.createGain();
        clickGain.gain.value = 0.4;

        source.connect(clickGain);
        clickGain.connect(this.radioGain);

        source.start(now);
        source.stop(now + 0.03);
    }

    // Play static burst
    playStatic(duration = 0.1) {
        if (!this.context || !this.enabled) return;

        const now = this.context.currentTime;
        const bufferSize = this.context.sampleRate * duration;
        const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.15;
        }

        const source = this.context.createBufferSource();
        source.buffer = buffer;

        source.connect(this.radioFilter);

        source.start(now);
        source.stop(now + duration);
    }

    // Get a random phrase from a category, avoiding recent ones
    getPhrase(category) {
        if (!Array.isArray(category) || category.length === 0) return null;

        // Filter out recently used phrases
        const available = category.filter(p => !this.recentPhrases.includes(p.text));
        const pool = available.length > 0 ? available : category;

        const phrase = pool[Math.floor(Math.random() * pool.length)];

        // Track recent phrases
        this.recentPhrases.push(phrase.text);
        if (this.recentPhrases.length > this.maxRecent) {
            this.recentPhrases.shift();
        }

        return phrase;
    }

    // Queue a callout
    queueCallout(category, priority = 'normal') {
        if (!this.enabled || !this.synth) return;

        const phrase = this.getPhrase(category);
        if (!phrase) return;

        const item = { phrase, priority, timestamp: Date.now() };

        if (priority === 'high') {
            this.queue.unshift(item);
        } else {
            this.queue.push(item);
        }

        this.processQueue();
    }

    // Process the callout queue
    processQueue() {
        if (this.isSpeaking || this.queue.length === 0) return;

        const now = Date.now();
        if (now - this.lastCallout < this.minInterval) {
            // Wait for minimum interval
            setTimeout(() => this.processQueue(), this.minInterval - (now - this.lastCallout));
            return;
        }

        const item = this.queue.shift();
        if (!item) return;

        // Skip if too old (stale callout)
        if (now - item.timestamp > 5000 && item.priority !== 'high') {
            this.processQueue();
            return;
        }

        this.speak(item.phrase);
    }

    // Speak a phrase using Web Speech API
    speak(phrase) {
        if (!this.synth || !phrase) return;

        this.isSpeaking = true;
        this.lastCallout = Date.now();

        // Cancel any current speech
        this.synth.cancel();

        const utterance = new SpeechSynthesisUtterance(phrase.text);
        const crewMember = this.crew[phrase.crew] || this.crew.fco;

        // Set voice properties
        utterance.pitch = crewMember.pitch;
        utterance.rate = crewMember.rate;
        utterance.volume = 0.9;

        // Select a voice (prefer male English voices)
        if (this.voices.length > 0) {
            // Try to find different voices for different crew
            const voiceIndex = Object.keys(this.crew).indexOf(phrase.crew) % this.voices.length;
            utterance.voice = this.voices[voiceIndex];
        }

        // Play radio click before speech
        this.playRadioClick(true);

        // Add slight static during speech
        utterance.onstart = () => {
            this.playStatic(0.05);
        };

        utterance.onend = () => {
            this.playRadioClick(false);
            this.isSpeaking = false;
            // Small delay before next callout
            setTimeout(() => this.processQueue(), 300);
        };

        utterance.onerror = () => {
            this.isSpeaking = false;
            this.processQueue();
        };

        // Speak it
        this.synth.speak(utterance);
    }

    // === PUBLIC CALLOUT METHODS ===
    // All frequencies reduced significantly for less chatty experience

    // Weapon fired - very rare callout
    onWeaponFire(weaponType) {
        if (Math.random() > 0.03) return; // 3% chance (was 15%)

        const category = this.phrases.firing[weaponType];
        if (category) {
            this.queueCallout(category);
        }
    }

    // Impact/hit - rare
    onImpact(size = 'medium') {
        if (Math.random() > 0.08) return; // 8% chance (was 30%)

        const category = this.phrases.impact[size];
        if (category) {
            this.queueCallout(category);
        }
    }

    // Kill confirmed - moderate (important feedback)
    onKill(targetType, isMultiKill = false) {
        if (isMultiKill) {
            // Multi-kills always get callout
            this.queueCallout(this.phrases.kill.multi, 'high');
            return;
        }

        // Rare chance for a badass one-liner on infantry kills
        if (targetType === 'infantry' && Math.random() < 0.03) { // 3% chance
            this.queueCallout(this.phrases.oneLiners);
            return;
        }

        // Regular kills: 15% chance
        if (Math.random() > 0.15) return;

        const category = this.phrases.kill[targetType];
        if (category) {
            this.queueCallout(category);
        }
    }

    // Secondary explosion - rare
    onSecondaryExplosion() {
        if (Math.random() > 0.2) return; // 20% chance (was 50%)
        this.queueCallout(this.phrases.secondary);
    }

    // New targets detected - rare
    onNewTargets() {
        if (Math.random() > 0.1) return; // 10% chance (was 60%)
        this.queueCallout(this.phrases.target.newContact);
    }

    // Target locked - very rare
    onTargetLock() {
        if (Math.random() > 0.08) return; // 8% chance (was 40%)
        this.queueCallout(this.phrases.target.locked);
    }

    // Infantry running - rare, sometimes with one-liner
    onRunnersDetected() {
        // Small chance for a badass one-liner instead
        if (Math.random() < 0.08) { // 8% chance for one-liner
            this.queueCallout(this.phrases.oneLiners);
            return;
        }

        if (Math.random() > 0.12) return; // 12% chance for normal callout
        this.queueCallout(this.phrases.target.runners);
    }

    // Weapon switch - rare
    onWeaponSwitch(weaponName) {
        if (Math.random() > 0.15) return; // 15% chance (was 70%)
        this.queueCallout(this.phrases.weapon.switch);
    }

    // Low ammo warning - always (important)
    onLowAmmo(weaponName) {
        this.queueCallout(this.phrases.weapon.lowAmmo, 'high');
    }

    // Reloading - moderate chance
    onReload(weaponName) {
        if (Math.random() > 0.3) return; // 30% chance (was 100%)
        this.queueCallout(this.phrases.weapon.reloading);
    }

    // Reload complete - rare
    onReloadComplete() {
        if (Math.random() > 0.15) return; // 15% chance (was 50%)
        this.queueCallout(this.phrases.weapon.ready);
    }

    // Orbit/reposition - very rare
    onOrbit() {
        if (Math.random() > 0.05) return; // 5% chance (was 20%)
        this.queueCallout(this.phrases.aircraft.orbit);
    }

    // Mission start - always (important)
    onMissionStart() {
        this.queueCallout(this.phrases.aircraft.onStation, 'high');
    }

    // Promotion - always (important event)
    onPromotion() {
        setTimeout(() => {
            this.queueCallout(this.phrases.promotion, 'high');
        }, 1000);
    }

    // Commendation/medal - always (important event)
    onCommendation() {
        setTimeout(() => {
            this.queueCallout(this.phrases.commendation, 'high');
        }, 500);
    }

    // Ground force callout - moderate
    onGroundRequest() {
        if (Math.random() > 0.4) return; // 40% chance (was 100%)
        this.queueCallout(this.phrases.ground.requestFire, 'high');
    }

    // Ground force thanks - rare
    onGroundThanks() {
        if (Math.random() > 0.1) return; // 10% chance (was 30%)
        this.queueCallout(this.phrases.ground.thanks);
    }

    // General scanning - very rare
    onScanning() {
        if (Math.random() > 0.03) return; // 3% chance (was 10%)
        this.queueCallout(this.phrases.general.scanning);
    }

    // Badass one-liner - rare but memorable
    onOneLiner() {
        if (Math.random() > 0.05) return; // 5% chance
        this.queueCallout(this.phrases.oneLiners);
    }

    // Clear the queue and stop speaking
    clear() {
        this.queue = [];
        if (this.synth) {
            this.synth.cancel();
        }
        this.isSpeaking = false;
    }
}
