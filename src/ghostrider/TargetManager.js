// GhostRider - Target Manager
// Handles Bunkers, agent spawning from bunkers, ghosts, and graveyard tracking

export class TargetManager {
    constructor(game) {
        this.game = game;
        this.targets = [];
        this.bunkers = [];  // Fortified bunkers for each faction/repo
        this.ghosts = []; // Ghosts flying to graveyard
        this.bodies = [];  // Dead bodies on the ground
        this.wounded = []; // Crawling wounded
        this.scorchMarks = []; // Heat signatures from explosions
        this.debris = [];  // Flying body parts and debris
        this.maxTargets = 80; // More targets for zoomed out view

        // Graveyard position (left side, will be updated by UI)
        this.graveyardPos = { x: 30, y: 400 };

        // Faction tracking (repositories)
        this.factions = new Map();
        this.factionColors = [
            '#ff4444', '#ff8800', '#ffff00', '#00ff88',
            '#00ffff', '#8888ff', '#ff66ff', '#ff6666'
        ];

        // Bunker positions spread across a large battlefield
        // Wide spacing to create sense of scale as AC-130 circles
        this.bunkerPositions = [
            // Far corners - distant outposts
            { x: 100, y: 100 },
            { x: 1100, y: 100 },
            { x: 100, y: 700 },
            { x: 1100, y: 700 },
            // Mid-field positions
            { x: 350, y: 250 },
            { x: 850, y: 250 },
            { x: 350, y: 550 },
            { x: 850, y: 550 },
            // Central firebase
            { x: 600, y: 400 },
            // Forward positions
            { x: 600, y: 150 },
            { x: 600, y: 650 },
            { x: 200, y: 400 },
            { x: 1000, y: 400 },
        ];
        this.nextBunkerPosition = 0;

        // Kill statistics by category
        this.killStats = {
            infantry: 0,
            vehicles: 0,
            armor: 0,
            structures: 0,
            errors: 0
        };

        // Tool usage tracking
        this.toolCounts = {};

        // Tool to target type mapping - units spawn from bunkers
        // Infantry HP is LOW - they go down fast with a few rounds or one Bofors hit
        // Movement speeds reduced significantly for slower, more cinematic gameplay
        this.toolMapping = {
            // Infantry - VERY LOW HP, very slow movement, easy targets (speeds reduced ~70%)
            'Read': { type: 'infantry', category: 'infantry', hp: 8, points: 15, speed: 0.006, size: 6 },
            'Write': { type: 'infantry', category: 'infantry', hp: 10, points: 20, speed: 0.005, size: 6 },
            'Edit': { type: 'infantry', category: 'infantry', hp: 8, points: 15, speed: 0.006, size: 6 },
            'Grep': { type: 'infantry', category: 'infantry', hp: 6, points: 10, speed: 0.007, size: 5 },
            'Glob': { type: 'infantry', category: 'infantry', hp: 6, points: 10, speed: 0.006, size: 5 },
            'LS': { type: 'infantry', category: 'infantry', hp: 5, points: 8, speed: 0.008, size: 5 },
            'NotebookEdit': { type: 'infantry', category: 'infantry', hp: 8, points: 12, speed: 0.006, size: 5 },

            // Vehicles - tougher, need Bofors or sustained gatling
            'Bash': { type: 'technical', category: 'vehicles', hp: 60, points: 50, speed: 0.08, size: 15 },
            'WebFetch': { type: 'technical', category: 'vehicles', hp: 55, points: 45, speed: 0.09, size: 14 },
            'WebSearch': { type: 'jeep', category: 'vehicles', hp: 45, points: 40, speed: 0.1, size: 12 },

            // Heavy operations - need Bofors/Howitzer
            'Task': { type: 'truck', category: 'armor', hp: 100, points: 75, speed: 0.05, size: 18 },
            'TodoWrite': { type: 'truck', category: 'armor', hp: 80, points: 60, speed: 0.06, size: 16 },
            'AskUserQuestion': { type: 'jeep', category: 'vehicles', hp: 50, points: 40, speed: 0.08, size: 14 },

            // ERRORS - Medium HP, high value targets
            'error': { type: 'error', category: 'errors', hp: 40, points: 150, speed: 0.04, size: 12, isError: true },

            // Default
            'default': { type: 'infantry', category: 'infantry', hp: 6, points: 15, speed: 0.02, size: 6 }
        };

        // Target type visuals
        this.typeVisuals = {
            infantry: { shape: 'humanoid', heatSignature: 0.9, animation: 'walk' },
            technical: { shape: 'vehicle', heatSignature: 0.7, animation: 'drive' },
            jeep: { shape: 'vehicle_small', heatSignature: 0.65, animation: 'drive' },
            truck: { shape: 'vehicle_long', heatSignature: 0.75, animation: 'drive' },
            bunker: { shape: 'bunker', heatSignature: 0.6, animation: 'idle' },
            error: { shape: 'error', heatSignature: 1.0, animation: 'pulse' }
        };
    }

    // Spawn or get bunker for a faction (repo)
    getOrCreateBunker(faction) {
        // Check if faction already has an active bunker
        let bunker = this.bunkers.find(b => b.faction.name === faction.name && b.active);

        // Check for destroyed bunker that needs respawning
        let destroyedBunker = this.bunkers.find(b => b.faction.name === faction.name && !b.active);

        if (!bunker) {
            // Get next bunker position (or reuse old position if respawning)
            let pos;
            if (destroyedBunker) {
                // Spawn new bunker near the old one (reinforcements arrived!)
                pos = {
                    x: destroyedBunker.x + (Math.random() - 0.5) * 100,
                    y: destroyedBunker.y + (Math.random() - 0.5) * 100
                };
                // Remove the old destroyed bunker
                const idx = this.bunkers.indexOf(destroyedBunker);
                if (idx > -1) this.bunkers.splice(idx, 1);
            } else {
                pos = this.bunkerPositions[this.nextBunkerPosition % this.bunkerPositions.length];
                this.nextBunkerPosition++;
            }

            // Reinforced bunkers are tougher after being rebuilt
            const reinforcementLevel = destroyedBunker ? (destroyedBunker.reinforcementLevel || 0) + 1 : 0;
            const baseHp = 800 + (reinforcementLevel * 200); // Each rebuild adds 200 HP

            // Create bunker - fortified structure that spawns troops
            bunker = {
                id: `bunker-${faction.name}-${Date.now()}`,
                x: pos.x,
                y: pos.y,
                hp: baseHp,
                maxHp: baseHp,
                size: 40 + (reinforcementLevel * 5), // Slightly bigger each time
                type: 'bunker',
                faction: faction,
                color: faction.color,
                visuals: this.typeVisuals.bunker,
                animationTime: 0,
                active: true,     // Ready to spawn troops
                spawnQueue: [],   // Tasks waiting to spawn
                lastSpawn: 0,
                spawnCooldown: Math.max(300, 600 - reinforcementLevel * 50), // Faster spawns
                // Visual state
                smoke: [],
                damage: 0,
                // Spawn tracking
                totalSpawned: 0,
                vehicleSpawnCounter: 0,
                reinforcementLevel: reinforcementLevel,
                isRespawn: !!destroyedBunker
            };

            this.bunkers.push(bunker);

            if (destroyedBunker) {
                this.game.emit('bunkerRespawned', { bunker, faction, level: reinforcementLevel });
            } else {
                this.game.emit('bunkerDeployed', { bunker, faction });
            }
        }

        return bunker;
    }

