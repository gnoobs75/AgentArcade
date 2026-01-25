// 1942: Code Squadron - Game Engine
// Classic vertical shooter where Claude fights through waves of bugs

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

class ShooterSoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.masterVolume = 0.25;
        this.mode = 'full'; // 'full', 'minimal', 'mute'
    }

    init() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    setMode(mode) {
        this.mode = mode;
    }

    shouldPlay(soundType) {
        if (this.mode === 'mute') return false;
        if (this.mode === 'minimal') {
            const importantSounds = ['bossWarning', 'powerup', 'enemyDestroy', 'error', 'combo'];
            return importantSounds.includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;

        switch (type) {
            case 'playerShoot': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.exponentialRampToValueAtTime(400, now + 0.05);
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;
            }

            case 'enemyHit': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
            }

            case 'enemyDestroy': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                const filter = this.audioContext.createBiquadFilter();
                osc.connect(filter);
                filter.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
                osc.type = 'sawtooth';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1000, now);
                filter.frequency.exponentialRampToValueAtTime(100, now + 0.3);
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'powerup': {
                [523, 659, 784].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.08);
                    osc.type = 'sine';
                    gain.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.08);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.15);
                    osc.start(now + i * 0.08);
                    osc.stop(now + i * 0.08 + 0.15);
                });
                break;
            }

            case 'bossWarning': {
                for (let i = 0; i < 3; i++) {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(440, now + i * 0.3);
                    osc.type = 'square';
                    gain.gain.setValueAtTime(this.masterVolume * 0.3, now + i * 0.3);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.3 + 0.15);
                    osc.start(now + i * 0.3);
                    osc.stop(now + i * 0.3 + 0.15);
                }
                break;
            }

            case 'loop': {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.exponentialRampToValueAtTime(1200, now + 0.3);
                osc.frequency.exponentialRampToValueAtTime(600, now + 0.6);
                osc.type = 'sine';
                gain.gain.setValueAtTime(this.masterVolume * 0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                osc.start(now);
                osc.stop(now + 0.6);
                break;
            }

            case 'error': {
                // Alarm sound for errors
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.setValueAtTime(220, now + 0.1);
                osc.frequency.setValueAtTime(180, now + 0.2);
                osc.type = 'sawtooth';
                gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
            }

            case 'combo': {
                // Quick fanfare for combo kills
                [700, 880, 1100].forEach((freq, i) => {
                    const osc = this.audioContext.createOscillator();
                    const gain = this.audioContext.createGain();
                    osc.connect(gain);
                    gain.connect(this.audioContext.destination);
                    osc.frequency.setValueAtTime(freq, now + i * 0.06);
                    osc.type = 'square';
                    gain.gain.setValueAtTime(this.masterVolume * 0.25, now + i * 0.06);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.1);
                    osc.start(now + i * 0.06);
                    osc.stop(now + i * 0.06 + 0.1);
                });
                break;
            }

            case 'spawn': {
                // Quick chirp for enemy spawn
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.05);
                osc.type = 'square';
                gain.gain.setValueAtTime(this.masterVolume * 0.1, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
                break;
            }
        }
    }
}

