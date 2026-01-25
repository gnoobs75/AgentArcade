// GhostRider - Weapon System
// Manages the three AC-130 weapon systems

export class WeaponSystem {
    constructor(game) {
        this.game = game;

        // Define all three weapons - the MINIGUN is BRRRRRT fast!
        this.weapons = [
            {
                name: '25MM GAU-12',
                shortName: '25MM',
                fireRate: 35,           // BRRRRRT! Super fast minigun fire
                damage: 50,             // Absolutely shreds infantry
                explosionRadius: 30,    // Wider kill radius
                maxAmmo: 3000,
                ammo: 3000,
                isAutoFire: true,
                projectileSpeed: 18,    // Fast tracers
                spread: 0.015,          // Tighter spread for concentrated fire
                tracerInterval: 1,      // Every round is a tracer
                size: 3,                // Bigger tracers for visibility
                impactSound: 'hit_small',
                fireSound: 'gatling',
                crosshair: 'gatling',
                travelTime: 600         // Fast travel
            },
            {
                name: '40MM BOFORS',
                shortName: '40MM',
                fireRate: 500,          // ms between shots
                damage: 70,
                explosionRadius: 55,
                maxAmmo: 256,
                ammo: 256,
                isAutoFire: false,
                projectileSpeed: 8,     // Slower, more visible
                spread: 0,
                tracerInterval: 1,      // All rounds are tracers
                size: 5,
                impactSound: 'hit_medium',
                fireSound: 'cannon',
                crosshair: 'bofors',
                travelTime: 1200        // ms to reach target area
            },
            {
                name: '105MM HOWITZER',
                shortName: '105MM',
                fireRate: 8000,         // 8 seconds between shots - deliberate
                damage: 300,
                explosionRadius: 150,
                maxAmmo: 100,
                ammo: 100,
                isAutoFire: false,
                projectileSpeed: 5,     // Very slow, dramatic drop
                spread: 0,
                tracerInterval: 1,
                size: 10,
                impactSound: 'hit_large',
                fireSound: 'howitzer',
                crosshair: 'howitzer',
                screenShake: 20,
                flashIntensity: 0.4,
                travelTime: 2500        // Long travel for dramatic effect
            }
        ];

        this.currentIndex = 0;
        this.lastFireTime = 0;
        this.roundsFired = 0;
        this.shotsHit = 0;

        // Spin-up state for gatling
        this.gatlingSpinup = 0;
        this.gatlingSpinupTime = 500; // ms to reach full speed
        this.gatlingFiring = false;
        this.gatlingStartTime = 0;
        this.gatlingImpactDelay = 400; // ms delay before rounds start hitting

        // Burst saturation state for gatling - concentrate fire in area
        this.burstRadius = 25; // Radius to saturate with fire
        this.burstIntensity = 0; // Increases during burst for tighter grouping

        // Reload system - infinite ammo with reload delays
        this.reloading = [false, false, false]; // Per-weapon reload state
        this.reloadProgress = [0, 0, 0]; // Per-weapon reload progress
        this.reloadTimes = [3000, 5000, 8000]; // Reload times in ms (GAU-12, Bofors, Howitzer)
    }

    get currentWeapon() {
        return this.weapons[this.currentIndex];
    }

    isReloading(index = this.currentIndex) {
        return this.reloading[index];
    }

    getReloadProgress(index = this.currentIndex) {
        return this.reloadProgress[index] / this.reloadTimes[index];
    }

    selectWeapon(index) {
        if (index >= 0 && index < this.weapons.length) {
            // Stop gatling sound when switching away from it
            if (this.currentIndex === 0 && index !== 0) {
                this.stopGatling();
            }
            this.currentIndex = index;
            // Reset gatling spinup when switching
            this.gatlingSpinup = 0;
        }
    }

    update(deltaTime) {
        // Update gatling spinup and firing state
        if (this.currentIndex === 0 && this.game.isFiring) {
            this.gatlingSpinup = Math.min(1, this.gatlingSpinup + deltaTime / this.gatlingSpinupTime);
        } else {
            this.gatlingSpinup = Math.max(0, this.gatlingSpinup - deltaTime / (this.gatlingSpinupTime * 0.5));
            // Stop gatling sound when not firing
            if (this.gatlingFiring) {
                this.stopGatling();
            }
        }

        // Handle reloading for all weapons
        for (let i = 0; i < this.weapons.length; i++) {
            const weapon = this.weapons[i];

            // Start reload if empty and not already reloading
            if (weapon.ammo <= 0 && !this.reloading[i]) {
                this.reloading[i] = true;
                this.reloadProgress[i] = 0;
            }

            // Progress reload
            if (this.reloading[i]) {
                this.reloadProgress[i] += deltaTime;
                if (this.reloadProgress[i] >= this.reloadTimes[i]) {
                    // Reload complete - refill ammo
                    weapon.ammo = weapon.maxAmmo;
                    this.reloading[i] = false;
                    this.reloadProgress[i] = 0;
                }
            }
        }
    }