    spawnFromTask(task) {
        if (this.targets.length >= this.maxTargets) {
            this.targets.shift();
        }

        // Check if this is an error
        const isError = task.isError || task.type === 'error' || task.status === 'error';
        const toolName = isError ? 'error' : (task.tool || task.type || 'default');
        const mapping = this.toolMapping[toolName] || this.toolMapping['default'];

        // Track tool usage
        this.toolCounts[toolName] = (this.toolCounts[toolName] || 0) + 1;

        // Get or create faction for this project
        const projectName = task.project || task.session || 'Unknown';
        const faction = this.getOrCreateFaction(projectName);

        // Get or create bunker for this faction
        const bunker = this.getOrCreateBunker(faction);

        // Queue the spawn on the bunker
        bunker.spawnQueue.push({
            task,
            mapping,
            toolName,
            isError,
            faction
        });

        faction.total++;
    }

    // Actually spawn an agent from bunker
    spawnAgentFromBunker(bunker, spawnData) {
        const { task, mapping, toolName, isError, faction } = spawnData;

        // Spawn position - emerge from bunker at random angle
        const spawnAngle = Math.random() * Math.PI * 2;
        const orbitRadius = 120 + Math.random() * 150; // Distance from bunker - spread out wide
        const x = bunker.x + Math.cos(spawnAngle) * (bunker.size + 10);
        const y = bunker.y + Math.sin(spawnAngle) * (bunker.size + 10);

        // Orbital parameters - units will circle their bunker EXTREMELY slowly for cinematic effect
        const orbitSpeed = (0.000015 + Math.random() * 0.000025) * (Math.random() > 0.5 ? 1 : -1); // Glacial patrol (was 0.00005-0.00013)
        const orbitAngle = spawnAngle; // Starting angle in orbit

        // Occasionally spawn vehicles instead of infantry
        let actualMapping = mapping;
        bunker.totalSpawned++;
        bunker.vehicleSpawnCounter++;

        // Every 5 infantry spawns, chance to spawn a vehicle instead
        if (bunker.vehicleSpawnCounter >= 5 && mapping.category === 'infantry' && Math.random() > 0.5) {
            bunker.vehicleSpawnCounter = 0;
            // Upgrade to a vehicle
            const vehicleTypes = ['technical', 'jeep', 'truck'];
            const vehicleType = vehicleTypes[Math.floor(Math.random() * vehicleTypes.length)];
            actualMapping = this.toolMapping['Bash']; // Use technical mapping
            if (vehicleType === 'truck') actualMapping = this.toolMapping['Task'];
            else if (vehicleType === 'jeep') actualMapping = this.toolMapping['WebSearch'];
        }

        // Vehicles orbit at larger radius, infantry closer
        const isVehicle = ['technical', 'jeep', 'truck'].includes(actualMapping.type);
        const targetOrbitRadius = isVehicle ? (180 + Math.random() * 100) : orbitRadius;

        const target = {
            id: Date.now() + Math.random(),
            x, y,
            // Orbital movement parameters
            orbitCenterX: bunker.x,
            orbitCenterY: bunker.y,
            orbitRadius: targetOrbitRadius,
            orbitAngle: orbitAngle,
            orbitSpeed: orbitSpeed * (isVehicle ? 0.7 : 1), // Vehicles orbit slower
            // For panic state
            vx: 0,
            vy: 0,
            hp: actualMapping.hp,
            maxHp: actualMapping.hp,
            points: actualMapping.points,
            size: actualMapping.size,
            type: actualMapping.type,
            category: actualMapping.category,
            typeName: this.getTypeName(actualMapping.type),
            isError: isError || false,
            task,
            tool: toolName,
            project: faction.name,
            faction: faction,
            bunker: bunker,
            visuals: this.typeVisuals[actualMapping.type] || this.typeVisuals['infantry'],
            animationTime: 0,
            strobeTime: 0,
            distance: 600 + Math.random() * 300
        };

        faction.active++;
        this.targets.push(target);

        // Add spawn effect on bunker
        bunker.animationTime = 0;

        return target;
    }

    getOrCreateFaction(name) {
        if (!this.factions.has(name)) {
            const colorIndex = this.factions.size % this.factionColors.length;
            this.factions.set(name, {
                name: name,
                color: this.factionColors[colorIndex],
                kills: 0,
                active: 0,
                total: 0,
                ghosts: 0,  // Souls in graveyard
                tools: {},  // Tool breakdown
                lastActivity: Date.now()
            });
        }
        return this.factions.get(name);
    }

    recordKill(target) {
        // Update category stats
        if (target.category && this.killStats.hasOwnProperty(target.category)) {
            this.killStats[target.category]++;
        }

        // Update faction stats
        if (target.faction) {
            target.faction.kills++;
            target.faction.active = Math.max(0, target.faction.active - 1);
            target.faction.ghosts++;

            // Track tool usage for this faction
            if (target.tool) {
                target.faction.tools[target.tool] = (target.faction.tools[target.tool] || 0) + 1;
            }
        }

        // Create ghost that flies to graveyard
        this.createGhost(target);

        // Create body on the ground (infantry only)
        if (target.type === 'infantry') {
            this.createBody(target);
            // Sometimes create wounded instead
            if (Math.random() > 0.7) {
                this.createWounded(target);
            }
        }

        // Vehicles spawn survivors (crawling/running infantry) with smoke
        if (['technical', 'jeep', 'truck'].includes(target.type)) {
            this.createVehicleWreck(target);
        }
    }

    // Create burning wreck with escaping survivors
    createVehicleWreck(vehicle) {
        // Number of survivors based on vehicle size
        const survivorCount = vehicle.type === 'truck' ? 3 + Math.floor(Math.random() * 3) :
                             vehicle.type === 'technical' ? 2 + Math.floor(Math.random() * 2) :
                             1 + Math.floor(Math.random() * 2);

        // Spawn panicked infantry survivors
        for (let i = 0; i < survivorCount; i++) {
            const escapeAngle = Math.random() * Math.PI * 2;
            const escapeSpeed = 0.3 + Math.random() * 0.4;
            const escapeDist = vehicle.size + 10 + Math.random() * 20;

            // Some are wounded (crawling), others run
            const isWounded = Math.random() > 0.5;

            if (isWounded) {
                // Create crawling wounded
                this.wounded.push({
                    x: vehicle.x + Math.cos(escapeAngle) * escapeDist,
                    y: vehicle.y + Math.sin(escapeAngle) * escapeDist,
                    angle: escapeAngle,
                    vx: Math.cos(escapeAngle) * 0.15,
                    vy: Math.sin(escapeAngle) * 0.15,
                    size: 5,
                    life: 6000 + Math.random() * 4000,
                    crawlPhase: Math.random() * Math.PI * 2,
                    faction: vehicle.faction,
                    fromVehicle: true
                });
            } else {
                // Create panicked running survivor as actual target
                const survivor = {
                    id: Date.now() + Math.random(),
                    x: vehicle.x + Math.cos(escapeAngle) * escapeDist,
                    y: vehicle.y + Math.sin(escapeAngle) * escapeDist,
                    orbitCenterX: vehicle.x,
                    orbitCenterY: vehicle.y,
                    orbitRadius: 50 + Math.random() * 100,
                    orbitAngle: escapeAngle,
                    orbitSpeed: (0.0003 + Math.random() * 0.0003) * (Math.random() > 0.5 ? 1 : -1),
                    vx: Math.cos(escapeAngle) * escapeSpeed * 8,
                    vy: Math.sin(escapeAngle) * escapeSpeed * 8,
                    hp: 8,
                    maxHp: 8,
                    points: 10,
                    size: 5,
                    type: 'infantry',
                    category: 'infantry',
                    typeName: 'SURVIVOR',
                    isError: false,
                    task: vehicle.task,
                    tool: vehicle.tool,
                    project: vehicle.project,
                    faction: vehicle.faction,
                    bunker: vehicle.bunker,
                    visuals: this.typeVisuals.infantry,
                    animationTime: 0,
                    strobeTime: 0,
                    distance: 600,
                    isPanicked: true,
                    panicTime: 3000 + Math.random() * 2000,
                    fromVehicle: true
                };

                this.targets.push(survivor);
                if (vehicle.faction) {
                    vehicle.faction.active++;
                }
            }
        }

        // Create burning wreck with smoke
        this.createBurningWreck(vehicle);
    }

