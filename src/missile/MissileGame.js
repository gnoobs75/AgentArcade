// Agent Command - Missile Defense Game Engine

export class MissileGame {
    constructor(canvas, ctx) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.width = canvas.width;
        this.height = canvas.height;

        // Game state
        this.isRunning = false;
        this.score = 0;
        this.intercepted = 0;
        this.impacts = 0;

        // Game objects
        this.cities = [];
        this.turrets = [];
        this.incomingMissiles = [];
        this.defenseMissiles = [];
        this.explosions = [];
        this.particles = [];

        // Task queue (from live events)
        this.taskQueue = [];

        // Company tracking (cities represent companies)
        this.companies = new Map();
        this.companyColors = ['#00ffff', '#ff00ff', '#00ff88', '#ffff00', '#ff6600', '#6699ff', '#ff6699', '#99ff66'];

        // Shield effects (triggered by git commands)
        this.shields = [];

        // Zen mode (auto-targeting)
        this.zenMode = true;
        this.autoTargetDelay = 300; // ms between auto-shots
        this.lastAutoShot = 0;

        // Visual settings
        this.groundHeight = 60;
        this.skyGradient = null;

        // Event callbacks
        this.callbacks = {};

        this.init();
    }

    init() {
        // Create sky gradient
        this.skyGradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
        this.skyGradient.addColorStop(0, '#000');
        this.skyGradient.addColorStop(0.7, '#0a0a2a');
        this.skyGradient.addColorStop(1, '#1a0a3a');

        // Create turrets (3 missile batteries)
        const turretPositions = [this.width * 0.15, this.width * 0.5, this.width * 0.85];
        turretPositions.forEach((x, i) => {
            this.turrets.push({
                x: x,
                y: this.height - this.groundHeight,
                ammo: 10,
                maxAmmo: 10,
                angle: -Math.PI / 2, // Pointing up
                reloading: false,
                color: '#ffd700'
            });
        });

        // Create default cities (will be replaced by companies)
        this.createDefaultCities();
    }

    createDefaultCities() {
        // 6 cities spread across the ground
        const cityPositions = [
            this.width * 0.1,
            this.width * 0.25,
            this.width * 0.4,
            this.width * 0.6,
            this.width * 0.75,
            this.width * 0.9
        ];

        cityPositions.forEach((x, i) => {
            this.cities.push({
                x: x,
                y: this.height - this.groundHeight,
                width: 50,
                health: 100,
                maxHealth: 100,
                name: `City ${i + 1}`,
                color: this.companyColors[i % this.companyColors.length],
                company: null,
                destroyed: false,
                buildings: this.generateBuildings()
            });
        });
    }

    generateBuildings() {
        // Random building heights for city silhouette
        const buildings = [];
        for (let i = 0; i < 5; i++) {
            buildings.push({
                width: 8 + Math.random() * 6,
                height: 15 + Math.random() * 25,
                offset: i * 10
            });
        }
        return buildings;
    }

    // Register a company as a city
    registerCompany(name, color = null) {
        if (this.companies.has(name)) {
            return this.companies.get(name);
        }

        // Find an unassigned city or create assignment
        let city = this.cities.find(c => !c.company);
        if (!city) {
            // All cities assigned, use round-robin
            const index = this.companies.size % this.cities.length;
            city = this.cities[index];
        }

        city.company = name;
        city.name = name;
        city.color = color || this.companyColors[this.companies.size % this.companyColors.length];

        this.companies.set(name, city);
        this.emit('companyRegistered', { name, city });

        return city;
    }

    // Queue a task (incoming missile)
    queueTask(task) {
        this.taskQueue.push(task);
    }

    // Trigger a shield effect on a city (for git commands)
    triggerShield(cityName, shieldType = 'git') {
        const city = this.companies.get(cityName);
        if (!city || city.destroyed) return;

        // Shield colors based on type
        const colors = {
            'git': '#00ff88',        // Green for general git
            'commit': '#ffdd00',     // Gold for commits
            'push': '#00ddff',       // Cyan for push
            'pull': '#ff66ff',       // Magenta for pull
            'merge': '#ff8800'       // Orange for merge
        };

        this.shields.push({
            x: city.x,
            y: city.y - 20,
            radius: 10,
            maxRadius: 80,
            alpha: 1,
            color: colors[shieldType] || colors['git'],
            type: shieldType,
            cityName: cityName,
            pulsePhase: 0
        });

        this.emit('shieldActivated', { city, shieldType });
    }

    updateShields(deltaTime) {
        this.shields.forEach(shield => {
            // Expand the shield
            if (shield.radius < shield.maxRadius) {
                shield.radius += 2 * deltaTime * 0.1;
            }

            // Pulse effect
            shield.pulsePhase += 0.1;

            // Fade out after reaching max
            if (shield.radius >= shield.maxRadius * 0.8) {
                shield.alpha -= 0.015;
            }
        });

        // Remove faded shields
        this.shields = this.shields.filter(s => s.alpha > 0);
    }

    start() {
        this.isRunning = true;
        this.emit('gameStarted');
    }

    stop() {
        this.isRunning = false;
        this.emit('gameStopped');
    }

    update(deltaTime = 16) {
        if (!this.isRunning) return;

        // Process task queue -> spawn missiles
        this.processTaskQueue();

        // Auto-targeting in zen mode
        if (this.zenMode) {
            this.autoTarget();
        }

        // Update incoming missiles
        this.updateIncomingMissiles(deltaTime);

        // Update defense missiles
        this.updateDefenseMissiles(deltaTime);

        // Update explosions
        this.updateExplosions(deltaTime);

        // Update particles
        this.updateParticles(deltaTime);

        // Update shields
        this.updateShields(deltaTime);

        // Update floating texts
        this.updateFloatingTexts(deltaTime);

        // Check collisions
        this.checkCollisions();

        // Emit stats update
        this.emit('statsUpdate', {
            intercepted: this.intercepted,
            companies: this.companies.size,
            incoming: this.incomingMissiles.length
        });
    }

    processTaskQueue() {
        while (this.taskQueue.length > 0) {
            const task = this.taskQueue.shift();
            this.spawnMissile(task);
        }
    }

    spawnMissile(task) {
        // Determine target city based on project/company
        const projectName = task.project || task.session || 'Unknown';
        let targetCity = this.companies.get(projectName);

        if (!targetCity) {
            // Register new company
            targetCity = this.registerCompany(projectName);
        }

        if (targetCity.destroyed) {
            // Pick another city
            targetCity = this.cities.find(c => !c.destroyed) || this.cities[0];
        }

        // Spawn missile from top of screen
        const startX = Math.random() * this.width;
        const startY = -20;

        const missile = {
            id: task.id || `missile-${Date.now()}-${Math.random()}`,
            x: startX,
            y: startY,
            targetX: targetCity.x,
            targetY: targetCity.y,
            speed: 0.8 + Math.random() * 0.4, // Varied speeds
            color: targetCity.color,
            trail: [],
            task: task,
            company: projectName,
            tool: task.tool || 'Unknown'
        };

        // Calculate trajectory
        const dx = missile.targetX - missile.x;
        const dy = missile.targetY - missile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        missile.vx = (dx / dist) * missile.speed;
        missile.vy = (dy / dist) * missile.speed;

        this.incomingMissiles.push(missile);
        this.emit('missileSpawned', { missile, task });
    }

    autoTarget() {
        const now = Date.now();
        if (now - this.lastAutoShot < this.autoTargetDelay) return;
        if (this.incomingMissiles.length === 0) return;

        // Find the most threatening missile (closest to ground)
        let target = null;
        let lowestY = 0;

        this.incomingMissiles.forEach(m => {
            if (m.y > lowestY) {
                lowestY = m.y;
                target = m;
            }
        });

        if (target && target.y > 50) {
            // Predict interception point
            const interceptY = Math.min(target.y + 100, this.height - this.groundHeight - 50);
            const timeToIntercept = (interceptY - target.y) / target.vy;
            const interceptX = target.x + target.vx * timeToIntercept;

            // Find best turret
            const turret = this.findBestTurret(interceptX, interceptY);
            if (turret && turret.ammo > 0) {
                this.fireDefenseMissile(turret, interceptX, interceptY);
                this.lastAutoShot = now;
            }
        }
    }

    findBestTurret(targetX, targetY) {
        let best = null;
        let bestDist = Infinity;

        this.turrets.forEach(turret => {
            if (turret.ammo <= 0) return;
            const dist = Math.sqrt(
                Math.pow(turret.x - targetX, 2) +
                Math.pow(turret.y - targetY, 2)
            );
            if (dist < bestDist) {
                bestDist = dist;
                best = turret;
            }
        });

        return best;
    }

    fireDefenseMissile(turret, targetX, targetY) {
        if (turret.ammo <= 0) return;

        turret.ammo--;

        const missile = {
            x: turret.x,
            y: turret.y - 10,
            targetX: targetX,
            targetY: targetY,
            speed: 4,
            color: '#00ff88',
            trail: []
        };

        // Calculate velocity
        const dx = targetX - missile.x;
        const dy = targetY - missile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        missile.vx = (dx / dist) * missile.speed;
        missile.vy = (dy / dist) * missile.speed;

        // Update turret angle
        turret.angle = Math.atan2(dy, dx);

        this.defenseMissiles.push(missile);

        // Reload turret over time
        if (turret.ammo === 0) {
            turret.reloading = true;
            setTimeout(() => {
                turret.ammo = turret.maxAmmo;
                turret.reloading = false;
            }, 3000);
        }
    }

    updateIncomingMissiles(deltaTime) {
        this.incomingMissiles.forEach(missile => {
            // Add to trail
            missile.trail.push({ x: missile.x, y: missile.y });
            if (missile.trail.length > 30) missile.trail.shift();

            // Move
            missile.x += missile.vx * deltaTime * 0.1;
            missile.y += missile.vy * deltaTime * 0.1;
        });

        // Remove missiles that hit ground
        this.incomingMissiles = this.incomingMissiles.filter(missile => {
            if (missile.y >= this.height - this.groundHeight) {
                this.missileImpact(missile);
                return false;
            }
            return true;
        });
    }

    updateDefenseMissiles(deltaTime) {
        this.defenseMissiles.forEach(missile => {
            missile.trail.push({ x: missile.x, y: missile.y });
            if (missile.trail.length > 15) missile.trail.shift();

            missile.x += missile.vx * deltaTime * 0.1;
            missile.y += missile.vy * deltaTime * 0.1;
        });

        // Check if reached target
        this.defenseMissiles = this.defenseMissiles.filter(missile => {
            const dx = missile.targetX - missile.x;
            const dy = missile.targetY - missile.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 10) {
                this.createExplosion(missile.x, missile.y, 50, '#00ff88');
                return false;
            }
            return true;
        });
    }

    updateExplosions(deltaTime) {
        this.explosions.forEach(exp => {
            exp.radius += exp.growSpeed * deltaTime * 0.1;
            exp.alpha -= 0.02;

            if (exp.radius > exp.maxRadius * 0.7) {
                exp.growSpeed *= 0.95;
            }
        });

        this.explosions = this.explosions.filter(exp => exp.alpha > 0);
    }

    updateParticles(deltaTime) {
        this.particles.forEach(p => {
            p.x += p.vx * deltaTime * 0.1;
            p.y += p.vy * deltaTime * 0.1;
            p.vy += 0.05; // Gravity
            p.alpha -= 0.02;
        });

        this.particles = this.particles.filter(p => p.alpha > 0);
    }

    checkCollisions() {
        // Check defense explosions vs incoming missiles
        this.explosions.forEach(exp => {
            if (exp.type !== 'defense') return;

            this.incomingMissiles = this.incomingMissiles.filter(missile => {
                const dx = missile.x - exp.x;
                const dy = missile.y - exp.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < exp.radius) {
                    this.missileIntercepted(missile);
                    return false;
                }
                return true;
            });
        });
    }

    missileIntercepted(missile) {
        this.intercepted++;
        this.score += 100;

        // Create small explosion
        this.createExplosion(missile.x, missile.y, 25, missile.color, 'intercept');

        // Create particles
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x: missile.x,
                y: missile.y,
                vx: (Math.random() - 0.5) * 3,
                vy: (Math.random() - 0.5) * 3,
                color: missile.color,
                alpha: 1
            });
        }

        this.emit('missileIntercepted', { missile, task: missile.task });
    }

    missileImpact(missile) {
        this.impacts++;

        // Find nearest city and damage it
        let nearestCity = null;
        let nearestDist = Infinity;

        this.cities.forEach(city => {
            if (city.destroyed) return;
            const dist = Math.abs(city.x - missile.x);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestCity = city;
            }
        });

        if (nearestCity && nearestDist < 80) {
            nearestCity.health -= 25;
            if (nearestCity.health <= 0) {
                nearestCity.health = 0;
                nearestCity.destroyed = true;
                this.emit('cityDestroyed', nearestCity);
            }
        }

        // Create impact explosion
        this.createExplosion(missile.x, missile.y, 40, '#ff0066', 'impact');

        this.emit('missileImpact', { missile, city: nearestCity });
    }

    createExplosion(x, y, maxRadius, color, type = 'defense') {
        this.explosions.push({
            x, y,
            radius: 5,
            maxRadius: maxRadius,
            color: color,
            alpha: 1,
            growSpeed: 2,
            type: type
        });
    }

    render() {
        const ctx = this.ctx;

        // Clear and draw sky
        ctx.fillStyle = this.skyGradient;
        ctx.fillRect(0, 0, this.width, this.height);

        // Draw stars
        this.drawStars();

        // Draw ground
        this.drawGround();

        // Draw cities
        this.drawCities();

        // Draw turrets
        this.drawTurrets();

        // Draw missile trails and missiles
        this.drawIncomingMissiles();
        this.drawDefenseMissiles();

        // Draw explosions
        this.drawExplosions();

        // Draw particles
        this.drawParticles();

        // Draw shields (on top of everything)
        this.drawShields();

        // Draw celebration effects
        this.drawFloatingTexts();
        this.drawScreenFlash();
    }

    drawShields() {
        const ctx = this.ctx;

        this.shields.forEach(shield => {
            ctx.save();

            // Outer glow ring
            ctx.globalAlpha = shield.alpha * 0.8;
            ctx.strokeStyle = shield.color;
            ctx.lineWidth = 3 + Math.sin(shield.pulsePhase) * 2;
            ctx.shadowColor = shield.color;
            ctx.shadowBlur = 20;

            ctx.beginPath();
            ctx.arc(shield.x, shield.y, shield.radius, 0, Math.PI * 2);
            ctx.stroke();

            // Inner dome effect
            const gradient = ctx.createRadialGradient(
                shield.x, shield.y, 0,
                shield.x, shield.y, shield.radius
            );
            gradient.addColorStop(0, 'transparent');
            gradient.addColorStop(0.7, `${shield.color}22`);
            gradient.addColorStop(0.9, `${shield.color}44`);
            gradient.addColorStop(1, 'transparent');

            ctx.globalAlpha = shield.alpha * 0.5;
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(shield.x, shield.y, shield.radius, 0, Math.PI * 2);
            ctx.fill();

            // Hexagon pattern inside shield
            ctx.globalAlpha = shield.alpha * 0.3;
            ctx.strokeStyle = shield.color;
            ctx.lineWidth = 1;
            const hexSize = 15;
            for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 3) {
                const hx = shield.x + Math.cos(angle + shield.pulsePhase * 0.5) * shield.radius * 0.6;
                const hy = shield.y + Math.sin(angle + shield.pulsePhase * 0.5) * shield.radius * 0.6;
                this.drawHexagon(ctx, hx, hy, hexSize);
            }

            // Git icon in center
            if (shield.radius > 30) {
                ctx.globalAlpha = shield.alpha;
                ctx.fillStyle = shield.color;
                ctx.font = '16px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                const iconMap = {
                    'commit': '✓',
                    'push': '↑',
                    'pull': '↓',
                    'merge': '⎇',
                    'git': '⚡'
                };
                ctx.fillText(iconMap[shield.type] || '⚡', shield.x, shield.y - shield.radius * 0.3);
            }

            ctx.restore();
        });
    }

    drawHexagon(ctx, x, y, size) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            const hx = x + size * Math.cos(angle);
            const hy = y + size * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
    }

    drawStars() {
        const ctx = this.ctx;
        // Simple static stars (seeded by position)
        for (let i = 0; i < 80; i++) {
            const x = (i * 137.5) % this.width;
            const y = (i * 73.3) % (this.height - this.groundHeight - 100);
            const brightness = 0.3 + Math.sin(Date.now() / 1000 + i) * 0.2;

            ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
            ctx.fillRect(x, y, 2, 2);
        }
    }

    drawGround() {
        const ctx = this.ctx;
        const y = this.height - this.groundHeight;

        // Ground gradient
        const groundGrad = ctx.createLinearGradient(0, y, 0, this.height);
        groundGrad.addColorStop(0, '#2a1a3a');
        groundGrad.addColorStop(1, '#1a0a2a');

        ctx.fillStyle = groundGrad;
        ctx.fillRect(0, y, this.width, this.groundHeight);

        // Ground line
        ctx.strokeStyle = '#4a3a6a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
    }

    drawCities() {
        const ctx = this.ctx;

        this.cities.forEach(city => {
            if (city.destroyed) {
                // Draw rubble
                ctx.fillStyle = '#333';
                city.buildings.forEach((b, i) => {
                    const bx = city.x - 25 + b.offset;
                    ctx.fillRect(bx, city.y - 5, b.width, 5);
                });
                return;
            }

            // Draw buildings
            city.buildings.forEach((b, i) => {
                const bx = city.x - 25 + b.offset;
                const by = city.y - b.height;

                // Building
                ctx.fillStyle = city.color;
                ctx.globalAlpha = 0.8;
                ctx.fillRect(bx, by, b.width, b.height);

                // Windows
                ctx.fillStyle = '#fff';
                ctx.globalAlpha = 0.5;
                for (let wy = by + 5; wy < city.y - 5; wy += 8) {
                    for (let wx = bx + 2; wx < bx + b.width - 2; wx += 4) {
                        ctx.fillRect(wx, wy, 2, 3);
                    }
                }
                ctx.globalAlpha = 1;
            });

            // City name
            ctx.fillStyle = city.color;
            ctx.font = '8px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(city.name.substring(0, 10), city.x, city.y + 15);

            // Health bar
            const barWidth = 40;
            const barHeight = 4;
            const barX = city.x - barWidth / 2;
            const barY = city.y + 22;

            ctx.fillStyle = '#333';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            const healthPercent = city.health / city.maxHealth;
            let healthColor = '#00ff88';
            if (healthPercent < 0.5) healthColor = '#ffff00';
            if (healthPercent < 0.25) healthColor = '#ff0066';

            ctx.fillStyle = healthColor;
            ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
        });
    }

    drawTurrets() {
        const ctx = this.ctx;

        this.turrets.forEach(turret => {
            // Base
            ctx.fillStyle = '#4a3a6a';
            ctx.beginPath();
            ctx.moveTo(turret.x - 20, turret.y);
            ctx.lineTo(turret.x + 20, turret.y);
            ctx.lineTo(turret.x + 15, turret.y - 15);
            ctx.lineTo(turret.x - 15, turret.y - 15);
            ctx.closePath();
            ctx.fill();

            // Barrel
            ctx.save();
            ctx.translate(turret.x, turret.y - 10);
            ctx.rotate(turret.angle + Math.PI / 2);

            ctx.fillStyle = turret.reloading ? '#666' : turret.color;
            ctx.fillRect(-4, 0, 8, 20);

            ctx.restore();

            // Ammo indicator
            ctx.fillStyle = '#888';
            ctx.font = '8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${turret.ammo}`, turret.x, turret.y + 12);
        });
    }

    drawIncomingMissiles() {
        const ctx = this.ctx;

        this.incomingMissiles.forEach(missile => {
            // Trail
            ctx.strokeStyle = missile.color;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            missile.trail.forEach((point, i) => {
                if (i === 0) ctx.moveTo(point.x, point.y);
                else ctx.lineTo(point.x, point.y);
            });
            ctx.stroke();
            ctx.globalAlpha = 1;

            // Missile head
            ctx.fillStyle = missile.color;
            ctx.shadowColor = missile.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(missile.x, missile.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Tool icon (small text)
            ctx.fillStyle = '#fff';
            ctx.font = '7px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(missile.tool.substring(0, 4), missile.x, missile.y - 10);
        });
    }

    drawDefenseMissiles() {
        const ctx = this.ctx;

        this.defenseMissiles.forEach(missile => {
            // Trail
            ctx.strokeStyle = missile.color;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            missile.trail.forEach((point, i) => {
                if (i === 0) ctx.moveTo(point.x, point.y);
                else ctx.lineTo(point.x, point.y);
            });
            ctx.stroke();
            ctx.globalAlpha = 1;

            // Missile
            ctx.fillStyle = missile.color;
            ctx.shadowColor = missile.color;
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(missile.x, missile.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        });
    }

    drawExplosions() {
        const ctx = this.ctx;

        this.explosions.forEach(exp => {
            ctx.globalAlpha = exp.alpha;

            // Outer glow
            const gradient = ctx.createRadialGradient(
                exp.x, exp.y, 0,
                exp.x, exp.y, exp.radius
            );
            gradient.addColorStop(0, '#fff');
            gradient.addColorStop(0.3, exp.color);
            gradient.addColorStop(1, 'transparent');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 1;
        });
    }

    drawParticles() {
        const ctx = this.ctx;

        this.particles.forEach(p => {
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 1, p.y - 1, 3, 3);
        });
        ctx.globalAlpha = 1;
    }

    // Event system
    on(event, callback) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = [];
        }
        this.callbacks[event].push(callback);
    }

    emit(event, data) {
        if (this.callbacks[event]) {
            this.callbacks[event].forEach(cb => cb(data));
        }
    }

    // Trigger celebration effect for achievements/challenges
    triggerCelebration(type, data) {
        const colors = {
            'achievement': ['#ffd700', '#ffaa00', '#ff8800'], // Gold
            'challenge': ['#00ffff', '#00ddff', '#00bbff'],   // Cyan
            'combo': ['#ff00ff', '#ff66ff', '#ff88ff']        // Magenta
        };

        const celebrationColors = colors[type] || colors.achievement;

        // Create firework bursts
        const burstCount = type === 'achievement' ? 5 : 3;
        for (let b = 0; b < burstCount; b++) {
            setTimeout(() => {
                const x = 100 + Math.random() * (this.width - 200);
                const y = 100 + Math.random() * 200;
                this.createFireworkBurst(x, y, celebrationColors);
            }, b * 200);
        }

        // Create screen flash
        this.screenFlash = {
            color: celebrationColors[0],
            alpha: 0.3,
            duration: 500,
            startTime: Date.now()
        };

        // Create floating text
        const text = type === 'achievement'
            ? `🏆 ${data.name || 'Achievement!'}`
            : type === 'challenge'
            ? `🎯 ${data.name || 'Challenge Complete!'}`
            : `🔥 ${data}x COMBO!`;

        this.floatingTexts = this.floatingTexts || [];
        this.floatingTexts.push({
            text: text,
            x: this.width / 2,
            y: this.height / 2,
            alpha: 1,
            scale: 1,
            color: celebrationColors[0]
        });

        this.emit('celebration', { type, data });
    }

    createFireworkBurst(x, y, colors) {
        const particleCount = 30;
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = 2 + Math.random() * 3;
            const color = colors[Math.floor(Math.random() * colors.length)];

            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: color,
                alpha: 1,
                size: 2 + Math.random() * 2
            });
        }
    }

    updateFloatingTexts(deltaTime) {
        if (!this.floatingTexts) return;

        this.floatingTexts.forEach(text => {
            text.y -= 0.5 * deltaTime * 0.1;
            text.alpha -= 0.01;
            text.scale += 0.005;
        });

        this.floatingTexts = this.floatingTexts.filter(t => t.alpha > 0);
    }

    drawFloatingTexts() {
        if (!this.floatingTexts) return;

        const ctx = this.ctx;
        this.floatingTexts.forEach(text => {
            ctx.save();
            ctx.globalAlpha = text.alpha;
            ctx.fillStyle = text.color;
            ctx.font = `${Math.floor(16 * text.scale)}px "Press Start 2P", monospace`;
            ctx.textAlign = 'center';
            ctx.shadowColor = text.color;
            ctx.shadowBlur = 20;
            ctx.fillText(text.text, text.x, text.y);
            ctx.restore();
        });
    }

    drawScreenFlash() {
        if (!this.screenFlash) return;

        const elapsed = Date.now() - this.screenFlash.startTime;
        if (elapsed > this.screenFlash.duration) {
            this.screenFlash = null;
            return;
        }

        const progress = elapsed / this.screenFlash.duration;
        const alpha = this.screenFlash.alpha * (1 - progress);

        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.screenFlash.color;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
    }

    // Get current stats
    getStats() {
        return {
            intercepted: this.intercepted,
            impacts: this.impacts,
            incoming: this.incomingMissiles.length,
            companies: this.companies.size,
            citiesAlive: this.cities.filter(c => !c.destroyed).length
        };
    }
}