    fire(targetX, targetY) {
        const weapon = this.currentWeapon;
        const now = performance.now();

        // Check if reloading
        if (this.reloading[this.currentIndex]) {
            return null; // Can't fire while reloading
        }

        // GATLING GUN - special handling for string of pearls effect
        if (this.currentIndex === 0) {
            return this.fireGatling(targetX, targetY, now);
        }

        // Check cooldown for other weapons
        if (now - this.lastFireTime < weapon.fireRate) {
            return null;
        }

        // Check ammo - if empty, reload will start in update()
        if (weapon.ammo <= 0) {
            return null;
        }

        // Consume ammo
        weapon.ammo--;
        this.lastFireTime = now;
        this.roundsFired++;

        // Calculate spread
        let spreadX = 0;
        let spreadY = 0;
        if (weapon.spread > 0) {
            const angle = Math.random() * Math.PI * 2;
            const magnitude = Math.random() * weapon.spread * 100;
            spreadX = Math.cos(angle) * magnitude;
            spreadY = Math.sin(angle) * magnitude;
        }

        // Final target position with spread
        const finalX = targetX + spreadX;
        const finalY = targetY + spreadY;

        // Calculate projectile velocity
        const startX = this.game.canvas.width / 2;
        const startY = this.game.canvas.height - 50; // Fire from bottom
        const dx = finalX - startX;
        const dy = finalY - startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const vx = (dx / dist) * weapon.projectileSpeed;
        const vy = (dy / dist) * weapon.projectileSpeed;

        // Determine if this is a tracer round
        const isTracer = (this.roundsFired % weapon.tracerInterval) === 0;

        // Play fire sound
        this.game.sounds.play(weapon.fireSound);

        // Muzzle flash for big weapons (minimal - we're high up in AC-130)
        if (weapon.flashIntensity) {
            this.game.triggerScreenFlash('#ffffff', weapon.flashIntensity * 0.3, 100);
        }

        // Return projectile data
        return {
            x: startX,
            y: startY,
            vx,
            vy,
            targetX: finalX,
            targetY: finalY,
            damage: weapon.damage,
            explosionRadius: weapon.explosionRadius,
            size: weapon.size,
            isTracer,
            traveled: 0,
            maxRange: dist + 50,
            impactSound: weapon.impactSound,
            weaponType: weapon.shortName
        };
    }

    // Gatling gun - continuous BRRRRT with concentrated burst saturation
    fireGatling(targetX, targetY, now) {
        const weapon = this.weapons[0];

        // Start gatling firing if not already
        if (!this.gatlingFiring) {
            this.gatlingFiring = true;
            this.gatlingStartTime = now;
            this.burstIntensity = 0;
            // Start the BRRRRT sound
            this.game.sounds.startGatlingBrrrt();
        }

        // Check cooldown - very fast fire rate
        let effectiveFireRate = weapon.fireRate;
        if (this.gatlingSpinup < 1) {
            effectiveFireRate = weapon.fireRate / Math.max(0.3, this.gatlingSpinup);
        }

        if (now - this.lastFireTime < effectiveFireRate) {
            return null;
        }

        // Check ammo
        if (weapon.ammo <= 0) {
            return null;
        }

        // Calculate time since firing started
        const firingDuration = now - this.gatlingStartTime;

        // Delay before rounds actually hit (sound comes first!)
        const roundsCanHit = firingDuration > this.gatlingImpactDelay;

        // Burst intensity increases over time - fire gets more concentrated
        this.burstIntensity = Math.min(1, this.burstIntensity + 0.02);

        // Consume ammo
        weapon.ammo--;
        this.lastFireTime = now;
        this.roundsFired++;

        // CONCENTRATED BURST PATTERN - saturate the area around target
        // Start with wider spread, tighten up as burst continues
        const currentRadius = this.burstRadius * (1.5 - this.burstIntensity);

        // Random position within burst radius - creates "boiling ground" effect
        const burstAngle = Math.random() * Math.PI * 2;
        const burstDist = Math.random() * currentRadius;
        const burstOffsetX = Math.cos(burstAngle) * burstDist;
        const burstOffsetY = Math.sin(burstAngle) * burstDist;

        // Final target position - concentrated around the target
        const finalX = targetX + burstOffsetX;
        const finalY = targetY + burstOffsetY;

        // Calculate projectile velocity
        const startX = this.game.canvas.width / 2;
        const startY = this.game.canvas.height - 50;
        const dx = finalX - startX;
        const dy = finalY - startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const vx = (dx / dist) * weapon.projectileSpeed;
        const vy = (dy / dist) * weapon.projectileSpeed;

        // Every round is a tracer for string of pearls effect
        const isTracer = true;

        // Return projectile data - always include full damage, canHit controls if it applies
        return {
            x: startX,
            y: startY,
            vx,
            vy,
            targetX: finalX,
            targetY: finalY,
            damage: weapon.damage, // Always full damage
            explosionRadius: weapon.explosionRadius,
            size: weapon.size,
            isTracer,
            traveled: 0,
            maxRange: dist + 50,
            impactSound: weapon.impactSound,
            weaponType: weapon.shortName,
            isGatling: true,
            canHit: roundsCanHit,
            createdAt: now,
            impactDelay: this.gatlingImpactDelay
        };
    }

    // Stop gatling firing
    stopGatling() {
        this.gatlingFiring = false;
        this.burstIntensity = 0;
        // Always call stop on sound system to ensure cleanup
        this.game.sounds.stopGatlingBrrrt();
    }

    recordHit() {
        this.shotsHit++;
    }

    getAccuracy() {
        if (this.roundsFired === 0) return 0;
        return this.shotsHit / this.roundsFired;
    }

    getCooldownPercent() {
        const weapon = this.currentWeapon;
        const now = performance.now();
        const elapsed = now - this.lastFireTime;
        return Math.min(1, elapsed / weapon.fireRate);
    }

    getAmmoPercent(index = this.currentIndex) {
        const weapon = this.weapons[index];
        return weapon.ammo / weapon.maxAmmo;
    }

    resupply() {
        this.weapons.forEach(weapon => {
            weapon.ammo = weapon.maxAmmo;
        });
    }
}
