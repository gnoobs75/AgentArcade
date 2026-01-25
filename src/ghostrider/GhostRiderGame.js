// GhostRider - AC-130 Gunship Simulator Main Game Class
import { BaseGame } from '../shared/BaseGame.js';
import { WeaponSystem } from './WeaponSystem.js';
import { TargetManager } from './TargetManager.js';
import { ThermalRenderer } from './ThermalRenderer.js';
import { SoundSystem } from './SoundSystem.js';
import { RadioChatter } from './RadioChatter.js';

export class GhostRiderGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx);

        // Orbital mechanics - true circular orbit around the battlefield
        this.orbitAngle = 0;
        this.orbitSpeed = 0.00006; // Slower orbit for larger map (full circle ~105 seconds)
        this.orbitRadius = 400;    // Larger orbit radius for bigger battlefield
        this.orbitCenter = { x: canvas.width / 2, y: canvas.height / 2 };
        this.altitude = 25000;     // High altitude
        this.heading = 0;
        this.bankAngle = 0;        // Aircraft bank angle for visual effect

        // Perspective settings - looking at an angle, not straight down
        this.perspectiveAngle = 0.15; // Tilt angle (0 = top-down, higher = more angled)
        this.horizonOffset = -50;     // Horizon line offset

        // View/camera with enhanced orbital swing
        this.viewCenter = { x: canvas.width / 2, y: canvas.height / 2 };
        this.parallaxOffset = { x: 0, y: 0 };
        this.cameraSway = { x: 0, y: 0 };
        this.cameraSwayTime = 0;

        // Orbit indicator sync
        this.orbitIndicatorAngle = 0;

        // Crosshair
        this.crosshair = { x: canvas.width / 2, y: canvas.height / 2 };
        this.crosshairTarget = { x: canvas.width / 2, y: canvas.height / 2 };
        this.crosshairLag = 0.04; // Very slow, deliberate smoothing (was 0.15)

        // Visual modes
        this.visualMode = 'WHOT';
        this.visualModes = ['WHOT', 'BHOT', 'TV', 'IR', 'FLIR'];

        // Zoom - zoomed out by default for strategic view
        this.zoom = 0.5;
        this.zoomLevels = [0.25, 0.5, 1, 2, 4];
        this.zoomIndex = 1; // Start at 0.5x

        // Firing state
        this.isFiring = false;

        // Game stats
        this.kills = 0;
        this.friendlyKills = 0;

        // AI Gunner (auto-play) - TACTICAL with smart weapon switching
        this.aiGunner = {
            enabled: true,              // AI controls the game by default
            currentTarget: null,
            targetLockTime: 0,
            minLockTime: 800,           // ms to lock before firing
            reacquireDelay: 400,        // ms between target switches
            lastTargetTime: 0,
            crosshairSpeed: 0.008,      // Very slow, cinematic crosshair movement (was 0.025)
            burstCount: 0,
            maxBurst: 5,                // Slightly longer bursts for infantry
            burstDelay: 0,
            engagementPause: 0,         // Pause after kills for dramatic effect
            // Zoom cycling
            zoomCycleEnabled: true,
            zoomCycleInterval: 15000,   // Cycle zoom every 15 seconds
            lastZoomCycle: 0,
            preferredZoomByTarget: {
                'infantry': 2,
                'technical': 1,
                'jeep': 1,
                'truck': 1,
                'bunker': 0.5  // Stay zoomed out for bunkers
            }
        };

        // Search panning state - for when gunner has no targets
        this.searchPan = {
            active: false,
            targetX: this.canvas.width / 2,
            targetY: this.canvas.height / 2,
            lastChange: 0,
            changeInterval: 4000,  // Change pan direction every 4 seconds
            speed: 0.005           // Very slow, cinematic panning (was 0.015)
        };

        // Weapon heat tracking for blueprint display
        this.weaponHeat = [0, 0, 0]; // 0-100 heat for each weapon
        this.weaponHeatDecay = 0.02; // Heat decay per ms
        this.weaponHeatPerShot = [0.5, 5, 25]; // Heat added per shot

        // Funny speech bubbles at max zoom
        this.maxZoomSpeechChance = 0.15; // 15% chance per second at max zoom
        this.lastSpeechTime = 0;
        this.funnyPhrases = {
            infantry: [
                "Is that a plane?", "Nice day for a--", "I forgot my lunch",
                "Should've stayed home", "Not again!", "ENEMY AC-130!",
                "Why do I hear boss music?", "This is fine.", "Mom was right",
                "I just wanted coffee", "Maybe it won't see me", "RUN FOREST RUN",
                "*existential dread*", "Error 404: Cover not found", "GG no re"
            ],
            vehicle: [
                "Step on it!", "We're gonna need a bigger truck", "FLOOR IT!",
                "Insurance covers this right?", "That's not thunder...",
                "Should've taken the bus", "Serpentine! SERPENTINE!",
                "I knew this was a bad idea", "Zig zag! ZIG ZAG!"
            ]
        };

        // Auto mode switching (Zen mode enhancement)
        this.autoModeSwitch = {
            enabled: false,
            interval: 15000,            // Switch visual mode every 15 seconds
            lastSwitch: 0
        };

        // Zen mode - full auto play with mode switching
        this.zenMode = false;

        // Initialize subsystems
        this.weaponSystem = new WeaponSystem(this);
        this.targetManager = new TargetManager(this);
        this.thermalRenderer = new ThermalRenderer(this);

        // Ground features for parallax
        this.groundFeatures = this.generateGroundFeatures();

        // Projectiles in flight
        this.projectiles = [];

        // Explosions
        this.explosions = [];

        // Bullet holes from gatling (fade over time)
        this.bulletHoles = [];
        this.bulletHoleLifetime = 4000; // 4 seconds before fully faded
        this.maxBulletHoles = 200; // Limit for performance

        // Sound system - real audio!
        this.sounds = new SoundSystem();

        // Radio chatter system - crew communications
        this.radioChatter = null;
        this.initRadioChatter();

        // Kill tracking for multi-kill detection
        this.recentKills = [];
        this.multiKillWindow = 2000; // ms window for multi-kill

        // Reload state tracking for radio callouts
        this.wasReloading = [false, false, false];

        // Howitzer periodic fire - ensure big gun fires at least every 20 seconds
        this.howitzerAutoFire = {
            lastFireTime: 0,
            minInterval: 20000,  // Fire at least every 20 seconds
            enabled: true
        };
    }

    // Initialize radio chatter after audio context is ready
    initRadioChatter() {
        // Wait for sound system to initialize
        setTimeout(() => {
            if (this.sounds.context && this.sounds.masterGain) {
                this.radioChatter = new RadioChatter(this.sounds.context, this.sounds.masterGain);
            }
        }, 500);
    }

    // Override start to begin ambient sound
    start() {
        super.start();
        // Start ambient engine drone after user interaction
        setTimeout(() => {
            if (this.sounds.enabled) {
                this.sounds.startAmbient();
            }
            // Announce on station
            if (this.radioChatter) {
                this.radioChatter.onMissionStart();
            }
        }, 1000);
    }

    generateGroundFeatures() {
        const features = [];
        const mapScale = 4;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // === WATER FEATURES ===
        // Main river winding through the map
        const riverPoints = [];
        let rx = -w * 1.5;
        let ry = h * (0.3 + Math.random() * 0.4);
        while (rx < w * 2.5) {
            riverPoints.push({ x: rx, y: ry });
            rx += 100 + Math.random() * 100;
            ry += (Math.random() - 0.5) * 150;
        }
        features.push({ type: 'river', points: riverPoints, width: 40 + Math.random() * 30 });

        // Lakes/ponds
        for (let i = 0; i < 4; i++) {
            features.push({
                type: 'lake',
                x: Math.random() * w * 3 - w,
                y: Math.random() * h * 3 - h,
                radiusX: 80 + Math.random() * 120,
                radiusY: 60 + Math.random() * 80,
                heat: 0.05 // Water is cold
            });
        }

        // === CITY GRID AREA ===
        const cityX = w * (0.2 + Math.random() * 0.3);
        const cityY = h * (0.2 + Math.random() * 0.3);
        const blockSize = 120;
        const streetWidth = 20;

        // City grid streets (horizontal)
        for (let row = -3; row <= 5; row++) {
            features.push({
                type: 'street',
                x1: cityX - blockSize * 4,
                y1: cityY + row * blockSize,
                x2: cityX + blockSize * 5,
                y2: cityY + row * blockSize,
                width: streetWidth
            });
        }
        // City grid streets (vertical)
        for (let col = -3; col <= 5; col++) {
            features.push({
                type: 'street',
                x1: cityX + col * blockSize,
                y1: cityY - blockSize * 4,
                x2: cityX + col * blockSize,
                y2: cityY + blockSize * 6,
                width: streetWidth
            });
        }

        // City buildings in grid blocks
        for (let row = -2; row <= 4; row++) {
            for (let col = -2; col <= 4; col++) {
                if (Math.random() > 0.2) { // Some empty lots
                    const bx = cityX + col * blockSize + streetWidth;
                    const by = cityY + row * blockSize + streetWidth;
                    const buildingSize = blockSize - streetWidth * 2;

                    // Sometimes split into smaller buildings
                    if (Math.random() > 0.6) {
                        features.push({
                            type: 'building',
                            x: bx, y: by,
                            width: buildingSize, height: buildingSize,
                            heat: 0.4 + Math.random() * 0.3,
                            isCity: true
                        });
                    } else {
                        // Multiple smaller buildings
                        for (let sb = 0; sb < 2 + Math.random() * 3; sb++) {
                            features.push({
                                type: 'building',
                                x: bx + Math.random() * buildingSize * 0.6,
                                y: by + Math.random() * buildingSize * 0.6,
                                width: 20 + Math.random() * 40,
                                height: 20 + Math.random() * 40,
                                heat: 0.35 + Math.random() * 0.35,
                                isCity: true
                            });
                        }
                    }
                }
            }
        }

        // === HIGHWAY / MAIN ROADS ===
        // Highway crossing the map
        features.push({
            type: 'highway',
            x1: -w, y1: h * 0.6,
            x2: w * 3, y2: h * 0.4,
            width: 35
        });
        features.push({
            type: 'highway',
            x1: w * 0.3, y1: -h,
            x2: w * 0.7, y2: h * 3,
            width: 35
        });

        // Secondary roads connecting areas
        for (let i = 0; i < 12; i++) {
            features.push({
                type: 'road',
                x: Math.random() * w * mapScale - w * 1.5,
                y: Math.random() * h * mapScale - h * 1.5,
                angle: Math.random() * Math.PI,
                length: 300 + Math.random() * 600
            });
        }

        // === BRIDGES ===
        // Add bridges where roads might cross water
        for (let i = 0; i < 3; i++) {
            const bridgeIdx = Math.floor(Math.random() * (riverPoints.length - 1));
            if (riverPoints[bridgeIdx]) {
                features.push({
                    type: 'bridge',
                    x: riverPoints[bridgeIdx].x,
                    y: riverPoints[bridgeIdx].y,
                    width: 50,
                    length: 80,
                    angle: Math.PI / 2 + (Math.random() - 0.5) * 0.3
                });
            }
        }

        // === RURAL COMPOUNDS ===
        for (let cluster = 0; cluster < 6; cluster++) {
            const clusterX = Math.random() * w * 2.5 - w * 0.5;
            const clusterY = Math.random() * h * 2.5 - h * 0.5;

            // Compound wall
            features.push({
                type: 'compound',
                x: clusterX,
                y: clusterY,
                width: 100 + Math.random() * 80,
                height: 80 + Math.random() * 60
            });

            // Buildings inside compound
            for (let i = 0; i < 3 + Math.random() * 5; i++) {
                features.push({
                    type: 'building',
                    x: clusterX + (Math.random() - 0.5) * 80,
                    y: clusterY + (Math.random() - 0.5) * 60,
                    width: 15 + Math.random() * 25,
                    height: 15 + Math.random() * 25,
                    heat: 0.4 + Math.random() * 0.4
                });
            }
        }

        // === VEGETATION / TERRAIN ===
        // Tree clusters
        for (let i = 0; i < 25; i++) {
            features.push({
                type: 'trees',
                x: Math.random() * w * mapScale - w * 1.5,
                y: Math.random() * h * mapScale - h * 1.5,
                radius: 30 + Math.random() * 60,
                density: 0.5 + Math.random() * 0.5,
                heat: 0.15 + Math.random() * 0.1
            });
        }

        // Fields/farmland
        for (let i = 0; i < 15; i++) {
            features.push({
                type: 'field',
                x: Math.random() * w * mapScale - w * 1.5,
                y: Math.random() * h * mapScale - h * 1.5,
                width: 100 + Math.random() * 200,
                height: 80 + Math.random() * 150,
                heat: 0.12 + Math.random() * 0.08
            });
        }

        // Terrain features - hills
        for (let i = 0; i < 40; i++) {
            features.push({
                type: 'terrain',
                x: Math.random() * w * mapScale - w * 1.5,
                y: Math.random() * h * mapScale - h * 1.5,
                radius: 30 + Math.random() * 100,
                heat: 0.1 + Math.random() * 0.15
            });
        }

        return features;
    }

    // Override queueTask to spawn targets from tool events
    queueTask(task) {
        // Call parent to track metrics
        super.queueTask(task);

        // Spawn a target based on the task
        this.targetManager.spawnFromTask(task);

        // Track project/repository
        if (task.project) {
            this.registerCompany(task.project, task.color || this.getCompanyColor(task.project));
        }
    }

    registerCompany(name, color) {
        this.emit('companyRegistered', { name, color });
    }

    triggerShield(project, type) {
        // Git operations create supply drops or special events
        if (type === 'commit') {
            this.addFloatingText(this.canvas.width / 2, 100, 'INTEL UPDATED', '#00ffff');
        }
    }

    triggerCelebration(type, data) {
        this.emit('celebration', { type, data });

        // Visual celebration
        if (type === 'achievement') {
            this.triggerScreenFlash('#00ff00', 0.3);
            this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2,
                data.name || 'ACHIEVEMENT!', '#00ffff', { size: 24 });
        }
    }

    // Weapon controls
    selectWeapon(index) {
        const prevIndex = this.weaponSystem.currentIndex;

        // Don't do anything if already on this weapon
        if (prevIndex === index) return;

        this.weaponSystem.selectWeapon(index);
        this.sounds.playWeaponSwitch();
        this.emit('weaponChanged', this.weaponSystem.currentWeapon);

        // Radio chatter for weapon switch
        if (this.radioChatter) {
            this.radioChatter.onWeaponSwitch(this.weaponSystem.currentWeapon.name);
        }
    }

    startFiring() {
        this.isFiring = true;
    }

    stopFiring() {
        this.isFiring = false;
        // Stop gatling sound if it was firing
        this.weaponSystem.stopGatling();
    }

    toggleFiring() {
        this.isFiring = !this.isFiring;
    }

    // Visual mode controls
    cycleVisualMode() {
        const currentIndex = this.visualModes.indexOf(this.visualMode);
        const nextIndex = (currentIndex + 1) % this.visualModes.length;
        this.visualMode = this.visualModes[nextIndex];
        this.sounds.playClick();
        this.emit('visualModeChanged', this.visualMode);
    }

    setVisualMode(mode) {
        if (this.visualModes.includes(mode)) {
            this.visualMode = mode;
            this.sounds.playClick();
            this.emit('visualModeChanged', this.visualMode);
        }
    }

    // Zoom controls
    zoomIn() {
        if (this.zoomIndex < this.zoomLevels.length - 1) {
            this.zoomIndex++;
            this.zoom = this.zoomLevels[this.zoomIndex];
            this.emit('zoomChanged', this.zoom);
        }
    }

    zoomOut() {
        if (this.zoomIndex > 0) {
            this.zoomIndex--;
            this.zoom = this.zoomLevels[this.zoomIndex];
            this.emit('zoomChanged', this.zoom);
        }
    }

    setZoom(level) {
        const index = this.zoomLevels.indexOf(level);
        if (index !== -1) {
            this.zoomIndex = index;
            this.zoom = level;
            this.emit('zoomChanged', this.zoom);
        }
    }

    // Crosshair control
    updateCrosshair(x, y) {
        this.crosshairTarget.x = x;
        this.crosshairTarget.y = y;
    }

    // Main update loop - override parent
    update(deltaTime) {
        if (this.isPaused || !this.isRunning) return;

        // Call parent update for particles, floating texts, screen effects
        super.update(deltaTime);

        // Update orbit angle - TRUE circular orbit around battlefield
        this.orbitAngle += this.orbitSpeed * deltaTime;
        if (this.orbitAngle > Math.PI * 2) {
            this.orbitAngle -= Math.PI * 2;
        }

        // Heading follows orbit (plane always flying tangent to circle)
        // Add 90 degrees because plane flies perpendicular to radius
        this.heading = ((this.orbitAngle * 180 / Math.PI) + 90) % 360;

        // Bank angle - plane banks into the turn
        this.bankAngle = Math.sin(this.orbitAngle * 2) * 0.05; // Subtle wobble

        // Calculate orbit position - plane circles around center
        // The parallax offset moves the GROUND in opposite direction of plane movement
        // This creates the effect of the plane circling while looking down at an angle
        // With zoom applied as scale, we need larger offsets at low zoom, smaller at high zoom
        const effectiveRadius = this.orbitRadius;

        // Base orbit position (ambient drift) - stronger effect at lower zoom
        const orbitOffsetX = Math.cos(this.orbitAngle) * effectiveRadius * 0.3;
        const orbitOffsetY = Math.sin(this.orbitAngle) * effectiveRadius * 0.15;

        // Target camera offset - where we WANT the camera to be
        let targetOffsetX = orbitOffsetX;
        let targetOffsetY = orbitOffsetY;

        // When AI gunner is tracking a target, camera follows to keep target centered
        if (this.aiGunner.enabled && this.aiGunner.currentTarget) {
            const target = this.aiGunner.currentTarget;
            const centerX = this.canvas.width / 2;
            const centerY = this.canvas.height / 2;

            // Calculate offset needed to center the target on screen
            // If target is at world position (x,y), we need offset such that:
            // target.x + offset.x = centerX  =>  offset.x = centerX - target.x
            targetOffsetX = centerX - target.x + orbitOffsetX * 0.5;
            targetOffsetY = centerY - target.y + orbitOffsetY * 0.5;
        }

        // Smoothly interpolate camera to target position
        const cameraSpeed = 0.025; // Smooth, cinematic camera movement
        this.parallaxOffset.x += (targetOffsetX - this.parallaxOffset.x) * cameraSpeed;
        this.parallaxOffset.y += (targetOffsetY - this.parallaxOffset.y) * cameraSpeed;

        // Orbit indicator sync (for UI)
        this.orbitIndicatorAngle = this.orbitAngle;

        // Update camera sway (subtle additional movement)
        this.cameraSwayTime += deltaTime * 0.001;
        this.cameraSway.x = Math.sin(this.cameraSwayTime * 0.3) * (3 / this.zoom);
        this.cameraSway.y = Math.cos(this.cameraSwayTime * 0.4) * (2 / this.zoom);

        // Decay weapon heat
        for (let i = 0; i < this.weaponHeat.length; i++) {
            this.weaponHeat[i] = Math.max(0, this.weaponHeat[i] - this.weaponHeatDecay * deltaTime);
        }

        // Funny speech at higher zoom
        if (this.zoom >= 2) {
            this.updateMaxZoomSpeech(deltaTime);
        }

        // Smooth crosshair movement (lag behind mouse)
        const lagFactor = 1 - Math.pow(1 - this.crosshairLag, deltaTime / 16);
        this.crosshair.x += (this.crosshairTarget.x - this.crosshair.x) * lagFactor;
        this.crosshair.y += (this.crosshairTarget.y - this.crosshair.y) * lagFactor;

        // Handle firing and track weapon heat
        if (this.isFiring) {
            const projectile = this.weaponSystem.fire(this.crosshair.x, this.crosshair.y);
            if (projectile) {
                this.projectiles.push(projectile);
                // Add heat to current weapon
                this.weaponHeat[this.weaponSystem.currentIndex] =
                    Math.min(100, this.weaponHeat[this.weaponSystem.currentIndex] +
                    this.weaponHeatPerShot[this.weaponSystem.currentIndex]);

                // Track howitzer fire time for auto-fire timer
                if (this.weaponSystem.currentIndex === 2) {
                    this.howitzerAutoFire.lastFireTime = performance.now();
                }

                // Radio chatter for weapon firing (throttled in RadioChatter)
                if (this.radioChatter && !projectile.isGatling) {
                    const weaponType = this.weaponSystem.currentIndex === 1 ? 'bofors' : 'howitzer';
                    this.radioChatter.onWeaponFire(weaponType);
                }
            }
        }

        // Radio chatter for gatling fire start
        if (this.isFiring && this.weaponSystem.currentIndex === 0 && this.radioChatter) {
            if (!this._gatlingChatterSent) {
                this.radioChatter.onWeaponFire('gatling');
                this._gatlingChatterSent = true;
            }
        } else {
            this._gatlingChatterSent = false;
        }

        // Update weapon cooldowns
        this.weaponSystem.update(deltaTime);

        // Sync audio state with game state to prevent stuck sounds
        const shouldGatlingBeFiring = this.isFiring && this.weaponSystem.currentIndex === 0;
        this.sounds.syncGatlingState(shouldGatlingBeFiring);

        // Check for reload state changes for radio callouts
        if (this.radioChatter) {
            for (let i = 0; i < 3; i++) {
                const isReloading = this.weaponSystem.isReloading(i);
                if (isReloading && !this.wasReloading[i]) {
                    // Just started reloading
                    this.radioChatter.onReload(this.weaponSystem.weapons[i].name);
                } else if (!isReloading && this.wasReloading[i]) {
                    // Just finished reloading
                    this.radioChatter.onReloadComplete();
                }
                this.wasReloading[i] = isReloading;
            }

            // Low ammo warnings (at 20% ammo)
            for (let i = 0; i < 3; i++) {
                const ammoPercent = this.weaponSystem.getAmmoPercent(i);
                if (ammoPercent > 0 && ammoPercent <= 0.2 && !this.weaponSystem.isReloading(i)) {
                    if (!this._lowAmmoWarned || !this._lowAmmoWarned[i]) {
                        this._lowAmmoWarned = this._lowAmmoWarned || [false, false, false];
                        this._lowAmmoWarned[i] = true;
                        this.radioChatter.onLowAmmo(this.weaponSystem.weapons[i].name);
                    }
                } else if (ammoPercent > 0.2) {
                    // Reset warning when ammo is replenished
                    if (this._lowAmmoWarned) {
                        this._lowAmmoWarned[i] = false;
                    }
                }
            }
        }

        // AI Gunner logic
        if (this.aiGunner.enabled) {
            this.updateAIGunner(deltaTime);
        }

        // Periodic howitzer fire - ensure the big gun fires at least every 20 seconds
        if (this.howitzerAutoFire.enabled && this.aiGunner.enabled) {
            this.updateHowitzerAutoFire();
        }

        // Auto mode switching in Zen mode
        if (this.zenMode && this.autoModeSwitch.enabled) {
            this.updateAutoModeSwitch(deltaTime);
        }

        // Update projectiles
        this.updateProjectiles(deltaTime);

        // Update targets
        this.targetManager.update(deltaTime);

        // Update explosions
        this.updateExplosions(deltaTime);

        // Update bullet holes (fade and remove old ones)
        this.updateBulletHoles();
    }

    updateProjectiles(deltaTime) {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];

            // Update position
            proj.x += proj.vx * deltaTime / 16;
            proj.y += proj.vy * deltaTime / 16;
            proj.traveled += Math.sqrt(proj.vx * proj.vx + proj.vy * proj.vy) * deltaTime / 16;

            // Check if projectile reached target or max range
            const distToTarget = Math.sqrt(
                Math.pow(proj.targetX - proj.x, 2) +
                Math.pow(proj.targetY - proj.y, 2)
            );

            if (distToTarget < 10 || proj.traveled > proj.maxRange) {
                // Convert screen position to world position for game logic
                // Projectiles travel in screen space, but targets exist in world space
                const worldX = proj.x - this.parallaxOffset.x;
                const worldY = proj.y - this.parallaxOffset.y;

                // GATLING ROUNDS - special "boiling ground" effect
                if (proj.isGatling) {
                    // Small dust/dirt kick-up effect
                    const mode = this.thermalRenderer.getMode();
                    this.explosions.push({
                        x: proj.x,
                        y: proj.y,
                        radius: 0,
                        maxRadius: 8 + Math.random() * 6,
                        alpha: 0.7,
                        duration: 200,
                        elapsed: 0,
                        color: '#aa8866',
                        secondaryColor: '#665544',
                        isDust: true
                    });

                    // ADD BULLET HOLE - persists and fades
                    this.bulletHoles.push({
                        x: proj.x,
                        y: proj.y,
                        worldX: worldX,
                        worldY: worldY,
                        size: 2 + Math.random() * 2,
                        createdAt: performance.now(),
                        alpha: 0.9
                    });

                    // Limit bullet holes for performance
                    if (this.bulletHoles.length > this.maxBulletHoles) {
                        this.bulletHoles.shift();
                    }

                    // Occasional spark/ricochet
                    if (Math.random() < 0.4) {
                        this.spawnParticles(proj.x, proj.y, mode.hotColor, 3, {
                            speed: 4,
                            size: 2,
                            life: 0.4,
                            gravity: 0.15
                        });
                    }

                    // Check for hits - always do damage (delay is just for sound effect)
                    const hits = this.targetManager.checkHits(worldX, worldY, proj.explosionRadius, proj.damage);
                    hits.forEach(hit => {
                        if (hit.destroyed) {
                            this.onTargetDestroyed(hit.target);
                        }
                    });
                } else {
                    // Normal explosion for other weapons
                    this.createExplosion(proj.x, proj.y, worldX, worldY, proj.explosionRadius, proj.damage);

                    // Check for hits using world coordinates
                    const hits = this.targetManager.checkHits(worldX, worldY, proj.explosionRadius, proj.damage);
                    hits.forEach(hit => {
                        if (hit.destroyed) {
                            this.onTargetDestroyed(hit.target);
                        }
                    });

                    // Play impact sound
                    if (proj.impactSound) {
                        this.sounds.play(proj.impactSound);
                    }
                }

                // Remove projectile
                this.projectiles.splice(i, 1);
            }
        }
    }

    createExplosion(screenX, screenY, worldX, worldY, radius, damage) {
        // Handle old-style calls with just 4 args (x, y, radius, damage)
        if (arguments.length === 4) {
            worldX = screenX - this.parallaxOffset.x;
            worldY = screenY - this.parallaxOffset.y;
            radius = arguments[2];
            damage = arguments[3];
        }

        const mode = this.thermalRenderer.getMode();
        const isHowitzer = radius >= 140; // Howitzer has 150 radius

        // Visual explosion at screen position
        this.explosions.push({
            x: screenX,
            y: screenY,
            radius: 0,
            maxRadius: radius,
            alpha: 1,
            duration: isHowitzer ? 1200 : 600, // Howitzer explosions last longer
            elapsed: 0,
            color: mode.hotColor,
            secondaryColor: mode.midColor,
            isHowitzer: isHowitzer
        });

        // HOWITZER IMPACT - dramatic effect
        if (isHowitzer) {
            // Subtle but noticeable shake for the big gun
            this.triggerScreenShake(1.5);
            // Bright flash
            this.triggerScreenFlash('#ffffff', 0.35, 300);
            // More particles for debris
            this.spawnParticles(screenX, screenY, mode.hotColor, 40, {
                speed: 6,
                size: 5,
                life: 1.2,
                gravity: 0.06
            });
            // Secondary particles
            this.spawnParticles(screenX, screenY, '#ff8800', 20, {
                speed: 4,
                size: 3,
                life: 0.8,
                gravity: 0.1
            });
        } else if (radius > 100) {
            this.triggerScreenShake(0.5);
        }

        // Brief flash on impact for medium explosions
        if (radius > 60 && !isHowitzer) {
            this.triggerScreenFlash(mode.hotColor, 0.15, 150);
        }

        // Create debris particles
        const particleCount = Math.floor(radius / 4);
        this.spawnParticles(screenX, screenY, mode.hotColor, particleCount, {
            speed: 4,
            size: 3,
            life: 0.8,
            gravity: 0.08
        });

        // Make nearby targets react to explosion using WORLD coordinates
        this.targetManager.reactToExplosion(worldX, worldY, radius);

        // Add funny panicked text bubbles (use screen coords for display)
        this.addPanickedTextBubbles(screenX, screenY, worldX, worldY, radius);
    }

    // Add panicked/funny text bubbles near explosions
    addPanickedTextBubbles(screenX, screenY, worldX, worldY, radius) {
        const panicPhrases = [
            'AAAHH!!', 'RUN!!!', 'BOOM!', '!!!', 'NOPE!',
            'OH NO', 'HELP!', 'MAMA!', '@#$%!', 'WHY?!',
            'ABORT!', 'MEDIC!', '*&^%!', 'YIKES', 'NO NO NO',
            'BYE!!', 'OUCH', 'SPLAT', 'KABOOM', 'REKT'
        ];

        // Find nearby targets that survived (use world coordinates)
        const nearbyTargets = this.targetManager.targets.filter(t => {
            const dist = Math.sqrt(Math.pow(t.x - worldX, 2) + Math.pow(t.y - worldY, 2));
            return dist < radius * 2 && dist > radius * 0.5;
        });

        // Add text bubbles from 1-3 nearby survivors
        const bubblesCount = Math.min(nearbyTargets.length, Math.floor(Math.random() * 3) + 1);
        for (let i = 0; i < bubblesCount; i++) {
            const target = nearbyTargets[i];
            if (target && Math.random() > 0.5) {
                const phrase = panicPhrases[Math.floor(Math.random() * panicPhrases.length)];
                const mode = this.thermalRenderer.getMode();
                // Convert target world position to screen position for text display
                this.addFloatingText(
                    target.x + this.parallaxOffset.x + (Math.random() - 0.5) * 20,
                    target.y + this.parallaxOffset.y - 15,
                    phrase,
                    mode.hotColor,
                    { size: 10, duration: 1200, rise: 25 }
                );
            }
        }
    }

    updateExplosions(deltaTime) {
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            const exp = this.explosions[i];
            exp.elapsed += deltaTime;

            const progress = exp.elapsed / exp.duration;
            exp.radius = exp.maxRadius * Math.min(1, progress * 2);
            exp.alpha = 1 - progress;

            if (exp.elapsed >= exp.duration) {
                this.explosions.splice(i, 1);
            }
        }
    }

    updateBulletHoles() {
        const now = performance.now();

        for (let i = this.bulletHoles.length - 1; i >= 0; i--) {
            const hole = this.bulletHoles[i];
            const age = now - hole.createdAt;

            // Calculate fade based on age
            if (age > this.bulletHoleLifetime) {
                this.bulletHoles.splice(i, 1);
            } else {
                // Fade out over the lifetime
                hole.alpha = 0.9 * (1 - age / this.bulletHoleLifetime);
            }
        }
    }

    // AI Gunner - automatically acquires and engages targets (SMART TACTICAL)
    updateAIGunner(deltaTime) {
        const ai = this.aiGunner;
        const now = performance.now();

        // Handle engagement pause (dramatic effect after kills)
        if (ai.engagementPause > 0) {
            ai.engagementPause -= deltaTime;
            this.isFiring = false;
            return;
        }

        // Zoom cycling for cinematic effect
        if (ai.zoomCycleEnabled && now - ai.lastZoomCycle > ai.zoomCycleInterval) {
            this.cycleZoomForCinematic();
            ai.lastZoomCycle = now;
        }

        // Get targets that are VISIBLE on screen (within canvas bounds)
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const margin = 50; // Small margin outside screen

        const visibleTargets = this.targetManager.targets.filter(target => {
            // Convert world position to screen position
            const screenX = target.x + this.parallaxOffset.x;
            const screenY = target.y + this.parallaxOffset.y;
            // Check if on screen
            return screenX > -margin && screenX < canvasWidth + margin &&
                   screenY > -margin && screenY < canvasHeight + margin;
        });

        // Bunkers are NOT targetable - they represent repositories

        if (visibleTargets.length === 0) {
            ai.currentTarget = null;
            this.isFiring = false;

            // Pan the battlefield slowly when no targets - searching behavior
            this.updateSearchPanning(deltaTime);
            return;
        }

        // Check if current target is still valid AND visible
        if (ai.currentTarget) {
            const stillExists = visibleTargets.find(t => t.id === ai.currentTarget.id);
            if (!stillExists) {
                ai.currentTarget = null;
                ai.targetLockTime = 0;
                // Pause before acquiring new target
                ai.engagementPause = 200;
                return;
            }
        }

        // Deactivate search panning when targets are available
        this.searchPan.active = false;

        // Acquire new target if needed
        if (!ai.currentTarget && now - ai.lastTargetTime > ai.reacquireDelay) {
            let bestTarget = null;
            let bestScore = -1;

            visibleTargets.forEach(target => {
                let score = 0;

                // ERRORS are highest priority
                if (target.isError) score += 200;
                // Then by type
                else if (target.type === 'truck') score += 75;
                else if (target.type === 'technical' || target.type === 'jeep') score += 50;
                else score += 25;

                // Prefer targets from factions with RECENT activity
                if (target.faction && target.faction.lastActivity) {
                    const timeSinceActivity = now - target.faction.lastActivity;
                    if (timeSinceActivity < 5000) {
                        score += 100; // Strong preference for active factions
                    } else if (timeSinceActivity < 15000) {
                        score += 50;
                    }
                }

                // Prefer damaged targets
                score += (1 - target.hp / target.maxHp) * 30;

                // Prefer targets near crosshair (use screen position)
                const screenX = target.x + this.parallaxOffset.x;
                const screenY = target.y + this.parallaxOffset.y;
                const dist = Math.sqrt(
                    Math.pow(screenX - this.crosshair.x, 2) +
                    Math.pow(screenY - this.crosshair.y, 2)
                );
                score -= dist * 0.02;

                // Prefer targets near center of screen (more visible)
                const centerDist = Math.sqrt(
                    Math.pow(screenX - this.canvas.width / 2, 2) +
                    Math.pow(screenY - this.canvas.height / 2, 2)
                );
                score -= centerDist * 0.01;

                if (score > bestScore) {
                    bestScore = score;
                    bestTarget = target;
                }
            });

            if (bestTarget) {
                ai.currentTarget = bestTarget;
                ai.targetLockTime = 0;
                ai.lastTargetTime = now;

                // Smart weapon selection
                this.selectWeaponForTarget(bestTarget);

                // Adjust zoom for target type
                if (ai.preferredZoomByTarget[bestTarget.type]) {
                    const preferredZoom = ai.preferredZoomByTarget[bestTarget.type];
                    if (this.zoom !== preferredZoom && Math.random() > 0.5) {
                        this.setZoom(preferredZoom);
                    }
                }
            }
        }

        // Move crosshair toward target
        if (ai.currentTarget) {
            // Get LIVE target position (target might have moved in orbit)
            let targetWorldX, targetWorldY;

            // If it's a regular target, find the live version
            if (!ai.currentTarget.isBunker) {
                const liveVersion = this.targetManager.targets.find(t => t.id === ai.currentTarget.id);
                if (liveVersion) {
                    ai.currentTarget = liveVersion; // Update reference
                    targetWorldX = liveVersion.x;
                    targetWorldY = liveVersion.y;
                } else {
                    // Target no longer exists
                    ai.currentTarget = null;
                    return;
                }
            } else if (ai.currentTarget.bunkerRef) {
                // For bunkers, get position from the reference
                targetWorldX = ai.currentTarget.bunkerRef.x;
                targetWorldY = ai.currentTarget.bunkerRef.y;
            } else {
                targetWorldX = ai.currentTarget.x;
                targetWorldY = ai.currentTarget.y;
            }

            // Convert world position to SCREEN position (apply parallax offset)
            // This is critical - the crosshair is in screen space!
            const targetScreenX = targetWorldX + this.parallaxOffset.x;
            const targetScreenY = targetWorldY + this.parallaxOffset.y;

            const dx = targetScreenX - this.crosshairTarget.x;
            const dy = targetScreenY - this.crosshairTarget.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > 5) {
                // Smooth crosshair tracking - deliberate movement
                const trackSpeed = ai.crosshairSpeed * (1 + Math.min(dist / 200, 1));
                this.crosshairTarget.x += dx * trackSpeed;
                this.crosshairTarget.y += dy * trackSpeed;
            }

            // Accumulate lock time when close
            if (dist < 40) {
                ai.targetLockTime += deltaTime;
            }

            // Fire when locked
            if (ai.targetLockTime >= ai.minLockTime) {
                if (ai.targetLockTime < ai.minLockTime + 50) {
                    this.sounds.playTargetLock();
                }
                const weapon = this.weaponSystem.currentWeapon;

                if (weapon.isAutoFire) {
                    // BRRRRRT! Long sustained bursts for the minigun
                    // Count nearby infantry to determine burst length
                    const nearbyInfantry = this.targetManager.targets.filter(t => {
                        if (t.type !== 'infantry') return false;
                        const dist = Math.sqrt(
                            Math.pow(t.x - ai.currentTarget.x, 2) +
                            Math.pow(t.y - ai.currentTarget.y, 2)
                        );
                        return dist < 120; // Count infantry within 120px
                    });

                    // Minimum 20 rounds, scale up massively for grouped infantry
                    // If there are 3+ infantry grouped, RAIL THEM ALL with extended burst
                    let burstMax = 20; // Minimum BRRRRT
                    if (ai.currentTarget.type === 'infantry') {
                        burstMax = nearbyInfantry.length >= 3 ?
                            60 + nearbyInfantry.length * 10 : // Extended BRRRRRT for groups
                            30; // Standard infantry burst
                    } else {
                        burstMax = 25; // Vehicles get 25 rounds
                    }

                    if (ai.burstDelay <= 0) {
                        this.isFiring = true;
                        ai.burstCount++;

                        if (ai.burstCount >= burstMax) {
                            this.isFiring = false;
                            ai.burstCount = 0;
                            // Short pause between BRRRT bursts
                            ai.burstDelay = 100 + Math.random() * 150;
                        }
                    } else {
                        this.isFiring = false;
                        ai.burstDelay -= deltaTime;
                    }
                } else {
                    this.isFiring = true;
                }
            } else {
                this.isFiring = false;
            }
        }
    }

    // Periodic howitzer fire - ensures the 105mm fires at least every 20 seconds
    updateHowitzerAutoFire() {
        const now = performance.now();
        const timeSinceLastFire = now - this.howitzerAutoFire.lastFireTime;

        // Check if 20 seconds have passed since last howitzer fire
        if (timeSinceLastFire < this.howitzerAutoFire.minInterval) {
            return;
        }

        // Don't fire if howitzer is reloading
        if (this.weaponSystem.isReloading(2)) {
            return;
        }

        // Don't interrupt active firing
        if (this.isFiring) {
            return;
        }

        // Find a target to hit with howitzer
        const targets = this.targetManager.targets.filter(t => t.type !== 'bunker');

        if (targets.length === 0) {
            // No targets - just reset timer and wait
            this.howitzerAutoFire.lastFireTime = now;
            return;
        }

        // Pick a random target, preferring groups
        let bestTarget = targets[Math.floor(Math.random() * targets.length)];

        // Look for grouped targets (better howitzer value)
        for (const target of targets) {
            const nearbyCount = targets.filter(t => {
                const dist = Math.sqrt(Math.pow(t.x - target.x, 2) + Math.pow(t.y - target.y, 2));
                return dist < 100;
            }).length;

            if (nearbyCount >= 3) {
                bestTarget = target;
                break;
            }
        }

        // Remember current weapon to restore later
        const prevWeapon = this.weaponSystem.currentIndex;

        // Temporarily switch to howitzer
        this.weaponSystem.selectWeapon(2); // Direct call, no sound

        // Fire at the target (convert to screen coords)
        const screenX = bestTarget.x + this.parallaxOffset.x;
        const screenY = bestTarget.y + this.parallaxOffset.y;

        // Fire the howitzer directly at target (don't move crosshair)
        const projectile = this.weaponSystem.fire(screenX, screenY);

        if (projectile) {
            this.projectiles.push(projectile);
            this.weaponHeat[2] = Math.min(100, this.weaponHeat[2] + this.weaponHeatPerShot[2]);

            // Radio callout for periodic fire
            if (this.radioChatter) {
                this.radioChatter.onWeaponFire('howitzer');
            }

            // Emit event for UI
            this.emit('howitzerAutoFire', { target: bestTarget });
        }

        // Update last fire time regardless of success
        this.howitzerAutoFire.lastFireTime = now;

        // Restore previous weapon immediately (no sound, no delay)
        this.weaponSystem.selectWeapon(prevWeapon);
    }

    // Cycle zoom for cinematic effect
    cycleZoomForCinematic() {
        // Prefer interesting zoom levels - mostly zoomed out
        const zoomSequence = [0.5, 1, 2, 1, 0.5, 0.25];
        const currentIdx = zoomSequence.indexOf(this.zoom);
        const nextIdx = (currentIdx + 1) % zoomSequence.length;
        this.setZoom(zoomSequence[nextIdx]);
    }

    // Search panning - slowly pan the battlefield when no targets
    updateSearchPanning(deltaTime) {
        const now = performance.now();
        const sp = this.searchPan;

        // Activate search pan mode
        if (!sp.active) {
            sp.active = true;
            sp.lastChange = now;
            // Start panning toward a random area of the battlefield
            this.pickNewSearchTarget();
        }

        // Periodically pick a new pan target
        if (now - sp.lastChange > sp.changeInterval) {
            this.pickNewSearchTarget();
            sp.lastChange = now;
        }

        // Slowly move crosshair toward search target
        const dx = sp.targetX - this.crosshairTarget.x;
        const dy = sp.targetY - this.crosshairTarget.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 10) {
            this.crosshairTarget.x += dx * sp.speed;
            this.crosshairTarget.y += dy * sp.speed;
        } else {
            // Reached target, pick new one
            this.pickNewSearchTarget();
            sp.lastChange = now;
        }
    }

    // Pick a new random location to pan toward during search
    pickNewSearchTarget() {
        const sp = this.searchPan;
        const margin = 150;

        // Prefer bunker areas if any exist
        const bunkers = this.targetManager.getBunkers();
        if (bunkers.length > 0 && Math.random() > 0.3) {
            // Pan toward a random bunker
            const bunker = bunkers[Math.floor(Math.random() * bunkers.length)];
            sp.targetX = bunker.x + this.parallaxOffset.x + (Math.random() - 0.5) * 200;
            sp.targetY = bunker.y + this.parallaxOffset.y + (Math.random() - 0.5) * 150;
        } else {
            // Pan toward a random area on screen
            sp.targetX = margin + Math.random() * (this.canvas.width - margin * 2);
            sp.targetY = margin + Math.random() * (this.canvas.height - margin * 2);
        }
    }

    // Select best weapon for target type - SMART switching in Zen mode
    selectWeaponForTarget(target) {
        const currentWeaponIdx = this.weaponSystem.currentIndex;
        const currentHeat = this.weaponHeat[currentWeaponIdx];

        // Count nearby targets for group assessment
        const nearbyTargets = this.targetManager.targets.filter(t => {
            const dist = Math.sqrt(Math.pow(t.x - target.x, 2) + Math.pow(t.y - target.y, 2));
            return dist < 80;
        });
        const nearbyVehicles = nearbyTargets.filter(t => ['truck', 'technical', 'jeep'].includes(t.type));
        const nearbyInfantry = nearbyTargets.filter(t => t.type === 'infantry');

        // If current weapon is overheating, switch to coolest effective option
        if (currentHeat > 75) {
            const coolest = this.weaponHeat.indexOf(Math.min(...this.weaponHeat));
            this.selectWeapon(coolest);
            return;
        }

        // HOWITZER (2) - for large groups or when many targets are clustered
        if (nearbyTargets.length >= 5) {
            // Lots of targets grouped together - DROP THE HAMMER
            this.selectWeapon(2);
            return;
        }

        // Weapon selection by target type
        if (target.isError) {
            // ERRORS - Bofors for quick neutralization
            this.selectWeapon(1);
        } else if (target.type === 'truck') {
            // Heavy vehicles - Bofors, or Howitzer if grouped
            if (nearbyVehicles.length >= 2) {
                this.selectWeapon(2); // Howitzer for vehicle groups
            } else {
                this.selectWeapon(1); // Bofors for singles
            }
        } else if (target.type === 'technical' || target.type === 'jeep') {
            // Light vehicles - 40mm Bofors
            this.selectWeapon(1);
        } else if (target.type === 'infantry') {
            // Infantry - GAU-12 Gatling shreds them
            if (nearbyInfantry.length >= 6) {
                // Large infantry group - Howitzer for splash
                this.selectWeapon(2);
            } else if (nearbyInfantry.length >= 3) {
                // Medium group - Bofors splash
                this.selectWeapon(1);
            } else {
                // Individual or small group - BRRRRRT with the Gatling
                this.selectWeapon(0);
            }
        } else {
            // Default - Gatling
            this.selectWeapon(0);
        }
    }

    // Auto switch visual modes in Zen mode
    updateAutoModeSwitch(deltaTime) {
        const now = performance.now();
        if (now - this.autoModeSwitch.lastSwitch > this.autoModeSwitch.interval) {
            this.cycleVisualMode();
            this.autoModeSwitch.lastSwitch = now;
        }
    }

    // Funny speech bubbles at max zoom
    updateMaxZoomSpeech(deltaTime) {
        const now = performance.now();
        if (now - this.lastSpeechTime < 2000) return; // Min 2 seconds between speeches

        // Random chance based on deltaTime
        if (Math.random() > this.maxZoomSpeechChance * deltaTime / 1000) return;

        // Find a target to say something funny
        const targets = this.targetManager.targets;
        if (targets.length === 0) return;

        const target = targets[Math.floor(Math.random() * targets.length)];
        const isVehicle = ['technical', 'jeep', 'truck'].includes(target.type);
        const phrases = isVehicle ? this.funnyPhrases.vehicle : this.funnyPhrases.infantry;
        const phrase = phrases[Math.floor(Math.random() * phrases.length)];

        const mode = this.thermalRenderer.getMode();
        // Convert world to screen coordinates
        const screenX = target.x + this.parallaxOffset.x;
        const screenY = target.y + this.parallaxOffset.y;
        this.addFloatingText(
            screenX + (Math.random() - 0.5) * 30,
            screenY - 20,
            phrase,
            mode.hotColor,
            { size: 10, duration: 2500, rise: 30 }
        );

        this.lastSpeechTime = now;
    }

    // Enable/disable AI gunner
    setAIEnabled(enabled) {
        this.aiGunner.enabled = enabled;
        if (!enabled) {
            this.isFiring = false;
        }
    }

    // Enable Zen mode (full auto with mode switching)
    setZenMode(enabled) {
        this.zenMode = enabled;
        this.aiGunner.enabled = enabled;
        this.autoModeSwitch.enabled = enabled;
        this.autoModeSwitch.lastSwitch = performance.now();
        this.emit('zenModeChanged', enabled);
    }

    // Get weapon heat for UI display
    getWeaponHeat() {
        return [...this.weaponHeat];
    }

    // Get orbit indicator position (0-1 around circle)
    getOrbitPosition() {
        return this.orbitIndicatorAngle / (Math.PI * 2);
    }

    onTargetDestroyed(target) {
        // Record kill in target manager for stats tracking
        this.targetManager.recordKill(target);

        if (target.isFriendly) {
            this.friendlyKills++;
            this.score -= 500;
            this.emit('friendlyFire', {
                target,
                typeName: target.typeName,
                points: -500
            });
        } else {
            this.kills++;
            this.score += target.points;

            // Track recent kills for multi-kill detection
            const now = Date.now();
            this.recentKills = this.recentKills.filter(k => now - k.time < this.multiKillWindow);
            this.recentKills.push({ time: now, target });
            const isMultiKill = this.recentKills.length >= 3;

            // Radio chatter for kill confirmation
            if (this.radioChatter) {
                // Determine target type for callout
                let killType = 'infantry';
                if (target.type === 'vehicle') killType = 'vehicle';
                else if (target.type === 'armor') killType = 'armor';
                else if (target.type === 'structure') killType = 'structure';

                this.radioChatter.onKill(killType, isMultiKill);

                // Reset multi-kill tracking after callout
                if (isMultiKill) {
                    this.recentKills = [];
                }
            }

            // Add dramatic pause after kill for tactical feel
            if (this.aiGunner.enabled) {
                this.aiGunner.engagementPause = 500 + Math.random() * 500;
            }

            this.emit('targetDestroyed', {
                target,
                task: target.task,
                typeName: target.typeName,
                category: target.category,
                project: target.project,
                points: target.points,
                isError: target.isError
            });

            // Kill confirmation text using parent's addFloatingText
            // Convert world position to screen position
            const mode = this.thermalRenderer.getMode();
            const textColor = target.isError ? '#ff4444' : mode.hotColor;
            const prefix = target.isError ? 'ERROR NEUTRALIZED ' : '';
            const screenX = target.x + this.parallaxOffset.x;
            const screenY = target.y + this.parallaxOffset.y;
            this.addFloatingText(screenX, screenY - 20,
                `${prefix}+${target.points}`, textColor, { size: target.isError ? 16 : 14 });
        }

        this.emit('scoreUpdate', this.score);
        this.emit('killStatsUpdate', this.targetManager.getKillStats());

        // Weapon stats
        this.weaponSystem.recordHit();
    }

    // Render loop - override parent
    render() {
        const ctx = this.ctx;

        // Apply screen shake from parent
        ctx.save();
        this.applyScreenShake();

        // Clear and fill background
        this.thermalRenderer.renderBackground(ctx);

        // Apply perspective transformation for angled view
        ctx.save();
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        // Move to center for all transforms
        ctx.translate(centerX, centerY);

        // Apply ZOOM as scale transform
        ctx.scale(this.zoom, this.zoom);

        // Apply bank rotation (plane tilting in turn)
        ctx.rotate(this.bankAngle);

        // Rotate map with orbit - the ground rotates as AC-130 circles
        // Subtract PI/2 so "forward" in orbit points up on screen
        const mapRotation = -this.orbitAngle + Math.PI / 2;
        ctx.rotate(mapRotation * 0.15); // Subtle rotation effect (15% of actual)

        // Apply perspective skew for angled view
        ctx.transform(1, 0, this.perspectiveAngle * Math.sin(this.orbitAngle), 1, 0, 0);

        ctx.translate(-centerX, -centerY + this.horizonOffset);

        // Render ground features with parallax (zoom=1 since already scaled)
        this.thermalRenderer.renderGround(ctx, this.groundFeatures, this.parallaxOffset, 1);

        // Render targets (zoom=1 since already scaled)
        this.targetManager.render(ctx, this.thermalRenderer, this.parallaxOffset, 1);

        // Render bullet holes (before projectiles so they're under them)
        this.renderBulletHoles(ctx);

        // Render projectiles
        this.renderProjectiles(ctx);

        // Render explosions
        this.renderExplosions(ctx);

        // Render particles using parent's method
        this.renderParticles();

        ctx.restore(); // End perspective transform

        // Render crosshair (not affected by perspective/zoom)
        this.thermalRenderer.renderCrosshair(ctx, this.crosshair, this.weaponSystem.currentWeapon);

        // Render floating text using parent's method
        this.renderFloatingTexts();

        // Render thermal effects (scanlines, noise, vignette)
        this.thermalRenderer.renderEffects(ctx);

        // Render screen flash from parent
        this.renderScreenFlash();

        ctx.restore();
    }

    renderBulletHoles(ctx) {
        const mode = this.thermalRenderer.getMode();

        this.bulletHoles.forEach(hole => {
            ctx.save();

            // Update position to follow parallax (holes are in world space)
            const screenX = hole.worldX + this.parallaxOffset.x;
            const screenY = hole.worldY + this.parallaxOffset.y;

            ctx.globalAlpha = hole.alpha;

            // Dark crater/hole
            ctx.beginPath();
            ctx.arc(screenX, screenY, hole.size, 0, Math.PI * 2);
            ctx.fillStyle = '#111111';
            ctx.fill();

            // Slightly larger scorched ring
            ctx.beginPath();
            ctx.arc(screenX, screenY, hole.size * 1.5, 0, Math.PI * 2);
            ctx.strokeStyle = '#333333';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Tiny hot ember in center (fades faster)
            if (hole.alpha > 0.4) {
                ctx.beginPath();
                ctx.arc(screenX, screenY, hole.size * 0.4, 0, Math.PI * 2);
                ctx.fillStyle = mode.hotColor;
                ctx.globalAlpha = (hole.alpha - 0.4) * 2;
                ctx.fill();
            }

            ctx.restore();
        });
    }

    renderProjectiles(ctx) {
        const mode = this.thermalRenderer.getMode();

        this.projectiles.forEach(proj => {
            ctx.save();

            // GATLING - String of pearls effect (bright glowing beads)
            if (proj.isGatling) {
                // LONGER tracer tail for more visible stream
                const tailLength = 8;

                // Outer glow trail
                ctx.beginPath();
                ctx.moveTo(proj.x - proj.vx * tailLength * 1.2, proj.y - proj.vy * tailLength * 1.2);
                ctx.lineTo(proj.x, proj.y);
                ctx.strokeStyle = proj.canHit ? 'rgba(255, 200, 100, 0.3)' : 'rgba(255, 255, 150, 0.2)';
                ctx.lineWidth = proj.size * 4;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Main tracer line
                ctx.beginPath();
                ctx.moveTo(proj.x - proj.vx * tailLength, proj.y - proj.vy * tailLength);
                ctx.lineTo(proj.x, proj.y);
                ctx.strokeStyle = proj.canHit ? mode.hotColor : 'rgba(255, 255, 200, 0.7)';
                ctx.lineWidth = proj.size * 2;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Inner bright core line
                ctx.beginPath();
                ctx.moveTo(proj.x - proj.vx * tailLength * 0.7, proj.y - proj.vy * tailLength * 0.7);
                ctx.lineTo(proj.x, proj.y);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = proj.size;
                ctx.stroke();

                // Bright glowing head (the "pearl") - BIGGER
                ctx.shadowBlur = 25;
                ctx.shadowColor = proj.canHit ? mode.hotColor : '#ffff88';
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.size * 2, 0, Math.PI * 2);
                ctx.fillStyle = proj.canHit ? '#ffffff' : '#ffffcc';
                ctx.fill();

                // Inner hot core
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
                ctx.fillStyle = proj.canHit ? mode.hotColor : '#ffff00';
                ctx.fill();

            } else if (proj.isTracer) {
                // Other weapons tracer
                ctx.beginPath();
                ctx.moveTo(proj.x - proj.vx * 2, proj.y - proj.vy * 2);
                ctx.lineTo(proj.x, proj.y);
                ctx.strokeStyle = mode.hotColor;
                ctx.lineWidth = proj.size;
                ctx.stroke();

                // Glow effect
                ctx.shadowBlur = 10;
                ctx.shadowColor = mode.hotColor;
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
                ctx.fillStyle = mode.hotColor;
                ctx.fill();
            } else {
                // Regular round (smaller, dimmer)
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.size * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = mode.midColor;
                ctx.fill();
            }

            ctx.restore();
        });
    }

    renderExplosions(ctx) {
        this.explosions.forEach(exp => {
            ctx.save();

            // DUST/DIRT effects (gatling impacts)
            if (exp.isDust) {
                // Small dust puff
                ctx.globalAlpha = exp.alpha * 0.6;
                const gradient = ctx.createRadialGradient(
                    exp.x, exp.y, 0,
                    exp.x, exp.y, exp.radius
                );
                gradient.addColorStop(0, exp.color);
                gradient.addColorStop(0.6, exp.secondaryColor);
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                return;
            }

            // SMOKE effects
            if (exp.isSmoke) {
                ctx.globalAlpha = exp.alpha * 0.4;
                const gradient = ctx.createRadialGradient(
                    exp.x, exp.y, 0,
                    exp.x, exp.y, exp.radius
                );
                gradient.addColorStop(0, exp.color);
                gradient.addColorStop(0.7, exp.secondaryColor);
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                return;
            }

            // Outer ring
            ctx.beginPath();
            ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
            ctx.strokeStyle = exp.color;
            ctx.globalAlpha = exp.alpha * 0.5;
            ctx.lineWidth = 3;
            ctx.stroke();

            // Inner fill
            const gradient = ctx.createRadialGradient(
                exp.x, exp.y, 0,
                exp.x, exp.y, exp.radius
            );
            gradient.addColorStop(0, exp.color);
            gradient.addColorStop(0.5, exp.secondaryColor);
            gradient.addColorStop(1, 'transparent');

            ctx.globalAlpha = exp.alpha * 0.7;
            ctx.fillStyle = gradient;
            ctx.fill();

            ctx.restore();
        });
    }
}