    // Create burning vehicle wreck that smokes and fades
    createBurningWreck(vehicle) {
        // Add vehicle body as burning wreck
        this.bodies.push({
            x: vehicle.x,
            y: vehicle.y,
            angle: Math.random() * 0.3 - 0.15,  // Slight tilt
            size: vehicle.size,
            life: 25000,  // Burns for 25 seconds
            alpha: 1,
            type: vehicle.type,
            faction: vehicle.faction,
            isBurning: true,
            smokeTimer: 0,
            fireIntensity: 1
        });

        // Initial explosion debris
        this.createDebris(vehicle.x, vehicle.y, 8 + Math.floor(Math.random() * 6));

        // Create initial scorch mark
        this.createScorchMark(vehicle.x, vehicle.y, vehicle.size * 1.5);
    }

    createGhost(target) {
        const ghost = {
            x: target.x,
            y: target.y,
            targetX: this.graveyardPos.x,
            targetY: this.graveyardPos.y,
            alpha: 0.8,
            size: target.size * 0.5,
            color: target.faction?.color || '#ffffff',
            faction: target.faction,
            speed: 2 + Math.random(),
            wobble: Math.random() * Math.PI * 2,
            tool: target.tool
        };

        this.ghosts.push(ghost);
    }

    createBody(target) {
        this.bodies.push({
            x: target.x,
            y: target.y,
            angle: Math.random() * Math.PI * 2,
            size: target.size,
            life: 15000, // 15 seconds
            alpha: 1,
            type: target.type,
            faction: target.faction
        });
    }

    createWounded(target) {
        const crawlAngle = Math.random() * Math.PI * 2;
        this.wounded.push({
            x: target.x + (Math.random() - 0.5) * 20,
            y: target.y + (Math.random() - 0.5) * 20,
            angle: crawlAngle,
            vx: Math.cos(crawlAngle) * 0.2,
            vy: Math.sin(crawlAngle) * 0.2,
            size: target.size * 0.8,
            life: 8000, // Crawl for 8 seconds then expire
            crawlPhase: 0,
            faction: target.faction
        });
    }

    createScorchMark(x, y, radius) {
        this.scorchMarks.push({
            x, y,
            radius: radius * 0.8,
            life: 20000, // Fades over 20 seconds
            alpha: 0.6
        });
    }

