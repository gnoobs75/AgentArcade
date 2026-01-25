// Space Invaders: Bug Hunt - Watch bugs descend and get auto-destroyed
// Errors appear as red bugs, tasks as colored invaders based on tool type

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

export class InvadersGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx);

        // Player ship
        this.ship = {
            x: this.width / 2,
            y: this.height - 60,
            width: 40,
            height: 30,
            color: '#00ff88',
            targetX: this.width / 2
        };

        // Invaders grid
        this.invaders = [];
        this.invaderRows = 5;
        this.invaderCols = 8;
        this.invaderDirection = 1;
        this.invaderSpeed = 0.3;
        this.invaderDropAmount = 20;
        this.baseInvaderY = 60;

        // Bullets
        this.bullets = [];
        this.bulletSpeed = 8;
        this.lastShotTime = 0;
        this.shotCooldown = 200;

        // Enemy bullets
        this.enemyBullets = [];
        this.enemyBulletSpeed = 3;

        // Shields/bunkers
        this.shields = [];
        this.initShields();

        // UFO (bonus)
        this.ufo = null;
        this.ufoTimer = 0;
        this.ufoInterval = 15000;

        // Task queue processing
        this.pendingTasks = [];

        // Visual effects
        this.stars = this.generateStars(100);
        this.explosions = [];

        // Enhanced visual effects manager
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'arcade',
            maxParticles: 150,
            enableDecals: false
        });

        // Scoring
        this.wave = 1;
        this.bugsDestroyed = 0;

        // Sound manager
        this.sounds = new InvadersSoundManager();

        // Grid movement timing
        this.moveTimer = 0;
        this.moveInterval = 800;

        // Enhanced telemetry tracking
        this.lastErrorCount = 0;
        this.comboKills = 0;
        this.comboTimer = 0;
        this.comboTimeout = 2000; // 2 seconds to chain kills

        // Ambient sound state
        this.ambientPlaying = false;
    }

    generateStars(count) {
        const stars = [];
        for (let i = 0; i < count; i++) {
            stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 1,
                speed: Math.random() * 0.5 + 0.2,
                brightness: Math.random()
            });
        }
        return stars;
    }

    initShields() {
        const shieldCount = 4;
        const shieldWidth = 60;
        const shieldHeight = 40;
        const spacing = this.width / (shieldCount + 1);

        for (let i = 0; i < shieldCount; i++) {
            const shield = {
                x: spacing * (i + 1) - shieldWidth / 2,
                y: this.height - 120,
                width: shieldWidth,
                height: shieldHeight,
                pixels: []
            };

            // Create pixel grid for destructible shields
            const pixelSize = 4;
            for (let py = 0; py < shieldHeight; py += pixelSize) {
                for (let px = 0; px < shieldWidth; px += pixelSize) {
                    // Skip corners for bunker shape
                    const inCorner = (px < 15 && py > shieldHeight - 15) ||
                                    (px > shieldWidth - 15 && py > shieldHeight - 15);
                    if (!inCorner) {
                        shield.pixels.push({
                            x: px,
                            y: py,
                            size: pixelSize,
                            alive: true
                        });
                    }
                }
            }

            this.shields.push(shield);
        }
    }

    start() {
        super.start();
        this.initInvaders();
        this.sounds.init();
        // Start ambient sound in full mode
        if (this.soundMode === 'full') {
            this.sounds.startAmbient();
        }
    }

    stop() {
        super.stop();
        this.sounds.stopAmbient();
    }

    initInvaders() {
        this.invaders = [];
        const startX = 80;
        const startY = this.baseInvaderY;
        const spacingX = 50;
        const spacingY = 40;

        for (let row = 0; row < this.invaderRows; row++) {
            for (let col = 0; col < this.invaderCols; col++) {
                this.invaders.push({
                    x: startX + col * spacingX,
                    y: startY + row * spacingY,
                    width: 30,
                    height: 24,
                    type: row < 1 ? 'boss' : row < 3 ? 'medium' : 'small',
                    tool: null,
                    isError: false,
                    frame: 0,
                    alive: true,
                    points: row < 1 ? 30 : row < 3 ? 20 : 10
                });
            }
        }
    }

    queueTask(task) {
        super.queueTask(task);
        this.pendingTasks.push(task);

        // Check for new errors
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
            this.sounds.play('error');
        }
        this.lastErrorCount = currentErrors;
    }

    processTasks() {
        while (this.pendingTasks.length > 0) {
            const task = this.pendingTasks.shift();

            // Find a random dead invader or add to existing
            const deadInvader = this.invaders.find(inv => !inv.alive);

            if (deadInvader) {
                // Respawn as new task
                deadInvader.alive = true;
                deadInvader.tool = task.tool;
                deadInvader.task = task;
                deadInvader.isError = task.eventData?.sessionMetrics?.errorCount > this.lastErrorCount;

                // Use language color if available, otherwise tool color
                const lang = this.getTaskLanguage(task);
                if (lang) {
                    deadInvader.color = this.getLanguageColor(lang);
                    deadInvader.language = lang;
                } else {
                    deadInvader.color = this.getToolColor(task.tool);
                }

                this.spawnParticles(deadInvader.x, deadInvader.y, deadInvader.color, 5);
                this.sounds.play('spawn');
            } else {
                // Spawn UFO for extra tasks
                if (!this.ufo) {
                    this.spawnUFO(task);
                }
            }
        }
    }

    // Extract language from task's file path
    getTaskLanguage(task) {
        const filePath = task.eventData?.tool_input?.file_path ||
                        task.eventData?.tool_input?.path ||
                        '';
        const ext = filePath.split('.').pop()?.toLowerCase();
        const extToLang = {
            'js': 'javascript', 'jsx': 'javascript', 'mjs': 'javascript',
            'ts': 'typescript', 'tsx': 'typescript',
            'py': 'python', 'pyw': 'python',
            'java': 'java', 'go': 'go', 'rs': 'rust',
            'c': 'c', 'h': 'c', 'cpp': 'cpp', 'hpp': 'cpp',
            'cs': 'csharp', 'rb': 'ruby', 'php': 'php',
            'swift': 'swift', 'kt': 'kotlin',
            'html': 'html', 'css': 'css', 'scss': 'css',
            'json': 'json', 'yaml': 'yaml', 'yml': 'yaml',
            'md': 'markdown', 'sh': 'shell', 'bash': 'shell',
            'sql': 'sql'
        };
        return extToLang[ext] || null;
    }

    spawnUFO(task) {
        // Determine color from language or tool
        let ufoColor = '#ff00ff';
        let language = null;

        if (task) {
            language = this.getTaskLanguage(task);
            if (language) {
                ufoColor = this.getLanguageColor(language);
            } else {
                ufoColor = this.getToolColor(task.tool);
            }
        }

        this.ufo = {
            x: -60,
            y: 30,
            width: 50,
            height: 20,
            speed: 2,
            direction: 1,
            tool: task?.tool,
            task: task,
            color: ufoColor,
            language: language,
            points: 100
        };
        this.sounds.play('ufo');
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        super.update(deltaTime);

        // Process incoming tasks
        this.processTasks();

        // Update stars (parallax)
        this.updateStars(deltaTime);

        // Move invaders
        this.moveTimer += deltaTime;
        if (this.moveTimer >= this.moveInterval) {
            this.moveTimer = 0;
            this.moveInvaders();
        }

        // Update invader animation frames
        this.invaders.forEach(inv => {
            if (inv.alive) {
                inv.frame = (inv.frame + deltaTime * 0.005) % 2;
            }
        });

        // Auto-aim and shoot
        this.autoShoot(deltaTime);

        // Update bullets
        this.updateBullets(deltaTime);

        // Update enemy bullets
        this.updateEnemyBullets(deltaTime);

        // Update UFO
        this.updateUFO(deltaTime);

        // Update explosions
        this.updateExplosions(deltaTime);

        // Random enemy fire
        this.enemyFire(deltaTime);

        // UFO spawn timer
        this.ufoTimer += deltaTime;
        if (this.ufoTimer >= this.ufoInterval && !this.ufo) {
            this.ufoTimer = 0;
            if (Math.random() > 0.5) {
                this.spawnUFO(null);
            }
        }

        // Check wave complete
        if (this.invaders.every(inv => !inv.alive)) {
            this.nextWave();
        }

        // Move ship toward target
        const shipSpeed = 5;
        if (Math.abs(this.ship.x - this.ship.targetX) > shipSpeed) {
            this.ship.x += this.ship.targetX > this.ship.x ? shipSpeed : -shipSpeed;
        }
    }

    updateStars(deltaTime) {
        this.stars.forEach(star => {
            star.y += star.speed * deltaTime * 0.05;
            star.brightness = 0.5 + Math.sin(Date.now() * 0.003 + star.x) * 0.5;
            if (star.y > this.height) {
                star.y = 0;
                star.x = Math.random() * this.width;
            }
        });
    }

    moveInvaders() {
        let hitEdge = false;
        let lowestY = 0;

        // Check if any invader hit the edge
        this.invaders.forEach(inv => {
            if (!inv.alive) return;
            if (inv.y > lowestY) lowestY = inv.y;

            if (this.invaderDirection > 0 && inv.x + inv.width > this.width - 30) {
                hitEdge = true;
            } else if (this.invaderDirection < 0 && inv.x < 30) {
                hitEdge = true;
            }
        });

        if (hitEdge) {
            this.invaderDirection *= -1;
            this.invaders.forEach(inv => {
                if (inv.alive) {
                    inv.y += this.invaderDropAmount;
                }
            });
            // Speed up as they get lower
            this.moveInterval = Math.max(200, this.moveInterval - 30);
            this.sounds.play('march');
        } else {
            this.invaders.forEach(inv => {
                if (inv.alive) {
                    inv.x += this.invaderDirection * (40 * this.invaderSpeed);
                }
            });
        }

        // Check game over (invaders reached bottom)
        if (lowestY > this.height - 150) {
            this.gameOver();
        }
    }

    autoShoot(deltaTime) {
        const now = Date.now();
        if (now - this.lastShotTime < this.shotCooldown) return;

        // Find nearest threat
        let target = null;
        let nearestDist = Infinity;

        // Prioritize UFO
        if (this.ufo) {
            target = { x: this.ufo.x + this.ufo.width / 2, y: this.ufo.y };
            nearestDist = 0;
        } else {
            // Find lowest invader
            this.invaders.forEach(inv => {
                if (!inv.alive) return;
                const dist = this.height - inv.y;
                if (dist < nearestDist) {
                    nearestDist = dist;
                    target = { x: inv.x + inv.width / 2, y: inv.y };
                }
            });
        }

        if (target) {
            // Move ship toward target
            this.ship.targetX = Math.max(30, Math.min(this.width - 30, target.x));

            // Shoot if aligned
            if (Math.abs(this.ship.x - target.x) < 30) {
                this.shoot();
                this.lastShotTime = now;
            }
        }
    }

    shoot() {
        this.bullets.push({
            x: this.ship.x,
            y: this.ship.y - 10,
            width: 4,
            height: 15,
            speed: this.bulletSpeed
        });
        this.sounds.play('shoot');
    }

    updateBullets(deltaTime) {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const bullet = this.bullets[i];
            bullet.y -= bullet.speed;

            // Remove if off screen
            if (bullet.y < 0) {
                this.bullets.splice(i, 1);
                continue;
            }

            // Check invader collision
            for (const inv of this.invaders) {
                if (!inv.alive) continue;
                if (this.checkCollision(bullet, inv)) {
                    inv.alive = false;
                    this.bullets.splice(i, 1);
                    this.invaderDestroyed(inv);
                    break;
                }
            }

            // Check UFO collision
            if (this.ufo && this.checkCollision(bullet, this.ufo)) {
                this.bullets.splice(i, 1);
                this.ufoDestroyed();
                continue;
            }

            // Check shield collision
            this.checkShieldCollision(bullet, i, true);
        }
    }

    updateEnemyBullets(deltaTime) {
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const bullet = this.enemyBullets[i];
            bullet.y += this.enemyBulletSpeed;
            bullet.frame = (bullet.frame + 0.1) % 2;

            // Remove if off screen
            if (bullet.y > this.height) {
                this.enemyBullets.splice(i, 1);
                continue;
            }

            // Check ship collision (no game over in watch mode, just effect)
            if (this.checkCollision(bullet, this.ship)) {
                this.enemyBullets.splice(i, 1);
                this.triggerScreenShake(0.5);
                this.spawnParticles(this.ship.x, this.ship.y, '#ff4444', 10);
                this.sounds.play('hit');
                continue;
            }

            // Check shield collision
            this.checkShieldCollision(bullet, i, false);
        }
    }

    enemyFire(deltaTime) {
        if (Math.random() > 0.995) {
            const aliveInvaders = this.invaders.filter(inv => inv.alive);
            if (aliveInvaders.length > 0) {
                const shooter = aliveInvaders[Math.floor(Math.random() * aliveInvaders.length)];
                this.enemyBullets.push({
                    x: shooter.x + shooter.width / 2,
                    y: shooter.y + shooter.height,
                    width: 6,
                    height: 12,
                    frame: 0,
                    color: shooter.isError ? '#ff0000' : shooter.color || '#ffff00'
                });
            }
        }
    }

    checkShieldCollision(bullet, bulletIndex, isPlayerBullet) {
        for (const shield of this.shields) {
            if (bullet.x > shield.x && bullet.x < shield.x + shield.width &&
                bullet.y > shield.y && bullet.y < shield.y + shield.height) {

                // Find and destroy pixels
                for (let p = shield.pixels.length - 1; p >= 0; p--) {
                    const pixel = shield.pixels[p];
                    if (!pixel.alive) continue;

                    const px = shield.x + pixel.x;
                    const py = shield.y + pixel.y;

                    if (bullet.x > px && bullet.x < px + pixel.size &&
                        bullet.y > py && bullet.y < py + pixel.size) {
                        pixel.alive = false;

                        // Destroy nearby pixels too
                        shield.pixels.forEach(np => {
                            if (np.alive && Math.abs(np.x - pixel.x) < 8 && Math.abs(np.y - pixel.y) < 8) {
                                if (Math.random() > 0.5) np.alive = false;
                            }
                        });

                        if (isPlayerBullet) {
                            this.bullets.splice(bulletIndex, 1);
                        } else {
                            this.enemyBullets.splice(bulletIndex, 1);
                        }
                        return true;
                    }
                }
            }
        }
        return false;
    }

    updateUFO(deltaTime) {
        if (!this.ufo) return;

        this.ufo.x += this.ufo.speed * this.ufo.direction;

        if (this.ufo.x > this.width + 60 || this.ufo.x < -60) {
            this.ufo = null;
        }
    }

    updateExplosions(deltaTime) {
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            const exp = this.explosions[i];
            exp.frame += deltaTime * 0.01;
            exp.alpha -= deltaTime * 0.003;

            if (exp.alpha <= 0) {
                this.explosions.splice(i, 1);
            }
        }
    }

    checkCollision(a, b) {
        return a.x < b.x + b.width &&
               a.x + a.width > b.x &&
               a.y < b.y + b.height &&
               a.y + a.height > b.y;
    }

    invaderDestroyed(inv) {
        this.bugsDestroyed++;
        this.metrics.tasksCompleted++;

        // Combo tracking
        const now = Date.now();
        if (now - this.comboTimer < this.comboTimeout) {
            this.comboKills++;
        } else {
            this.comboKills = 1;
        }
        this.comboTimer = now;

        // Calculate score with combo multiplier
        let pointsEarned = inv.points * this.wave;
        if (this.comboKills >= 3) {
            const comboMultiplier = Math.min(this.comboKills, 10);
            pointsEarned *= comboMultiplier;
        }
        this.score += pointsEarned;

        // Create explosion
        this.explosions.push({
            x: inv.x + inv.width / 2,
            y: inv.y + inv.height / 2,
            color: inv.color || '#fff',
            frame: 0,
            alpha: 1
        });

        // More particles for combos
        const particleCount = this.comboKills >= 3 ? 25 : 15;
        this.spawnParticles(
            inv.x + inv.width / 2,
            inv.y + inv.height / 2,
            inv.color || '#00ff00',
            particleCount
        );

        // Show points with combo indicator
        let pointsText = `+${pointsEarned}`;
        if (this.comboKills >= 3) {
            pointsText += ` x${this.comboKills}`;
            this.sounds.play('combo');
            // Screen shake for big combos
            if (this.comboKills >= 5) {
                this.triggerScreenShake(0.3);
            }
        }

        this.addFloatingText(
            inv.x + inv.width / 2,
            inv.y,
            pointsText,
            this.comboKills >= 3 ? '#ffff00' : (inv.color || '#00ff00'),
            { size: this.comboKills >= 3 ? 14 : 12 }
        );

        // Play appropriate sound
        if (inv.isError) {
            this.sounds.play('errorKill');
        } else {
            this.sounds.play('explosion');
        }

        this.emit('invaderDestroyed', inv);
    }

    ufoDestroyed() {
        if (!this.ufo) return;

        this.score += this.ufo.points * this.wave;

        this.explosions.push({
            x: this.ufo.x + this.ufo.width / 2,
            y: this.ufo.y + this.ufo.height / 2,
            color: this.ufo.color,
            frame: 0,
            alpha: 1,
            size: 2
        });

        this.spawnParticles(
            this.ufo.x + this.ufo.width / 2,
            this.ufo.y,
            this.ufo.color,
            25
        );

        this.addFloatingText(
            this.ufo.x + this.ufo.width / 2,
            this.ufo.y,
            `+${this.ufo.points * this.wave}`,
            '#ff00ff',
            { size: 16 }
        );

        this.sounds.play('ufoExplosion');
        this.triggerScreenFlash(this.ufo.color, 0.2, 200);

        this.ufo = null;
    }

    nextWave() {
        this.wave++;
        this.moveInterval = Math.max(300, 800 - this.wave * 50);
        this.invaderSpeed = Math.min(1, 0.3 + this.wave * 0.05);

        // Reset invaders
        this.initInvaders();

        // Reset shields every 3 waves
        if (this.wave % 3 === 1) {
            this.shields = [];
            this.initShields();
        }

        this.addFloatingText(
            this.width / 2,
            this.height / 2,
            `WAVE ${this.wave}`,
            '#00ffff',
            { size: 24, duration: 2000 }
        );

        this.sounds.play('levelUp');
        this.triggerScreenFlash('#00ffff', 0.3, 300);
    }

    gameOver() {
        // In watch mode, just reset
        this.wave = 1;
        this.moveInterval = 800;
        this.invaderSpeed = 0.3;
        this.initInvaders();
        this.shields = [];
        this.initShields();
        this.sounds.play('gameOver');
    }

    render() {
        const ctx = this.ctx;

        // Apply screen shake
        ctx.save();
        this.applyScreenShake();

        // Draw background
        this.drawBackground();

        // Draw stars
        this.drawStars();

        // Draw shields
        this.drawShields();

        // Draw invaders
        this.drawInvaders();

        // Draw UFO
        this.drawUFO();

        // Draw bullets
        this.drawBullets();

        // Draw enemy bullets
        this.drawEnemyBullets();

        // Draw ship
        this.drawShip();

        // Draw explosions
        this.drawExplosions();

        // Draw particles
        this.renderParticles();

        // Draw floating texts
        this.renderFloatingTexts();

        // Draw HUD
        this.drawHUD();

        // Draw screen flash
        this.renderScreenFlash();

        ctx.restore();
    }

    drawBackground() {
        const ctx = this.ctx;
        const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#000010');
        gradient.addColorStop(0.5, '#000830');
        gradient.addColorStop(1, '#100020');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    drawStars() {
        const ctx = this.ctx;
        this.stars.forEach(star => {
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });
    }

    drawShields() {
        const ctx = this.ctx;
        ctx.fillStyle = '#00ff00';

        this.shields.forEach(shield => {
            shield.pixels.forEach(pixel => {
                if (pixel.alive) {
                    ctx.fillRect(
                        shield.x + pixel.x,
                        shield.y + pixel.y,
                        pixel.size,
                        pixel.size
                    );
                }
            });
        });
    }

    drawInvaders() {
        const ctx = this.ctx;

        this.invaders.forEach(inv => {
            if (!inv.alive) return;

            const x = inv.x;
            const y = inv.y;
            const w = inv.width;
            const h = inv.height;
            const frame = Math.floor(inv.frame);

            ctx.fillStyle = inv.isError ? '#ff0000' : (inv.color || this.getInvaderColor(inv.type));

            // Draw pixel art invader based on type
            if (inv.type === 'boss') {
                this.drawBossInvader(x, y, w, h, frame);
            } else if (inv.type === 'medium') {
                this.drawMediumInvader(x, y, w, h, frame);
            } else {
                this.drawSmallInvader(x, y, w, h, frame);
            }

            // Draw tool icon if assigned
            if (inv.tool) {
                ctx.fillStyle = '#fff';
                ctx.font = '10px "Press Start 2P", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(this.getToolIcon(inv.tool), x + w / 2, y + h + 12);
            }

            // Error indicator with pulsing glow
            if (inv.isError) {
                this.drawErrorGlow(inv);
            }

            // Language indicator (small colored dot)
            if (inv.language) {
                ctx.fillStyle = this.getLanguageColor(inv.language);
                ctx.beginPath();
                ctx.arc(x + w - 4, y + 4, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }

    getInvaderColor(type) {
        switch (type) {
            case 'boss': return '#ff00ff';
            case 'medium': return '#00ffff';
            default: return '#00ff00';
        }
    }

    drawBossInvader(x, y, w, h, frame) {
        const ctx = this.ctx;
        const s = w / 8;

        // Classic squid-like boss
        ctx.fillRect(x + 3 * s, y, 2 * s, s);
        ctx.fillRect(x + 2 * s, y + s, 4 * s, s);
        ctx.fillRect(x + s, y + 2 * s, 6 * s, s);
        ctx.fillRect(x, y + 3 * s, 8 * s, s);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 2 * s, y + 3 * s, s, s);
        ctx.fillRect(x + 5 * s, y + 3 * s, s, s);

        ctx.fillStyle = this.ctx.fillStyle;
        ctx.fillRect(x + s, y + 4 * s, 2 * s, s);
        ctx.fillRect(x + 5 * s, y + 4 * s, 2 * s, s);

        // Tentacles (animated)
        if (frame === 0) {
            ctx.fillRect(x, y + 5 * s, s, s);
            ctx.fillRect(x + 7 * s, y + 5 * s, s, s);
        } else {
            ctx.fillRect(x + s, y + 5 * s, s, s);
            ctx.fillRect(x + 6 * s, y + 5 * s, s, s);
        }
    }

    drawMediumInvader(x, y, w, h, frame) {
        const ctx = this.ctx;
        const s = w / 8;

        // Crab-like medium invader
        ctx.fillRect(x + 2 * s, y, s, s);
        ctx.fillRect(x + 5 * s, y, s, s);
        ctx.fillRect(x + 3 * s, y + s, 2 * s, s);
        ctx.fillRect(x + s, y + 2 * s, 6 * s, s);
        ctx.fillRect(x, y + 3 * s, 8 * s, s);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 2 * s, y + 3 * s, s, s);
        ctx.fillRect(x + 5 * s, y + 3 * s, s, s);

        ctx.fillStyle = this.ctx.fillStyle;
        ctx.fillRect(x + s, y + 4 * s, 6 * s, s);

        // Claws (animated)
        if (frame === 0) {
            ctx.fillRect(x, y + 4 * s, s, s);
            ctx.fillRect(x + 7 * s, y + 4 * s, s, s);
            ctx.fillRect(x + 2 * s, y + 5 * s, s, s);
            ctx.fillRect(x + 5 * s, y + 5 * s, s, s);
        } else {
            ctx.fillRect(x, y + 2 * s, s, s);
            ctx.fillRect(x + 7 * s, y + 2 * s, s, s);
            ctx.fillRect(x + s, y + 5 * s, s, s);
            ctx.fillRect(x + 6 * s, y + 5 * s, s, s);
        }
    }

    drawSmallInvader(x, y, w, h, frame) {
        const ctx = this.ctx;
        const s = w / 8;

        // Small octopus invader
        ctx.fillRect(x + 3 * s, y, 2 * s, s);
        ctx.fillRect(x + 2 * s, y + s, 4 * s, s);
        ctx.fillRect(x + s, y + 2 * s, 6 * s, s);
        ctx.fillRect(x, y + 3 * s, 8 * s, s);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 2 * s, y + 2 * s, s, s);
        ctx.fillRect(x + 5 * s, y + 2 * s, s, s);

        ctx.fillStyle = this.ctx.fillStyle;

        // Legs (animated)
        if (frame === 0) {
            ctx.fillRect(x, y + 4 * s, 2 * s, s);
            ctx.fillRect(x + 3 * s, y + 4 * s, 2 * s, s);
            ctx.fillRect(x + 6 * s, y + 4 * s, 2 * s, s);
        } else {
            ctx.fillRect(x + s, y + 4 * s, 2 * s, s);
            ctx.fillRect(x + 5 * s, y + 4 * s, 2 * s, s);
        }
    }

    drawUFO() {
        if (!this.ufo) return;

        const ctx = this.ctx;
        const { x, y, width, height, color } = this.ufo;

        // Glow effect
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;

        // UFO body
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dome
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(x + width / 2, y + height / 3, width / 4, height / 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Lights
        ctx.fillStyle = '#ffff00';
        for (let i = 0; i < 3; i++) {
            const lx = x + width * 0.2 + i * width * 0.25;
            const blink = Math.sin(Date.now() * 0.01 + i) > 0;
            if (blink) {
                ctx.fillRect(lx, y + height * 0.6, 6, 4);
            }
        }

        ctx.shadowBlur = 0;

        // Tool icon
        if (this.ufo.tool) {
            ctx.fillStyle = '#fff';
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.getToolIcon(this.ufo.tool), x + width / 2, y - 5);
        }
    }

    drawBullets() {
        const ctx = this.ctx;
        ctx.fillStyle = '#00ff00';
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 10;

        this.bullets.forEach(bullet => {
            ctx.fillRect(bullet.x - bullet.width / 2, bullet.y, bullet.width, bullet.height);
        });

        ctx.shadowBlur = 0;
    }

    drawEnemyBullets() {
        const ctx = this.ctx;

        this.enemyBullets.forEach(bullet => {
            ctx.fillStyle = bullet.color;
            ctx.shadowColor = bullet.color;
            ctx.shadowBlur = 5;

            // Zigzag bullet
            const offset = Math.floor(bullet.frame) * 3;
            ctx.fillRect(bullet.x - bullet.width / 2 + offset, bullet.y, bullet.width / 2, bullet.height / 3);
            ctx.fillRect(bullet.x - bullet.width / 2 - offset + 3, bullet.y + bullet.height / 3, bullet.width / 2, bullet.height / 3);
            ctx.fillRect(bullet.x - bullet.width / 2 + offset, bullet.y + bullet.height * 2 / 3, bullet.width / 2, bullet.height / 3);
        });

        ctx.shadowBlur = 0;
    }

    drawShip() {
        const ctx = this.ctx;
        const { x, y, width, height, color } = this.ship;

        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;

        // Ship body
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - width / 2, y + height);
        ctx.lineTo(x + width / 2, y + height);
        ctx.closePath();
        ctx.fill();

        // Cockpit
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(x - 4, y + 8, 8, 10);

        // Engine glow
        ctx.fillStyle = '#ffaa00';
        const flicker = Math.random() * 5;
        ctx.fillRect(x - 6, y + height, 4, 5 + flicker);
        ctx.fillRect(x + 2, y + height, 4, 5 + flicker);

        ctx.shadowBlur = 0;
    }

    drawExplosions() {
        const ctx = this.ctx;

        this.explosions.forEach(exp => {
            ctx.globalAlpha = exp.alpha;

            const size = (exp.size || 1) * 20 * (1 + exp.frame * 0.5);

            // Explosion rings
            ctx.strokeStyle = exp.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(exp.x, exp.y, size, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(exp.x, exp.y, size * 0.6, 0, Math.PI * 2);
            ctx.stroke();

            ctx.globalAlpha = 1;
        });
    }

    drawHUD() {
        const ctx = this.ctx;

        // Score
        ctx.fillStyle = '#fff';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE: ${this.formatNumber(this.score)}`, 20, 30);

        // Wave
        ctx.fillStyle = '#00ffff';
        ctx.textAlign = 'center';
        ctx.fillText(`WAVE ${this.wave}`, this.width / 2, 30);

        // Bugs destroyed
        ctx.fillStyle = '#ff66ff';
        ctx.textAlign = 'right';
        ctx.fillText(`BUGS: ${this.bugsDestroyed}`, this.width - 20, 30);

        // Combo indicator
        if (this.comboKills >= 3) {
            const comboAlpha = Math.min(1, (Date.now() - this.comboTimer) / this.comboTimeout);
            ctx.globalAlpha = 1 - comboAlpha * 0.5;
            ctx.fillStyle = '#ffff00';
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${this.comboKills}x COMBO!`, this.width / 2, 55);
            ctx.globalAlpha = 1;
        }

        // Error indicator
        if (this.metrics.errorCount > 0) {
            ctx.fillStyle = '#ff4444';
            ctx.font = '10px "Press Start 2P", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`⚠ ERRORS: ${this.metrics.errorCount}`, 20, 50);
        }

        // Bottom telemetry bar
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, this.height - 28, this.width, 28);

        ctx.font = '9px "JetBrains Mono", monospace';
        let x = 15;

        // Tokens
        ctx.fillStyle = '#4488ff';
        ctx.textAlign = 'left';
        ctx.fillText(`IN:${this.formatNumber(this.metrics.tokens.input)}`, x, this.height - 10);
        x += 70;

        ctx.fillStyle = '#ff8844';
        ctx.fillText(`OUT:${this.formatNumber(this.metrics.tokens.output)}`, x, this.height - 10);
        x += 75;

        // Cost
        ctx.fillStyle = '#ffcc00';
        ctx.fillText(`$${this.metrics.cost.toFixed(3)}`, x, this.height - 10);
        x += 65;

        // Cache efficiency
        if (this.metrics.cacheEfficiency > 0) {
            ctx.fillStyle = '#44ff88';
            ctx.fillText(`CACHE:${this.metrics.cacheEfficiency}%`, x, this.height - 10);
        }

        // Dominant language (right side)
        const dominantLang = this.getDominantLanguage();
        if (dominantLang) {
            ctx.fillStyle = this.getLanguageColor(dominantLang);
            ctx.textAlign = 'right';
            ctx.fillText(dominantLang.toUpperCase(), this.width - 15, this.height - 10);
        }

        // Render full telemetry HUD if toggled
        this.renderTelemetryHUD('top-right');

        // Error overlay effect
        this.renderErrorOverlay();
    }

    // Draw error invaders with enhanced glow effect
    drawErrorGlow(inv) {
        const ctx = this.ctx;
        const pulse = Math.sin(Date.now() / 100) * 0.3 + 0.7;

        ctx.save();
        ctx.shadowColor = '#ff0000';
        ctx.shadowBlur = 15 * pulse;
        ctx.strokeStyle = `rgba(255, 0, 0, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(inv.x - 3, inv.y - 3, inv.width + 6, inv.height + 6);
        ctx.restore();
    }
}

// Sound manager for Space Invaders - Enhanced with more sounds
class InvadersSoundManager {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
        this.enabled = true;
        this.volume = 0.3;
        this.mode = 'full'; // 'full', 'minimal', 'mute'
        this.ambientOsc = null;
        this.ambientGain = null;
    }

    init() {
        if (this.initialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
            this.enabled = false;
        }
    }

    setMode(mode) {
        this.mode = mode;
        if (mode === 'mute') {
            this.stopAmbient();
        }
    }

    shouldPlay(soundType) {
        if (this.mode === 'mute') return false;
        if (this.mode === 'minimal') {
            const importantSounds = ['levelUp', 'gameOver', 'error', 'combo', 'errorKill'];
            return importantSounds.includes(soundType);
        }
        return true;
    }

    play(sound) {
        if (!this.enabled || !this.initialized) return;
        if (!this.shouldPlay(sound)) return;

        const ctx = this.audioContext;
        const now = ctx.currentTime;

        switch (sound) {
            case 'shoot':
                this.playTone(880, 0.1, 'square', 0.2);
                break;

            case 'explosion':
                this.playNoise(0.15, 2000, 100);
                break;

            case 'ufo':
                this.playUFOSound();
                break;

            case 'ufoExplosion':
                this.playNoise(0.3, 3000, 50);
                this.playTone(200, 0.3, 'sawtooth', 0.3);
                break;

            case 'march':
                this.playTone(100, 0.1, 'square', 0.3);
                break;

            case 'hit':
                this.playTone(150, 0.2, 'sawtooth', 0.3);
                break;

            case 'levelUp':
                [523, 659, 784, 1047].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.15, 'sine', 0.2), i * 100);
                });
                break;

            case 'gameOver':
                [400, 350, 300, 250].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.2, 'sawtooth', 0.3), i * 150);
                });
                break;

            // New sounds
            case 'spawn':
                this.playTone(600, 0.08, 'sine', 0.15);
                this.playTone(800, 0.08, 'sine', 0.1);
                break;

            case 'error':
                // Alarm-like sound for errors
                this.playAlarm();
                break;

            case 'errorKill':
                // Satisfying crunch for killing error bugs
                this.playNoise(0.2, 1500, 200);
                this.playTone(300, 0.15, 'square', 0.25);
                break;

            case 'combo':
                // Ascending fanfare for combos
                [440, 554, 659, 880].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.1, 'sine', 0.2), i * 50);
                });
                break;
        }
    }

    playAlarm() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'square';
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.setValueAtTime(600, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(800, ctx.currentTime + 0.2);
        osc.frequency.setValueAtTime(600, ctx.currentTime + 0.3);

        gain.gain.setValueAtTime(this.volume * 0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.4);
    }

    startAmbient() {
        if (!this.enabled || !this.initialized || this.mode !== 'full') return;
        if (this.ambientOsc) return;

        const ctx = this.audioContext;

        // Low humming ambient sound
        this.ambientOsc = ctx.createOscillator();
        this.ambientGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        this.ambientOsc.connect(filter);
        filter.connect(this.ambientGain);
        this.ambientGain.connect(ctx.destination);

        this.ambientOsc.type = 'sawtooth';
        this.ambientOsc.frequency.setValueAtTime(55, ctx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, ctx.currentTime);

        this.ambientGain.gain.setValueAtTime(this.volume * 0.05, ctx.currentTime);

        this.ambientOsc.start();
    }

    stopAmbient() {
        if (this.ambientOsc) {
            this.ambientOsc.stop();
            this.ambientOsc = null;
            this.ambientGain = null;
        }
    }

    playTone(freq, duration, type = 'sine', volume = 0.3) {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(volume * this.volume, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
    }

    playNoise(duration, startFreq, endFreq) {
        const ctx = this.audioContext;
        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }

        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        source.buffer = buffer;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(startFreq, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);

        gain.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);

        source.start(ctx.currentTime);
    }

    playUFOSound() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.1);
        osc.frequency.linearRampToValueAtTime(400, ctx.currentTime + 0.2);

        gain.gain.setValueAtTime(this.volume * 0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}