export class ShooterGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#001122'
        });

        this.sounds = new ShooterSoundManager();

        // Enhanced visual effects
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'military',
            maxParticles: 200,
            enableDecals: true
        });

        // Player
        this.player = {
            x: canvas.width / 2,
            y: canvas.height - 80,
            width: 40,
            height: 50,
            speed: 3,
            fireRate: 200,
            lastFire: 0,
            powerLevel: 1,
            isLooping: false,
            loopTimer: 0,
            invincible: false,
            invincibleTimer: 0
        };

        // Bullets
        this.playerBullets = [];
        this.enemyBullets = [];

        // Enemies
        this.enemies = [];
        this.enemySpawnTimer = 0;
        this.enemySpawnInterval = 1500;

        // Powerups
        this.powerups = [];

        // Boss
        this.boss = null;
        this.bossSpawnScore = 5000;
        this.nextBossScore = 5000;

        // Scrolling background
        this.scrollY = 0;
        this.scrollSpeed = 1;
        this.clouds = [];
        this.islands = [];
        this.generateBackground();

        // Enemy patterns
        this.patterns = ['straight', 'zigzag', 'dive', 'circle'];
        this.wave = 1;
        this.enemiesKilled = 0;

        // Tool to enemy mapping
        this.toolToEnemy = {
            'Read': { type: 'scout', color: '#00ff88', health: 1, points: 100 },
            'Grep': { type: 'scout', color: '#00ffcc', health: 1, points: 100 },
            'Glob': { type: 'fighter', color: '#ffcc00', health: 2, points: 200 },
            'Write': { type: 'bomber', color: '#ff6644', health: 3, points: 300 },
            'Edit': { type: 'fighter', color: '#ff66ff', health: 2, points: 200 },
            'Bash': { type: 'bomber', color: '#cc66ff', health: 3, points: 300 },
            'Task': { type: 'ace', color: '#ff4444', health: 4, points: 500 }
        };

        // Error tracking
        this.lastErrorCount = 0;

        // Combo tracking
        this.comboKills = 0;
        this.comboTimer = 0;
        this.comboTimeout = 2000;
    }

    getTaskLanguage(task) {
        const filePath = task.eventData?.tool_input?.file_path ||
                         task.eventData?.tool_input?.path || '';
        const ext = filePath.split('.').pop()?.toLowerCase();
        const extToLang = {
            'js': 'javascript', 'jsx': 'javascript', 'mjs': 'javascript',
            'ts': 'typescript', 'tsx': 'typescript',
            'py': 'python', 'pyw': 'python',
            'java': 'java', 'go': 'go', 'rs': 'rust',
            'rb': 'ruby', 'php': 'php', 'swift': 'swift',
            'c': 'c', 'cpp': 'cpp', 'h': 'c', 'hpp': 'cpp',
            'cs': 'csharp', 'css': 'css', 'html': 'html',
            'json': 'json', 'yaml': 'yaml', 'yml': 'yaml',
            'md': 'markdown', 'sh': 'bash', 'bash': 'bash'
        };
        return extToLang[ext] || null;
    }

    generateBackground() {
        // Clouds at various heights
        for (let i = 0; i < 15; i++) {
            this.clouds.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height * 2,
                width: Math.random() * 100 + 50,
                opacity: Math.random() * 0.3 + 0.1
            });
        }

        // Islands
        for (let i = 0; i < 5; i++) {
            this.islands.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height * 3,
                width: Math.random() * 80 + 40,
                height: Math.random() * 40 + 20
            });
        }
    }

    queueTask(task) {
        super.queueTask(task);

        // Error detection
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
            this.sounds.play('error');
        }
        this.lastErrorCount = currentErrors;
    }

    onNewError(count) {
        // Flash screen and spawn error enemies
        this.triggerScreenFlash('#ff0000', 0.3);
        for (let i = 0; i < count; i++) {
            this.spawnErrorEnemy();
        }
    }

    spawnErrorEnemy() {
        const enemy = {
            x: Math.random() * (this.canvas.width - 60) + 30,
            y: -50,
            width: 45,
            height: 50,
            type: 'error',
            color: '#ff0000',
            health: 5,
            points: 1000,
            pattern: 'dive',
            patternTimer: 0,
            patternPhase: Math.random() * Math.PI * 2,
            baseX: 0,
            vy: 2.5,
            vx: 0,
            fireTimer: 500,
            tool: 'ERROR',
            isError: true
        };
        enemy.baseX = enemy.x;
        this.enemies.push(enemy);
        this.sounds.play('spawn');
    }

    processTaskQueue() {
        while (this.taskQueue.length > 0) {
            const task = this.taskQueue.shift();
            this.spawnEnemyFromTool(task.tool, task);
        }
    }

    spawnEnemyFromTool(tool, task = null) {
        const config = this.toolToEnemy[tool] || this.toolToEnemy['Read'];
        const pattern = this.patterns[Math.floor(Math.random() * this.patterns.length)];

        // Language-based coloring
        let enemyColor = config.color;
        if (task) {
            const lang = this.getTaskLanguage(task);
            if (lang) {
                enemyColor = this.getLanguageColor(lang);
            }
        }

        const enemy = {
            x: Math.random() * (this.canvas.width - 60) + 30,
            y: -50,
            width: 35,
            height: 40,
            ...config,
            color: enemyColor,
            pattern,
            patternTimer: 0,
            patternPhase: Math.random() * Math.PI * 2,
            baseX: 0,
            vy: 1 + Math.random(),
            vx: 0,
            fireTimer: Math.random() * 2000,
            tool
        };
        enemy.baseX = enemy.x;

        this.enemies.push(enemy);
        this.sounds.play('spawn');
    }

    spawnBoss() {
        this.sounds.play('bossWarning');
        this.addFloatingText(this.canvas.width / 2, 100, 'WARNING: BOSS!', '#ff0000', 30);

        this.boss = {
            x: this.canvas.width / 2,
            y: -100,
            width: 120,
            height: 80,
            health: 50 + this.wave * 10,
            maxHealth: 50 + this.wave * 10,
            color: '#ff0000',
            phase: 0,
            phaseTimer: 0,
            fireTimer: 0,
            entering: true
        };
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        this.processTaskQueue();

        // Update combo timer
        if (this.comboTimer > 0) {
            this.comboTimer -= deltaTime;
            if (this.comboTimer <= 0) {
                this.comboKills = 0;
            }
        }

        // Scroll background
        this.scrollY += this.scrollSpeed;

        // Update clouds
        this.clouds.forEach(cloud => {
            cloud.y += this.scrollSpeed * 0.5;
            if (cloud.y > this.canvas.height + 100) {
                cloud.y = -100;
                cloud.x = Math.random() * this.canvas.width;
            }
        });

        // Update islands
        this.islands.forEach(island => {
            island.y += this.scrollSpeed * 0.3;
            if (island.y > this.canvas.height + 100) {
                island.y = -100;
                island.x = Math.random() * this.canvas.width;
            }
        });

        // Auto-pilot player
        this.updatePlayer(deltaTime);

        // Update bullets
        this.updateBullets(deltaTime);

        // Spawn enemies
        this.enemySpawnTimer += deltaTime;
        if (this.enemySpawnTimer >= this.enemySpawnInterval && !this.boss) {
            const tools = ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Task'];
            this.spawnEnemyFromTool(tools[Math.floor(Math.random() * tools.length)]);
            this.enemySpawnTimer = 0;
            this.enemySpawnInterval = Math.max(500, 1500 - this.wave * 50);
        }

        // Update enemies
        this.updateEnemies(deltaTime);

        // Update boss
        if (this.boss) {
            this.updateBoss(deltaTime);
        }

        // Check boss spawn
        if (this.score >= this.nextBossScore && !this.boss) {
            this.spawnBoss();
            this.nextBossScore += 5000 + this.wave * 2000;
        }

        // Update powerups
        this.updatePowerups(deltaTime);

        // Invincibility timer
        if (this.player.invincible) {
            this.player.invincibleTimer -= deltaTime;
            if (this.player.invincibleTimer <= 0) {
                this.player.invincible = false;
            }
        }

        super.update(deltaTime);
    }

    updatePlayer(deltaTime) {
        const player = this.player;

        // Looping maneuver
        if (player.isLooping) {
            player.loopTimer += deltaTime;
            if (player.loopTimer > 600) {
                player.isLooping = false;
                player.invincible = true;
                player.invincibleTimer = 500;
            }
            return;
        }

        // Auto-move: dodge bullets and track enemies
        let targetX = player.x;
        let targetY = player.y;

        // Find nearest enemy bullet to dodge
        let nearestBullet = null;
        let nearestBulletDist = 200;
        for (const bullet of this.enemyBullets) {
            if (bullet.y > player.y - 150 && bullet.y < player.y) {
                const dx = bullet.x - player.x;
                const dist = Math.abs(dx);
                if (dist < nearestBulletDist) {
                    nearestBulletDist = dist;
                    nearestBullet = bullet;
                }
            }
        }

        if (nearestBullet && nearestBulletDist < 80) {
            // Dodge!
            targetX = nearestBullet.x < player.x ? player.x + 100 : player.x - 100;

            // Sometimes loop
            if (Math.random() < 0.005 && !player.isLooping) {
                player.isLooping = true;
                player.loopTimer = 0;
                this.sounds.play('loop');
            }
        } else {
            // Track nearest enemy
            let nearestEnemy = this.boss || this.enemies[0];
            if (nearestEnemy) {
                targetX = nearestEnemy.x;
            }

            // Slight vertical movement
            targetY = this.canvas.height - 80 + Math.sin(Date.now() * 0.002) * 30;
        }

        // Move toward target
        const dx = targetX - player.x;
        const dy = targetY - player.y;
        player.x += dx * 0.05;
        player.y += dy * 0.02;

        // Keep in bounds
        player.x = Math.max(30, Math.min(this.canvas.width - 30, player.x));
        player.y = Math.max(this.canvas.height / 2, Math.min(this.canvas.height - 50, player.y));

        // Auto-fire
        const now = Date.now();
        if (now - player.lastFire >= player.fireRate) {
            this.firePlayerBullet();
            player.lastFire = now;
        }
    }

    firePlayerBullet() {
        const player = this.player;
        const bullets = [];

        // Center bullet
        bullets.push({
            x: player.x,
            y: player.y - 20,
            vy: -10,
            vx: 0
        });

        // Power level extra bullets
        if (player.powerLevel >= 2) {
            bullets.push({ x: player.x - 15, y: player.y - 10, vy: -9, vx: -1 });
            bullets.push({ x: player.x + 15, y: player.y - 10, vy: -9, vx: 1 });
        }

        if (player.powerLevel >= 3) {
            bullets.push({ x: player.x - 25, y: player.y, vy: -8, vx: -2 });
            bullets.push({ x: player.x + 25, y: player.y, vy: -8, vx: 2 });
        }

        bullets.forEach(b => this.playerBullets.push(b));
        this.sounds.play('playerShoot');
    }

    updateBullets(deltaTime) {
        // Player bullets
        for (let i = this.playerBullets.length - 1; i >= 0; i--) {
            const bullet = this.playerBullets[i];
            bullet.x += bullet.vx;
            bullet.y += bullet.vy;

            if (bullet.y < -10) {
                this.playerBullets.splice(i, 1);
                continue;
            }

            // Check enemy collision
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (this.checkCollision(bullet, enemy, 15)) {
                    enemy.health--;
                    this.playerBullets.splice(i, 1);

                    if (enemy.health <= 0) {
                        // Combo tracking
                        this.comboKills++;
                        this.comboTimer = this.comboTimeout;

                        let pointsEarned = enemy.points;

                        // Apply combo multiplier
                        if (this.comboKills >= 3) {
                            const comboMultiplier = Math.min(this.comboKills, 10);
                            pointsEarned = Math.floor(pointsEarned * (1 + comboMultiplier * 0.2));
                            this.sounds.play('combo');
                            this.addFloatingText(enemy.x, enemy.y - 25, `COMBO x${this.comboKills}!`, '#ff00ff');
                        }

                        // Extra effects for error enemies
                        if (enemy.isError) {
                            this.spawnParticles(enemy.x, enemy.y, '#ff0000', 25);
                            this.addFloatingText(enemy.x, enemy.y - 50, 'ERROR DESTROYED!', '#ff4444');
                        }

                        this.score += pointsEarned;
                        this.enemiesKilled++;
                        this.sounds.play('enemyDestroy');
                        this.spawnParticles(enemy.x, enemy.y, enemy.color, 15);
                        this.addFloatingText(enemy.x, enemy.y, `+${pointsEarned}`, '#ffcc00');

                        // Drop powerup
                        if (Math.random() < 0.15) {
                            this.powerups.push({
                                x: enemy.x,
                                y: enemy.y,
                                type: Math.random() < 0.7 ? 'power' : 'score',
                                vy: 2
                            });
                        }

                        this.enemies.splice(j, 1);

                        // Wave progression
                        if (this.enemiesKilled % 20 === 0) {
                            this.wave++;
                            this.addFloatingText(this.canvas.width / 2, 150, `WAVE ${this.wave}`, '#00ffff', 25);
                        }
                    } else {
                        this.sounds.play('enemyHit');
                        this.spawnParticles(bullet.x, bullet.y, '#ffffff', 3);
                    }
                    break;
                }
            }

            // Check boss collision
            if (this.boss && this.playerBullets[i]) {
                if (this.checkCollision(bullet, this.boss, 40)) {
                    this.boss.health--;
                    this.playerBullets.splice(i, 1);
                    this.sounds.play('enemyHit');
                    this.spawnParticles(bullet.x, bullet.y, '#ff4444', 5);

                    if (this.boss.health <= 0) {
                        this.score += 2000 + this.wave * 500;
                        this.sounds.play('enemyDestroy');
                        this.spawnParticles(this.boss.x, this.boss.y, '#ff0000', 30);
                        this.addFloatingText(this.boss.x, this.boss.y, 'BOSS DESTROYED!', '#ffcc00', 30);
                        this.boss = null;
                        this.player.powerLevel = Math.min(3, this.player.powerLevel + 1);
                    }
                }
            }
        }

        // Enemy bullets
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const bullet = this.enemyBullets[i];
            bullet.x += bullet.vx || 0;
            bullet.y += bullet.vy;

            if (bullet.y > this.canvas.height + 10 || bullet.y < -10) {
                this.enemyBullets.splice(i, 1);
                continue;
            }

            // Check player collision
            if (!this.player.invincible && !this.player.isLooping) {
                if (this.checkCollision(bullet, this.player, 15)) {
                    this.enemyBullets.splice(i, 1);
                    this.playerHit();
                }
            }
        }
    }

    checkCollision(obj1, obj2, radius) {
        const dx = obj1.x - obj2.x;
        const dy = obj1.y - obj2.y;
        return Math.sqrt(dx * dx + dy * dy) < radius;
    }

    playerHit() {
        this.player.powerLevel = Math.max(1, this.player.powerLevel - 1);
        this.player.invincible = true;
        this.player.invincibleTimer = 2000;
        this.triggerScreenShake(10);
        this.triggerScreenFlash('#ff0000', 0.3);
        this.spawnParticles(this.player.x, this.player.y, '#ff6644', 10);
    }

    updateEnemies(deltaTime) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            enemy.patternTimer += deltaTime;

            // Movement patterns
            switch (enemy.pattern) {
                case 'straight':
                    enemy.y += enemy.vy;
                    break;

                case 'zigzag':
                    enemy.y += enemy.vy;
                    enemy.x = enemy.baseX + Math.sin(enemy.patternTimer * 0.005 + enemy.patternPhase) * 80;
                    break;

                case 'dive':
                    enemy.y += enemy.vy;
                    if (enemy.y > 100 && enemy.y < 200) {
                        enemy.vy = 3;
                    } else {
                        enemy.vy = 1.5;
                    }
                    break;

                case 'circle':
                    enemy.y += enemy.vy * 0.5;
                    enemy.x = enemy.baseX + Math.cos(enemy.patternTimer * 0.003) * 60;
                    break;
            }

            // Fire bullets
            enemy.fireTimer -= deltaTime;
            if (enemy.fireTimer <= 0 && enemy.y > 50 && enemy.y < this.canvas.height - 100) {
                this.enemyBullets.push({
                    x: enemy.x,
                    y: enemy.y + 20,
                    vy: 4,
                    vx: (this.player.x - enemy.x) * 0.01
                });
                enemy.fireTimer = 2000 + Math.random() * 1000;
            }

            // Remove if off screen
            if (enemy.y > this.canvas.height + 50) {
                this.enemies.splice(i, 1);
            }

            // Check player collision
            if (!this.player.invincible && !this.player.isLooping) {
                if (this.checkCollision(enemy, this.player, 25)) {
                    this.playerHit();
                    enemy.health -= 2;
                    if (enemy.health <= 0) {
                        this.enemies.splice(i, 1);
                    }
                }
            }
        }
    }

    updateBoss(deltaTime) {
        const boss = this.boss;
        if (!boss) return;

        // Entry
        if (boss.entering) {
            boss.y += 1;
            if (boss.y >= 80) {
                boss.entering = false;
            }
            return;
        }

        // Movement
        boss.phaseTimer += deltaTime;
        boss.x = this.canvas.width / 2 + Math.sin(boss.phaseTimer * 0.002) * 200;

        // Attack patterns
        boss.fireTimer -= deltaTime;
        if (boss.fireTimer <= 0) {
            boss.phase = (boss.phase + 1) % 3;
            boss.fireTimer = 500;

            switch (boss.phase) {
                case 0: // Spread shot
                    for (let i = -2; i <= 2; i++) {
                        this.enemyBullets.push({
                            x: boss.x,
                            y: boss.y + 40,
                            vx: i * 1.5,
                            vy: 4
                        });
                    }
                    break;

                case 1: // Aimed shot
                    const angle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
                    for (let i = 0; i < 3; i++) {
                        this.enemyBullets.push({
                            x: boss.x,
                            y: boss.y + 40,
                            vx: Math.cos(angle) * 5,
                            vy: Math.sin(angle) * 5
                        });
                    }
                    break;

                case 2: // Circle shot
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2;
                        this.enemyBullets.push({
                            x: boss.x,
                            y: boss.y + 40,
                            vx: Math.cos(a) * 3,
                            vy: Math.sin(a) * 3
                        });
                    }
                    break;
            }
        }
    }

    updatePowerups(deltaTime) {
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const powerup = this.powerups[i];
            powerup.y += powerup.vy;

            if (powerup.y > this.canvas.height + 20) {
                this.powerups.splice(i, 1);
                continue;
            }

            // Check collection
            if (this.checkCollision(powerup, this.player, 30)) {
                if (powerup.type === 'power') {
                    this.player.powerLevel = Math.min(3, this.player.powerLevel + 1);
                    this.addFloatingText(powerup.x, powerup.y, 'POWER UP!', '#00ff88');
                } else {
                    this.score += 500;
                    this.addFloatingText(powerup.x, powerup.y, '+500', '#ffcc00');
                }
                this.sounds.play('powerup');
                this.powerups.splice(i, 1);
            }
        }
    }

    render() {
        const ctx = this.ctx;

        // Ocean background
        const oceanGrad = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        oceanGrad.addColorStop(0, '#001133');
        oceanGrad.addColorStop(1, '#003366');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Islands
        ctx.fillStyle = '#228b22';
        this.islands.forEach(island => {
            ctx.beginPath();
            ctx.ellipse(island.x, island.y, island.width, island.height, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Clouds
        this.clouds.forEach(cloud => {
            ctx.fillStyle = `rgba(255, 255, 255, ${cloud.opacity})`;
            ctx.beginPath();
            ctx.arc(cloud.x, cloud.y, cloud.width / 3, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.width / 3, cloud.y - 10, cloud.width / 4, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.width / 2, cloud.y, cloud.width / 3.5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Enemies
        this.enemies.forEach(enemy => this.renderEnemy(enemy));

        // Boss
        if (this.boss) {
            this.renderBoss();
        }

        // Powerups
        this.powerups.forEach(powerup => this.renderPowerup(powerup));

        // Player bullets
        ctx.fillStyle = '#00ffff';
        this.playerBullets.forEach(bullet => {
            ctx.beginPath();
            ctx.ellipse(bullet.x, bullet.y, 3, 8, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Enemy bullets
        ctx.fillStyle = '#ff6644';
        this.enemyBullets.forEach(bullet => {
            ctx.beginPath();
            ctx.arc(bullet.x, bullet.y, 5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Player
        this.renderPlayer();

        // UI
        this.renderUI();

        // Base effects
        super.render();
    }

    renderPlayer() {
        const ctx = this.ctx;
        const player = this.player;

        if (player.isLooping) {
            // Loop animation
            ctx.save();
            ctx.translate(player.x, player.y);
            ctx.rotate(player.loopTimer * 0.02);
            ctx.scale(1, Math.cos(player.loopTimer * 0.01));
            this.drawPlane(0, 0, '#00ff88', false);
            ctx.restore();
            return;
        }

        // Invincibility flash
        if (player.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
            return;
        }

        this.drawPlane(player.x, player.y, '#00ff88', false);

        // Power level indicator
        ctx.fillStyle = '#00ff88';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`PWR:${'*'.repeat(player.powerLevel)}`, player.x, player.y + 40);
    }

    drawPlane(x, y, color, isEnemy) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(x, y);
        if (isEnemy) ctx.rotate(Math.PI);

        // Body
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.lineTo(10, 10);
        ctx.lineTo(5, 20);
        ctx.lineTo(-5, 20);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fill();

        // Wings
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(-25, 10);
        ctx.lineTo(-25, 15);
        ctx.lineTo(-5, 10);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(25, 10);
        ctx.lineTo(25, 15);
        ctx.lineTo(5, 10);
        ctx.closePath();
        ctx.fill();

        // Cockpit
        ctx.fillStyle = '#00ffff';
        ctx.beginPath();
        ctx.ellipse(0, -5, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    renderEnemy(enemy) {
        this.drawPlane(enemy.x, enemy.y, enemy.color, true);

        // Tool label
        if (enemy.tool) {
            this.ctx.fillStyle = '#ffffff88';
            this.ctx.font = '8px JetBrains Mono';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(enemy.tool, enemy.x, enemy.y - 30);
        }
    }

    renderBoss() {
        const ctx = this.ctx;
        const boss = this.boss;

        // Body
        ctx.fillStyle = boss.color;
        ctx.beginPath();
        ctx.moveTo(boss.x, boss.y - 40);
        ctx.lineTo(boss.x + 60, boss.y + 20);
        ctx.lineTo(boss.x + 40, boss.y + 40);
        ctx.lineTo(boss.x - 40, boss.y + 40);
        ctx.lineTo(boss.x - 60, boss.y + 20);
        ctx.closePath();
        ctx.fill();

        // Wings
        ctx.fillRect(boss.x - 80, boss.y, 160, 20);

        // Health bar
        const barWidth = 100;
        const healthPercent = boss.health / boss.maxHealth;

        ctx.fillStyle = '#333';
        ctx.fillRect(boss.x - barWidth / 2, boss.y - 60, barWidth, 8);

        ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
        ctx.fillRect(boss.x - barWidth / 2, boss.y - 60, barWidth * healthPercent, 8);

        ctx.fillStyle = '#fff';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BOSS', boss.x, boss.y - 70);
    }

    renderPowerup(powerup) {
        const ctx = this.ctx;
        const pulse = Math.sin(Date.now() * 0.01) * 3;

        ctx.fillStyle = powerup.type === 'power' ? '#00ff88' : '#ffcc00';
        ctx.beginPath();
        ctx.arc(powerup.x, powerup.y, 12 + pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(powerup.type === 'power' ? 'P' : '$', powerup.x, powerup.y + 4);
    }

    renderUI() {
        const ctx = this.ctx;

        // Score
        ctx.fillStyle = '#00ff88';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE: ${this.formatNumber(this.score)}`, 15, 30);

        // Wave
        ctx.fillStyle = '#ffcc00';
        ctx.fillText(`WAVE: ${this.wave}`, 15, 55);

        // Kills
        ctx.fillStyle = '#ff6666';
        ctx.textAlign = 'right';
        ctx.fillText(`KILLS: ${this.enemiesKilled}`, this.canvas.width - 15, 30);
    }
}