    createDebris(x, y, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 4;
            this.debris.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2, // Arc upward
                gravity: 0.15,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.3,
                size: 2 + Math.random() * 4,
                life: 2000,
                type: Math.random() > 0.5 ? 'limb' : 'chunk'
            });
        }
    }

    update(deltaTime) {
        const now = performance.now();

        // Update bunkers
        for (const bunker of this.bunkers) {
            bunker.animationTime += deltaTime;

            // Update bunker damage visual
            bunker.damage = 1 - (bunker.hp / bunker.maxHp);

            // Add smoke particles if damaged
            if (bunker.damage > 0.3 && Math.random() < bunker.damage * 0.1) {
                bunker.smoke.push({
                    x: bunker.x + (Math.random() - 0.5) * bunker.size,
                    y: bunker.y - bunker.size / 2,
                    vx: (Math.random() - 0.5) * 0.5,
                    vy: -0.5 - Math.random() * 0.5,
                    life: 1,
                    size: 5 + Math.random() * 10
                });
            }

            // Update smoke particles
            for (let i = bunker.smoke.length - 1; i >= 0; i--) {
                const smoke = bunker.smoke[i];
                smoke.x += smoke.vx;
                smoke.y += smoke.vy;
                smoke.life -= 0.02;
                smoke.size *= 1.02;
                if (smoke.life <= 0) {
                    bunker.smoke.splice(i, 1);
                }
            }

            // Spawn agents from queue
            if (bunker.active && bunker.spawnQueue.length > 0) {
                if (now - bunker.lastSpawn > bunker.spawnCooldown) {
                    const spawnData = bunker.spawnQueue.shift();
                    this.spawnAgentFromBunker(bunker, spawnData);
                    bunker.lastSpawn = now;
                    // Update faction last activity time
                    bunker.faction.lastActivity = now;
                }
            }
            // Bunkers are invulnerable - they represent repositories
        }

        // Update targets
        for (let i = this.targets.length - 1; i >= 0; i--) {
            const target = this.targets[i];

            // Initialize fatigue if not set
            if (target.fatigue === undefined) {
                target.fatigue = 0;
                target.baseOrbitSpeed = target.orbitSpeed;
            }

            // Check if this target is being targeted by AI gunner
            const isBeingTargeted = this.game.aiGunner?.currentTarget === target;

            // Infantry fatigue system - they tire out when under fire
            if (target.type === 'infantry') {
                if (isBeingTargeted || target.hp < target.maxHp) {
                    // Increase fatigue when targeted or damaged
                    target.fatigue = Math.min(1, target.fatigue + deltaTime * 0.0008);
                } else {
                    // Slowly recover when not targeted
                    target.fatigue = Math.max(0, target.fatigue - deltaTime * 0.0001);
                }

                // Apply fatigue to movement - slows to 10% speed at max fatigue
                const fatigueMultiplier = 1 - (target.fatigue * 0.9);
                target.orbitSpeed = target.baseOrbitSpeed * fatigueMultiplier;
            }

            // Update panic state
            if (target.isPanicked && target.panicTime > 0) {
                target.panicTime -= deltaTime;
                // Panic movement - run away! (but slower when fatigued)
                const panicSpeedMult = target.type === 'infantry' ? (1 - target.fatigue * 0.7) : 1;
                target.x += target.vx * deltaTime / 16 * panicSpeedMult;
                target.y += target.vy * deltaTime / 16 * panicSpeedMult;
                target.vx *= 0.98;
                target.vy *= 0.98;

                if (target.panicTime <= 0) {
                    target.isPanicked = false;
                    // Reset orbit center to current position's nearest bunker point
                    target.orbitCenterX = target.bunker ? target.bunker.x : target.x;
                    target.orbitCenterY = target.bunker ? target.bunker.y : target.y;
                    target.orbitAngle = Math.atan2(target.y - target.orbitCenterY, target.x - target.orbitCenterX);
                }
            } else {
                // Normal orbital movement - circle around bunker
                target.orbitAngle += target.orbitSpeed * deltaTime;

                // Calculate new position on orbit
                target.x = target.orbitCenterX + Math.cos(target.orbitAngle) * target.orbitRadius;
                target.y = target.orbitCenterY + Math.sin(target.orbitAngle) * target.orbitRadius;
            }

            // Keep within bounds
            const margin = 50;
            const maxX = this.game.canvas.width - margin;
            const maxY = this.game.canvas.height - margin;
            target.x = Math.max(margin, Math.min(maxX, target.x));
            target.y = Math.max(margin, Math.min(maxY, target.y));

            // Infantry avoid buildings
            if (target.type === 'infantry') {
                this.avoidBuildings(target);
            }

            target.animationTime += deltaTime;
            target.strobeTime += deltaTime;
        }

        // Update ghosts flying to graveyard
        for (let i = this.ghosts.length - 1; i >= 0; i--) {
            const ghost = this.ghosts[i];

            // Move toward graveyard with wobble
            const dx = ghost.targetX - ghost.x;
            const dy = ghost.targetY - ghost.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist > 5) {
                ghost.wobble += 0.1;
                const wobbleX = Math.sin(ghost.wobble) * 2;
                const wobbleY = Math.cos(ghost.wobble * 0.7) * 1;

                ghost.x += (dx / dist) * ghost.speed + wobbleX * 0.1;
                ghost.y += (dy / dist) * ghost.speed + wobbleY * 0.1;
                ghost.alpha -= 0.002;
            } else {
                // Reached graveyard
                ghost.alpha -= 0.05;
            }

            // Remove faded ghosts
            if (ghost.alpha <= 0) {
                this.ghosts.splice(i, 1);
            }
        }

        // Update bodies (fade over time)
        for (let i = this.bodies.length - 1; i >= 0; i--) {
            const body = this.bodies[i];
            body.life -= deltaTime;

            // Handle burning wrecks
            if (body.isBurning) {
                body.smokeTimer += deltaTime;
                if (!body.secondaryTimer) body.secondaryTimer = 0;
                body.secondaryTimer += deltaTime;

                // Fire intensity decreases over time
                body.fireIntensity = Math.max(0, body.life / 25000);

                // Spawn smoke particles periodically
                if (body.smokeTimer > 100 && body.fireIntensity > 0.1) {
                    body.smokeTimer = 0;

                    // Add smoke to game explosions array for rendering
                    this.game.explosions.push({
                        x: body.x + (Math.random() - 0.5) * body.size + this.game.parallaxOffset.x,
                        y: body.y - body.size * 0.5 + this.game.parallaxOffset.y,
                        radius: 0,
                        maxRadius: 15 + Math.random() * 20,
                        alpha: 0.4 * body.fireIntensity,
                        duration: 2000,
                        elapsed: 0,
                        color: '#666666',
                        secondaryColor: '#333333',
                        isSmoke: true
                    });
                }

                // SECONDARY EXPLOSIONS - random cook-offs from ammo/fuel
                if (body.secondaryTimer > 2000 && body.fireIntensity > 0.3) {
                    // Random chance of secondary explosion every 2 seconds
                    if (Math.random() < 0.15) {
                        body.secondaryTimer = 0;
                        const offsetX = (Math.random() - 0.5) * body.size;
                        const offsetY = (Math.random() - 0.5) * body.size * 0.5;

                        // Create explosion effect
                        this.game.explosions.push({
                            x: body.x + offsetX + this.game.parallaxOffset.x,
                            y: body.y + offsetY + this.game.parallaxOffset.y,
                            radius: 0,
                            maxRadius: 30 + Math.random() * 40,
                            alpha: 0.9,
                            duration: 800,
                            elapsed: 0,
                            color: '#ff8800',
                            secondaryColor: '#ff4400'
                        });

                        // Create debris from secondary explosion
                        this.createDebris(body.x + offsetX, body.y + offsetY, 3 + Math.floor(Math.random() * 4));

                        // Play explosion sound
                        if (this.game.sounds) {
                            this.game.sounds.play('hit_small');
                        }

                        // Radio chatter for secondary explosion
                        if (this.game.radioChatter) {
                            this.game.radioChatter.onSecondaryExplosion();
                        }

                        // Screen shake
                        if (this.game.addScreenShake) {
                            this.game.addScreenShake(3);
                        }
                    }
                    body.secondaryTimer = 0;
                }

                // BIG final explosion when fire is dying (ammo cook-off)
                if (!body.finalExplosion && body.life < 8000 && body.life > 7500 && Math.random() < 0.5) {
                    body.finalExplosion = true;

                    // Large secondary explosion
                    this.game.explosions.push({
                        x: body.x + this.game.parallaxOffset.x,
                        y: body.y + this.game.parallaxOffset.y,
                        radius: 0,
                        maxRadius: 60 + Math.random() * 40,
                        alpha: 1,
                        duration: 1200,
                        elapsed: 0,
                        color: '#ffff00',
                        secondaryColor: '#ff6600'
                    });

                    // Lots of debris
                    this.createDebris(body.x, body.y, 8 + Math.floor(Math.random() * 6));

                    // Bigger sound
                    if (this.game.sounds) {
                        this.game.sounds.play('hit_medium');
                    }

                    // Screen shake
                    if (this.game.addScreenShake) {
                        this.game.addScreenShake(8);
                    }
                }

                // Fade faster at the end
                if (body.life < 5000) {
                    body.alpha = body.life / 5000;
                }
            } else {
                // Start fading in last 3 seconds
                if (body.life < 3000) {
                    body.alpha = body.life / 3000;
                }
            }

            if (body.life <= 0) {
                this.bodies.splice(i, 1);
            }
        }

        // Update wounded (crawling)
        for (let i = this.wounded.length - 1; i >= 0; i--) {
            const w = this.wounded[i];
            w.life -= deltaTime;
            w.crawlPhase += deltaTime * 0.005;

            // Crawl movement
            w.x += w.vx * deltaTime / 16;
            w.y += w.vy * deltaTime / 16;

            // Occasionally change direction
            if (Math.random() < 0.01) {
                const newAngle = w.angle + (Math.random() - 0.5) * 1;
                w.vx = Math.cos(newAngle) * 0.15;
                w.vy = Math.sin(newAngle) * 0.15;
                w.angle = newAngle;
            }

            if (w.life <= 0) {
                // Convert to body when expired
                this.bodies.push({
                    x: w.x, y: w.y,
                    angle: w.angle,
                    size: w.size,
                    life: 10000,
                    alpha: 1,
                    type: 'infantry',
                    faction: w.faction
                });
                this.wounded.splice(i, 1);
            }
        }

        // Update scorch marks (fade slowly)
        for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
            const mark = this.scorchMarks[i];
            mark.life -= deltaTime;
            mark.alpha = Math.min(0.6, mark.life / 20000 * 0.6);
            if (mark.life <= 0) {
                this.scorchMarks.splice(i, 1);
            }
        }

        // Update debris (flying parts)
        for (let i = this.debris.length - 1; i >= 0; i--) {
            const d = this.debris[i];
            d.life -= deltaTime;
            d.x += d.vx;
            d.y += d.vy;
            d.vy += d.gravity; // Gravity
            d.rotation += d.rotationSpeed;

            if (d.life <= 0 || d.y > this.game.canvas.height + 50) {
                this.debris.splice(i, 1);
            }
        }
    }

    checkHits(x, y, radius, damage) {
        const hits = [];

        // Check targets
        for (let i = this.targets.length - 1; i >= 0; i--) {
            const target = this.targets[i];
            const dist = Math.sqrt(Math.pow(x - target.x, 2) + Math.pow(y - target.y, 2));

            if (dist < radius + target.size) {
                const falloff = 1 - (dist / (radius + target.size));
                const actualDamage = damage * falloff;
                target.hp -= actualDamage;

                hits.push({
                    target,
                    damage: actualDamage,
                    destroyed: target.hp <= 0
                });

                if (target.hp <= 0) {
                    this.targets.splice(i, 1);
                }
            }
        }

        // Bunkers are invulnerable - they represent repositories
        // (removed bunker damage code)

        return hits;
    }

    getTargetUnderCrosshair(screenX, screenY) {
        let closest = null;
        let closestDist = 50;

        // Convert screen position to world position for comparison
        const worldX = screenX - this.game.parallaxOffset.x;
        const worldY = screenY - this.game.parallaxOffset.y;

        for (const target of this.targets) {
            const dist = Math.sqrt(Math.pow(worldX - target.x, 2) + Math.pow(worldY - target.y, 2));
            if (dist < closestDist) {
                closest = target;
                closestDist = dist;
            }
        }

        return closest;
    }

    render(ctx, thermalRenderer, parallaxOffset, zoom) {
        const mode = thermalRenderer.getMode();

        // Render scorch marks first (on ground)
        this.renderScorchMarks(ctx, mode, parallaxOffset, zoom);

        // Render bodies (dead on ground)
        this.renderBodies(ctx, mode, parallaxOffset, zoom);

        // Render bunkers (behind infantry)
        this.renderBunkers(ctx, mode, parallaxOffset, zoom);

        // Render infantry/vehicles
        this.targets.forEach(target => {
            const drawX = target.x + parallaxOffset.x;
            const drawY = target.y + parallaxOffset.y;
            const drawSize = target.size * zoom;

            ctx.save();

            const heatLevel = target.visuals.heatSignature;
            const targetColor = thermalRenderer.getHeatColor(heatLevel);
            ctx.fillStyle = targetColor;

            switch (target.visuals.shape) {
                case 'humanoid':
                    this.renderInfantry(ctx, drawX, drawY, drawSize, target, mode);
                    break;
                case 'vehicle':
                case 'vehicle_small':
                    this.renderVehicle(ctx, drawX, drawY, drawSize, target, mode);
                    break;
                case 'vehicle_long':
                    this.renderLargeVehicle(ctx, drawX, drawY, drawSize, target, mode);
                    break;
                case 'error':
                    this.renderError(ctx, drawX, drawY, drawSize, target, mode);
                    break;
                default:
                    ctx.beginPath();
                    ctx.arc(drawX, drawY, drawSize, 0, Math.PI * 2);
                    ctx.fill();
            }

            // Health bar
            if (target.hp < target.maxHp) {
                const barWidth = drawSize * 2;
                const barHeight = 3;
                const healthPercent = target.hp / target.maxHp;

                ctx.fillStyle = '#333333';
                ctx.fillRect(drawX - barWidth / 2, drawY - drawSize - 8, barWidth, barHeight);

                ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
                ctx.fillRect(drawX - barWidth / 2, drawY - drawSize - 8, barWidth * healthPercent, barHeight);
            }

            ctx.restore();
        });

        // Render wounded (crawling)
        this.renderWounded(ctx, mode, parallaxOffset, zoom);

        // Render debris (flying parts)
        this.renderDebris(ctx, mode, parallaxOffset, zoom);

        // Render ghosts (on top)
        this.renderGhosts(ctx, parallaxOffset);
    }

    renderScorchMarks(ctx, mode, parallaxOffset, zoom) {
        for (const mark of this.scorchMarks) {
            const drawX = mark.x + parallaxOffset.x;
            const drawY = mark.y + parallaxOffset.y;

            ctx.save();
            ctx.globalAlpha = mark.alpha;

            // Dark scorch center
            const gradient = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, mark.radius * zoom);
            gradient.addColorStop(0, mode.hotColor);
            gradient.addColorStop(0.3, mode.midColor);
            gradient.addColorStop(0.7, mode.coldColor);
            gradient.addColorStop(1, 'transparent');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(drawX, drawY, mark.radius * zoom, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    renderBodies(ctx, mode, parallaxOffset, zoom) {
        for (const body of this.bodies) {
            const drawX = body.x + parallaxOffset.x;
            const drawY = body.y + parallaxOffset.y;
            const s = body.size * zoom * 0.6;

            ctx.save();
            ctx.globalAlpha = body.alpha * 0.7;
            ctx.translate(drawX, drawY);
            ctx.rotate(body.angle);

            // Burning vehicle wrecks
            if (body.isBurning && ['technical', 'jeep', 'truck'].includes(body.type)) {
                this.renderBurningVehicle(ctx, 0, 0, body.size * zoom, body, mode);
                ctx.restore();
                continue;
            }

            // Dead stick figure lying down
            ctx.fillStyle = mode.midColor;
            ctx.strokeStyle = mode.midColor;
            ctx.lineWidth = 2;

            // Head
            ctx.beginPath();
            ctx.arc(0, -s * 0.8, s * 0.3, 0, Math.PI * 2);
            ctx.fill();

            // Body (lying flat)
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.5);
            ctx.lineTo(0, s * 0.5);
            ctx.stroke();

            // Arms splayed
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.2);
            ctx.lineTo(-s * 0.5, -s * 0.4);
            ctx.moveTo(0, -s * 0.2);
            ctx.lineTo(s * 0.5, 0);
            ctx.stroke();

            // Legs splayed
            ctx.beginPath();
            ctx.moveTo(0, s * 0.5);
            ctx.lineTo(-s * 0.4, s * 0.9);
            ctx.moveTo(0, s * 0.5);
            ctx.lineTo(s * 0.3, s * 0.8);
            ctx.stroke();

            ctx.restore();
        }
    }

    // Render a burning vehicle wreck
    renderBurningVehicle(ctx, x, y, size, body, mode) {
        const fireIntensity = body.fireIntensity || 0.5;
        const flicker = Math.sin(performance.now() / 100) * 0.2 + 0.8;

        // Vehicle dimensions
        const width = body.type === 'truck' ? size * 2.5 : size * 2;
        const height = body.type === 'truck' ? size * 1.3 : size;

        // Destroyed frame (dark, charred)
        ctx.fillStyle = mode.coldColor;
        ctx.globalAlpha = body.alpha;

        // Wrecked body shape
        ctx.beginPath();
        ctx.moveTo(-width / 2 + 3, height / 3);
        ctx.lineTo(-width / 2, -height / 4);
        ctx.lineTo(-width / 4, -height / 2 + 5);
        ctx.lineTo(width / 4, -height / 2);
        ctx.lineTo(width / 2 - 5, -height / 3);
        ctx.lineTo(width / 2, height / 3);
        ctx.closePath();
        ctx.fill();

        // Charred marks
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Fire glow in center
        if (fireIntensity > 0.2) {
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
            gradient.addColorStop(0, mode.hotColor);
            gradient.addColorStop(0.5, mode.midColor);
            gradient.addColorStop(1, 'transparent');

            ctx.globalAlpha = body.alpha * fireIntensity * flicker;
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, -height / 4, size * 0.8, 0, Math.PI * 2);
            ctx.fill();

            // Flickering flames
            ctx.fillStyle = mode.hotColor;
            for (let i = 0; i < 3; i++) {
                const flameX = (Math.random() - 0.5) * width * 0.6;
                const flameY = -height / 4 - Math.random() * height * 0.3;
                const flameSize = 3 + Math.random() * 5;

                ctx.beginPath();
                ctx.moveTo(flameX, flameY + flameSize);
                ctx.lineTo(flameX - flameSize / 2, flameY);
                ctx.lineTo(flameX + flameSize / 2, flameY);
                ctx.closePath();
                ctx.fill();
            }
        }

        // Broken wheels
        ctx.fillStyle = mode.coldColor;
        ctx.globalAlpha = body.alpha * 0.6;
        ctx.beginPath();
        ctx.arc(-width / 3, height / 2, size * 0.25, 0, Math.PI * 2);
        ctx.arc(width / 4, height / 2, size * 0.25, 0, Math.PI * 2);
        ctx.fill();
    }

    renderWounded(ctx, mode, parallaxOffset, zoom) {
        for (const w of this.wounded) {
            const drawX = w.x + parallaxOffset.x;
            const drawY = w.y + parallaxOffset.y;
            const s = w.size * zoom;

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(w.angle);

            // Crawling animation
            const crawlOffset = Math.sin(w.crawlPhase) * 3;
            const armOffset = Math.sin(w.crawlPhase * 2) * 5;

            ctx.fillStyle = mode.hotColor;
            ctx.strokeStyle = mode.hotColor;
            ctx.lineWidth = 2;

            // Head (dragging along)
            ctx.beginPath();
            ctx.arc(s * 0.6 + crawlOffset, 0, s * 0.25, 0, Math.PI * 2);
            ctx.fill();

            // Body (low to ground)
            ctx.beginPath();
            ctx.moveTo(s * 0.4 + crawlOffset, 0);
            ctx.lineTo(-s * 0.5, 0);
            ctx.stroke();

            // Reaching arm
            ctx.beginPath();
            ctx.moveTo(s * 0.3 + crawlOffset, 0);
            ctx.lineTo(s * 0.8 + armOffset, -s * 0.2);
            ctx.stroke();

            // Dragging arm
            ctx.beginPath();
            ctx.moveTo(s * 0.1, 0);
            ctx.lineTo(-s * 0.2, s * 0.3 - armOffset * 0.5);
            ctx.stroke();

            // Legs (dragging)
            ctx.beginPath();
            ctx.moveTo(-s * 0.5, 0);
            ctx.lineTo(-s * 0.8, s * 0.2);
            ctx.moveTo(-s * 0.5, 0);
            ctx.lineTo(-s * 0.7, -s * 0.15);
            ctx.stroke();

            ctx.restore();
        }
    }

    renderDebris(ctx, mode, parallaxOffset, zoom) {
        for (const d of this.debris) {
            const drawX = d.x + parallaxOffset.x;
            const drawY = d.y + parallaxOffset.y;

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(d.rotation);
            ctx.globalAlpha = Math.min(1, d.life / 500);

            ctx.fillStyle = mode.hotColor;

            if (d.type === 'limb') {
                // Arm/leg shape
                ctx.fillRect(-d.size / 2, -1, d.size, 2);
                ctx.beginPath();
                ctx.arc(d.size / 2, 0, 2, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Chunk
                ctx.beginPath();
                ctx.moveTo(0, -d.size / 2);
                ctx.lineTo(d.size / 2, d.size / 3);
                ctx.lineTo(-d.size / 2, d.size / 2);
                ctx.closePath();
                ctx.fill();
            }

            ctx.restore();
        }
    }

    renderBunkers(ctx, mode, parallaxOffset, zoom) {
        for (const bunker of this.bunkers) {
            const drawX = bunker.x + parallaxOffset.x;
            const drawY = bunker.y + parallaxOffset.y;
            const drawSize = bunker.size * zoom;

            ctx.save();

            // Bunker dimensions
            const width = drawSize * 1.8;
            const height = drawSize * 1.2;

            // Draw smoke first (behind bunker)
            for (const smoke of bunker.smoke) {
                const smokeX = smoke.x + parallaxOffset.x;
                const smokeY = smoke.y + parallaxOffset.y;
                ctx.fillStyle = mode.midColor;
                ctx.globalAlpha = smoke.life * 0.4;
                ctx.beginPath();
                ctx.arc(smokeX, smokeY, smoke.size * zoom, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;

            // Bunker base (fortified structure)
            ctx.fillStyle = mode.coldColor;
            ctx.fillRect(drawX - width / 2, drawY - height / 2, width, height);

            // Bunker walls (thicker outline)
            ctx.strokeStyle = mode.midColor;
            ctx.lineWidth = 4 * zoom;
            ctx.strokeRect(drawX - width / 2, drawY - height / 2, width, height);

            // Sandbag texture
            ctx.strokeStyle = mode.coldColor;
            ctx.lineWidth = 2 * zoom;
            for (let i = 0; i < 3; i++) {
                const bagY = drawY - height / 2 + (height / 3) * i + height / 6;
                ctx.beginPath();
                ctx.moveTo(drawX - width / 2, bagY);
                ctx.lineTo(drawX + width / 2, bagY);
                ctx.stroke();
            }

            // Firing slit (shows heat from inside)
            const slitWidth = width * 0.6;
            const slitHeight = height * 0.15;
            ctx.fillStyle = mode.hotColor;
            ctx.globalAlpha = 0.4 + Math.sin(bunker.animationTime / 300) * 0.2;
            ctx.fillRect(drawX - slitWidth / 2, drawY - slitHeight / 2, slitWidth, slitHeight);
            ctx.globalAlpha = 1;

            // Faction color stripe on top
            ctx.fillStyle = bunker.color;
            ctx.globalAlpha = 0.8;
            ctx.fillRect(drawX - width / 2, drawY - height / 2 - 5 * zoom, width, 5 * zoom);
            ctx.globalAlpha = 1;

            // Reinforcement chevrons (show level)
            if (bunker.reinforcementLevel > 0) {
                ctx.fillStyle = mode.hotColor;
                ctx.font = `${10 * zoom}px "Courier New"`;
                ctx.textAlign = 'center';
                const chevrons = '^'.repeat(Math.min(bunker.reinforcementLevel, 5));
                ctx.fillText(chevrons, drawX, drawY - height / 2 - 8 * zoom);
            }

            // Spawn pulse effect when recently spawned
            if (bunker.animationTime < 500) {
                const pulse = 1 - bunker.animationTime / 500;
                ctx.strokeStyle = bunker.color;
                ctx.globalAlpha = pulse * 0.5;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(drawX, drawY, drawSize + pulse * 30, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1;
            }

            // Health bar
            if (bunker.hp < bunker.maxHp) {
                const barWidth = width;
                const barHeight = 5 * zoom;
                const healthPercent = bunker.hp / bunker.maxHp;

                ctx.fillStyle = '#333333';
                ctx.fillRect(drawX - barWidth / 2, drawY - height / 2 - 15 * zoom, barWidth, barHeight);

                ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
                ctx.fillRect(drawX - barWidth / 2, drawY - height / 2 - 15 * zoom, barWidth * healthPercent, barHeight);
            }

            // Faction label
            ctx.font = `${Math.max(9, 10 * zoom)}px "Courier New"`;
            ctx.fillStyle = bunker.color;
            ctx.textAlign = 'center';
            const label = bunker.faction.name.substring(0, 15);
            ctx.fillText(label, drawX, drawY + height / 2 + 15 * zoom);

            // Queue count
            if (bunker.spawnQueue.length > 0) {
                ctx.fillStyle = '#ffff00';
                ctx.font = `${Math.max(10, 12 * zoom)}px "Courier New"`;
                ctx.fillText(`+${bunker.spawnQueue.length}`, drawX + width / 2 + 20, drawY);
            }

            // Destroyed overlay
            if (!bunker.active) {
                ctx.fillStyle = '#000000';
                ctx.globalAlpha = 0.6;
                ctx.fillRect(drawX - width / 2, drawY - height / 2, width, height);
                ctx.globalAlpha = 1;

                ctx.fillStyle = '#ff0000';
                ctx.font = `${12 * zoom}px "Courier New"`;
                ctx.fillText('DESTROYED', drawX, drawY);
            }

            ctx.restore();
        }
    }

    renderGhosts(ctx, parallaxOffset) {
        for (const ghost of this.ghosts) {
            const drawX = ghost.x + parallaxOffset.x;
            const drawY = ghost.y + parallaxOffset.y;

            ctx.save();
            ctx.globalAlpha = ghost.alpha * 0.7;

            // Ghost glow
            ctx.shadowBlur = 10;
            ctx.shadowColor = ghost.color;

            // Simple ghost shape
            ctx.fillStyle = ghost.color;
            ctx.beginPath();
            ctx.arc(drawX, drawY - ghost.size / 2, ghost.size, 0, Math.PI * 2);
            ctx.fill();

            // Wavy bottom
            ctx.beginPath();
            ctx.moveTo(drawX - ghost.size, drawY);
            for (let i = 0; i <= 4; i++) {
                const wx = drawX - ghost.size + (ghost.size * 2 * i / 4);
                const wy = drawY + ghost.size * 0.5 + Math.sin(ghost.wobble + i) * 3;
                ctx.lineTo(wx, wy);
            }
            ctx.lineTo(drawX + ghost.size, drawY);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }
    }

    renderInfantry(ctx, x, y, size, target, mode) {
        // Fatigue slows animation - exhausted soldiers barely move
        const fatigue = target.fatigue || 0;
        const animSpeed = 400 + fatigue * 800; // Animation gets 3x slower when exhausted
        const walkCycle = target.animationTime / animSpeed;
        const moveScale = 1 - fatigue * 0.8; // Movement amplitude decreases
        const walkOffset = Math.sin(walkCycle) * 2 * moveScale;
        const bobOffset = Math.abs(Math.sin(walkCycle * 2)) * 0.8 * moveScale;
        const armSwing = Math.sin(walkCycle) * 0.25 * moveScale;

        // Scale for visibility
        const s = size * 1.2;

        ctx.save();

        // Thermal glow effect
        ctx.shadowBlur = 8;
        ctx.shadowColor = mode.hotColor;

        // Head - bright thermal signature
        ctx.fillStyle = mode.hotColor;
        ctx.beginPath();
        ctx.arc(x, y - s - bobOffset, s * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Helmet outline
        ctx.strokeStyle = mode.midColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y - s - bobOffset, s * 0.55, Math.PI * 0.8, Math.PI * 0.2);
        ctx.stroke();

        // Torso - warm core
        ctx.fillStyle = mode.hotColor;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.4, y - s * 0.5 - bobOffset);
        ctx.lineTo(x + s * 0.4, y - s * 0.5 - bobOffset);
        ctx.lineTo(x + s * 0.3, y + s * 0.3 - bobOffset);
        ctx.lineTo(x - s * 0.3, y + s * 0.3 - bobOffset);
        ctx.closePath();
        ctx.fill();

        // Backpack/gear (cooler)
        ctx.fillStyle = mode.midColor;
        ctx.fillRect(x - s * 0.5, y - s * 0.4 - bobOffset, s * 0.2, s * 0.5);

        // Arms with rifle
        ctx.strokeStyle = mode.hotColor;
        ctx.lineWidth = 2;

        // Left arm (holding rifle)
        ctx.beginPath();
        ctx.moveTo(x - s * 0.4, y - s * 0.3 - bobOffset);
        ctx.lineTo(x - s * 0.2 + armSwing * 3, y + s * 0.1 - bobOffset);
        ctx.stroke();

        // Right arm
        ctx.beginPath();
        ctx.moveTo(x + s * 0.4, y - s * 0.3 - bobOffset);
        ctx.lineTo(x + s * 0.5 - armSwing * 5, y - bobOffset);
        ctx.stroke();

        // Rifle (warm barrel)
        ctx.strokeStyle = mode.midColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.2 + armSwing * 3, y + s * 0.1 - bobOffset);
        ctx.lineTo(x + s * 0.6, y - s * 0.2 - bobOffset);
        ctx.stroke();

        // Legs - walking animation
        ctx.strokeStyle = mode.hotColor;
        ctx.lineWidth = 3;

        // Left leg
        ctx.beginPath();
        ctx.moveTo(x - s * 0.15, y + s * 0.3 - bobOffset);
        ctx.lineTo(x - s * 0.3 + walkOffset, y + s);
        ctx.stroke();

        // Right leg
        ctx.beginPath();
        ctx.moveTo(x + s * 0.15, y + s * 0.3 - bobOffset);
        ctx.lineTo(x + s * 0.3 - walkOffset, y + s);
        ctx.stroke();

        // Boots (cooler)
        ctx.fillStyle = mode.coldColor;
        ctx.beginPath();
        ctx.ellipse(x - s * 0.3 + walkOffset, y + s + 2, s * 0.2, s * 0.1, 0, 0, Math.PI * 2);
        ctx.ellipse(x + s * 0.3 - walkOffset, y + s + 2, s * 0.2, s * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    renderVehicle(ctx, x, y, size, target, mode) {
        // Technical / Jeep - pickup truck with mounted gun
        const width = size * 2.2;
        const height = size * 1.1;
        const bounce = Math.sin(target.animationTime / 80) * 1;

        ctx.save();
        ctx.shadowBlur = 6;
        ctx.shadowColor = mode.hotColor;

        // Wheels (cold rubber)
        ctx.fillStyle = mode.coldColor;
        const wheelSize = size * 0.35;
        ctx.beginPath();
        ctx.arc(x - width * 0.3, y + height / 2 + 2, wheelSize, 0, Math.PI * 2);
        ctx.arc(x + width * 0.3, y + height / 2 + 2, wheelSize, 0, Math.PI * 2);
        ctx.fill();

        // Wheel heat from friction
        ctx.strokeStyle = mode.midColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Main body (cab area - warm)
        ctx.fillStyle = mode.midColor;
        ctx.beginPath();
        ctx.moveTo(x - width / 2, y + height / 3 + bounce);
        ctx.lineTo(x - width / 2, y - height / 3 + bounce);
        ctx.lineTo(x - width / 4, y - height / 2 + bounce);
        ctx.lineTo(x + width / 6, y - height / 2 + bounce);
        ctx.lineTo(x + width / 6, y + height / 3 + bounce);
        ctx.closePath();
        ctx.fill();

        // Truck bed
        ctx.fillStyle = mode.coldColor;
        ctx.fillRect(x + width / 6, y - height / 3 + bounce, width / 3, height * 0.7);

        // Windshield (cooler)
        ctx.fillStyle = mode.coldColor;
        ctx.beginPath();
        ctx.moveTo(x - width / 4, y - height / 2 + bounce);
        ctx.lineTo(x - width / 6, y - height / 3 + bounce);
        ctx.lineTo(x + width / 8, y - height / 3 + bounce);
        ctx.lineTo(x + width / 6, y - height / 2 + bounce);
        ctx.closePath();
        ctx.fill();

        // Engine heat signature (very hot)
        ctx.fillStyle = mode.hotColor;
        ctx.beginPath();
        ctx.arc(x - width / 3, y + bounce, size * 0.3, 0, Math.PI * 2);
        ctx.fill();

        // Mounted gun (if technical)
        if (target.type === 'technical') {
            ctx.strokeStyle = mode.hotColor;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x + width / 3, y - height / 4 + bounce);
            ctx.lineTo(x + width / 2 + 5, y - height / 2 + bounce);
            ctx.stroke();

            // Gunner silhouette
            ctx.fillStyle = mode.hotColor;
            ctx.beginPath();
            ctx.arc(x + width / 4, y - height / 3 + bounce, size * 0.25, 0, Math.PI * 2);
            ctx.fill();
        }

        // Headlights (warm)
        ctx.fillStyle = mode.hotColor;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.arc(x - width / 2 + 3, y + bounce, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    renderLargeVehicle(ctx, x, y, size, target, mode) {
        // Large truck / supply vehicle
        const width = size * 2.8;
        const height = size * 1.4;
        const bounce = Math.sin(target.animationTime / 100) * 0.8;

        ctx.save();
        ctx.shadowBlur = 8;
        ctx.shadowColor = mode.hotColor;

        // Wheels (6 wheels for truck)
        ctx.fillStyle = mode.coldColor;
        const wheelSize = size * 0.3;
        // Front wheels
        ctx.beginPath();
        ctx.arc(x - width * 0.35, y + height / 2 + 3, wheelSize, 0, Math.PI * 2);
        ctx.fill();
        // Rear double wheels
        ctx.beginPath();
        ctx.arc(x + width * 0.2, y + height / 2 + 3, wheelSize, 0, Math.PI * 2);
        ctx.arc(x + width * 0.35, y + height / 2 + 3, wheelSize, 0, Math.PI * 2);
        ctx.fill();

        // Truck cab (warm - engine)
        ctx.fillStyle = mode.midColor;
        ctx.beginPath();
        ctx.moveTo(x - width / 2, y + height / 3 + bounce);
        ctx.lineTo(x - width / 2, y - height / 4 + bounce);
        ctx.lineTo(x - width / 3, y - height / 2 + bounce);
        ctx.lineTo(x - width / 6, y - height / 2 + bounce);
        ctx.lineTo(x - width / 6, y + height / 3 + bounce);
        ctx.closePath();
        ctx.fill();

        // Cargo container (cooler)
        ctx.fillStyle = mode.coldColor;
        ctx.fillRect(x - width / 6, y - height / 2 + bounce, width * 0.6, height * 0.85);

        // Container ribbing
        ctx.strokeStyle = mode.midColor;
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
            const ribX = x - width / 6 + (width * 0.6 / 4) * i + width * 0.075;
            ctx.beginPath();
            ctx.moveTo(ribX, y - height / 2 + bounce);
            ctx.lineTo(ribX, y + height / 3 + bounce);
            ctx.stroke();
        }

        // Engine heat (very hot)
        ctx.fillStyle = mode.hotColor;
        ctx.beginPath();
        ctx.arc(x - width / 3, y + bounce, size * 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Exhaust heat
        ctx.fillStyle = mode.hotColor;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(x - width / 2 - 5, y - height / 4 + bounce, size * 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Cab windshield
        ctx.fillStyle = mode.coldColor;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(x - width / 3, y - height / 2 + bounce);
        ctx.lineTo(x - width / 4, y - height / 3 + bounce);
        ctx.lineTo(x - width / 6, y - height / 3 + bounce);
        ctx.lineTo(x - width / 6, y - height / 2 + bounce);
        ctx.closePath();
        ctx.fill();

        // Driver heat signature
        ctx.fillStyle = mode.hotColor;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(x - width / 4, y - height / 4 + bounce, size * 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    renderError(ctx, x, y, size, target, mode) {
        const pulse = Math.sin(target.animationTime / 80) * 0.3 + 0.7;
        const strobe = Math.sin(target.animationTime / 50) > 0;
        const rotate = target.animationTime / 500;

        ctx.save();

        // Glowing danger aura
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff0000';

        // Rotating outer ring
        ctx.translate(x, y);
        ctx.rotate(rotate);
        ctx.translate(-x, -y);

        // Outer warning ring
        ctx.strokeStyle = strobe ? '#ff0000' : '#ff4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, size * 1.3, 0, Math.PI * 2);
        ctx.stroke();

        // Warning segments
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(x, y, size * 1.3, angle, angle + 0.2);
            ctx.stroke();
        }

        ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset rotation

        // Main triangle
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.moveTo(x, y - size * 1.1);
        ctx.lineTo(x - size, y + size * 0.6);
        ctx.lineTo(x + size, y + size * 0.6);
        ctx.closePath();

        // Gradient fill
        const gradient = ctx.createLinearGradient(x, y - size, x, y + size);
        gradient.addColorStop(0, '#ff6666');
        gradient.addColorStop(1, '#cc0000');
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner glow
        ctx.fillStyle = '#ffaaaa';
        ctx.globalAlpha = pulse * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y - size * 0.6);
        ctx.lineTo(x - size * 0.5, y + size * 0.3);
        ctx.lineTo(x + size * 0.5, y + size * 0.3);
        ctx.closePath();
        ctx.fill();

        // Exclamation mark
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.font = `bold ${Math.floor(size * 1.2)}px "Courier New"`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', x, y);

        // Error text label
        ctx.font = `${Math.floor(size * 0.5)}px "Courier New"`;
        ctx.fillStyle = '#ff0000';
        ctx.fillText('ERROR', x, y + size + 8);

        ctx.restore();
    }

    // Push infantry away from buildings
    avoidBuildings(target) {
        if (!this.game.groundFeatures) return;

        for (const feature of this.game.groundFeatures) {
            // Only check buildings (compounds and city structures)
            if (feature.type !== 'compound' && feature.type !== 'street') continue;

            // For compounds, check if inside the building area
            if (feature.type === 'compound') {
                const dx = target.x - feature.x;
                const dy = target.y - feature.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const buildingRadius = (feature.size || 30) * 0.8;

                if (dist < buildingRadius) {
                    // Push out of building
                    const pushDist = buildingRadius - dist + 5;
                    const angle = Math.atan2(dy, dx);
                    target.x += Math.cos(angle) * pushDist;
                    target.y += Math.sin(angle) * pushDist;

                    // Adjust orbit to avoid coming back
                    target.orbitRadius = Math.max(target.orbitRadius, buildingRadius + 20);
                }
            }
        }
    }

    reactToExplosion(x, y, radius) {
        // Create scorch mark on the ground
        this.createScorchMark(x, y, radius);

        // Create flying debris
        const debrisCount = Math.floor(radius / 20);
        this.createDebris(x, y, debrisCount);

        // Units panic and scatter from explosions
        this.targets.forEach(target => {
            const dist = Math.sqrt(Math.pow(target.x - x, 2) + Math.pow(target.y - y, 2));

            if (dist < radius * 2.5 && dist > radius * 0.3) {
                const angle = Math.atan2(target.y - y, target.x - x);
                const panicSpeed = 4 + Math.random() * 3;

                if (target.type === 'infantry') {
                    // Infantry scatter wildly
                    target.vx = Math.cos(angle) * panicSpeed;
                    target.vy = Math.sin(angle) * panicSpeed;
                    target.isPanicked = true;
                    target.panicTime = 2500;
                } else if (!['bunker', 'error'].includes(target.type)) {
                    // Vehicles swerve away
                    target.vx = Math.cos(angle) * panicSpeed * 0.6;
                    target.vy = Math.sin(angle) * panicSpeed * 0.6;
                    target.isPanicked = true;
                    target.panicTime = 1500;
                }
            }
        });
    }

    getTypeName(type) {
        const names = {
            infantry: 'INFANTRY',
            technical: 'TECHNICAL',
            jeep: 'JEEP',
            truck: 'TRUCK',
            bunker: 'BUNKER',
            error: 'ERROR'
        };
        return names[type] || 'UNKNOWN';
    }

    getKillStats() { return { ...this.killStats }; }
    getToolCounts() { return { ...this.toolCounts }; }
    getFactions() { return Array.from(this.factions.values()); }
    getBunkers() { return this.bunkers; }
    getGhosts() { return this.ghosts; }
    getTargetCount() { return this.targets.length; }
    getHostileCount() { return this.targets.filter(t => !t.isFriendly).length; }

    setGraveyardPosition(x, y) {
        this.graveyardPos = { x, y };
    }

    clear() {
        this.targets = [];
        this.bunkers = [];
        this.ghosts = [];
        this.bodies = [];
        this.wounded = [];
        this.scorchMarks = [];
        this.debris = [];
    }
}
