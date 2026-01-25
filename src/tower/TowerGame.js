// Tower Defense: Repo Guardian - Game Engine
// Defend your repository from bugs and errors with tool-powered towers

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

class TowerSoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.masterVolume = 0.3;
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
            return ['waveStart', 'enemyReachBase', 'error', 'bossSpawn'].includes(soundType);
        }
        return true;
    }

    play(type) {
        if (!this.enabled) return;
        if (!this.shouldPlay(type)) return;
        this.init();

        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        const filter = this.audioContext.createBiquadFilter();

        oscillator.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        switch (type) {
            case 'towerPlace':
                oscillator.frequency.setValueAtTime(300, now);
                oscillator.frequency.exponentialRampToValueAtTime(600, now + 0.1);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                oscillator.start(now);
                oscillator.stop(now + 0.15);
                break;

            case 'towerShoot':
                oscillator.frequency.setValueAtTime(800, now);
                oscillator.frequency.exponentialRampToValueAtTime(400, now + 0.05);
                oscillator.type = 'sawtooth';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(2000, now);
                gainNode.gain.setValueAtTime(this.masterVolume * 0.2, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                oscillator.start(now);
                oscillator.stop(now + 0.08);
                break;

            case 'enemyHit':
                oscillator.frequency.setValueAtTime(200, now);
                oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.1);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                oscillator.start(now);
                oscillator.stop(now + 0.1);
                break;

            case 'enemyDeath':
                oscillator.frequency.setValueAtTime(400, now);
                oscillator.frequency.exponentialRampToValueAtTime(50, now + 0.3);
                oscillator.type = 'sawtooth';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                oscillator.start(now);
                oscillator.stop(now + 0.3);
                break;

            case 'enemyReachBase':
                oscillator.frequency.setValueAtTime(150, now);
                oscillator.frequency.exponentialRampToValueAtTime(80, now + 0.4);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.5, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                oscillator.start(now);
                oscillator.stop(now + 0.4);
                break;

            case 'waveStart':
                oscillator.frequency.setValueAtTime(440, now);
                oscillator.frequency.setValueAtTime(550, now + 0.1);
                oscillator.frequency.setValueAtTime(660, now + 0.2);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                oscillator.start(now);
                oscillator.stop(now + 0.4);
                break;

            case 'upgrade':
                oscillator.frequency.setValueAtTime(400, now);
                oscillator.frequency.exponentialRampToValueAtTime(800, now + 0.15);
                oscillator.frequency.exponentialRampToValueAtTime(1200, now + 0.3);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.3, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                oscillator.start(now);
                oscillator.stop(now + 0.35);
                break;

            case 'error':
                // Alarm sound for errors
                oscillator.frequency.setValueAtTime(200, now);
                oscillator.frequency.setValueAtTime(300, now + 0.1);
                oscillator.frequency.setValueAtTime(200, now + 0.2);
                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                oscillator.start(now);
                oscillator.stop(now + 0.3);
                break;

            case 'bossSpawn':
                // Deep warning for boss enemies
                oscillator.frequency.setValueAtTime(80, now);
                oscillator.frequency.exponentialRampToValueAtTime(60, now + 0.5);
                oscillator.type = 'sawtooth';
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(500, now);
                gainNode.gain.setValueAtTime(this.masterVolume * 0.5, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                oscillator.start(now);
                oscillator.stop(now + 0.5);
                break;

            case 'combo':
                // Quick ascending notes for kill streak
                oscillator.frequency.setValueAtTime(600, now);
                oscillator.frequency.setValueAtTime(800, now + 0.05);
                oscillator.frequency.setValueAtTime(1000, now + 0.1);
                oscillator.type = 'sine';
                gainNode.gain.setValueAtTime(this.masterVolume * 0.25, now);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                oscillator.start(now);
                oscillator.stop(now + 0.15);
                break;
        }
    }
}

export class TowerGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx, {
            backgroundColor: '#0a0a1a'
        });

        this.sounds = new TowerSoundManager();

        // Enhanced visual effects
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'scifi',
            maxParticles: 200,
            enableDecals: false
        });

        // Game grid
        this.gridWidth = 20;
        this.gridHeight = 12;
        this.cellSize = 40;
        this.gridOffsetX = (canvas.width - this.gridWidth * this.cellSize) / 2;
        this.gridOffsetY = 60;

        // Path from left to right (will be generated)
        this.path = [];
        this.pathCells = new Set();

        // Towers
        this.towers = [];
        this.towerTypes = {
            'Read': { color: '#00ff88', damage: 15, range: 120, fireRate: 800, name: 'Scanner' },
            'Write': { color: '#ff6644', damage: 40, range: 80, fireRate: 1500, name: 'Writer' },
            'Edit': { color: '#ffcc00', damage: 25, range: 100, fireRate: 600, name: 'Editor' },
            'Bash': { color: '#cc66ff', damage: 50, range: 90, fireRate: 2000, name: 'Executor' },
            'Grep': { color: '#00ccff', damage: 20, range: 150, fireRate: 700, name: 'Searcher' },
            'Task': { color: '#ff66ff', damage: 30, range: 110, fireRate: 1000, name: 'Tasker' }
        };

        // Enemies
        this.enemies = [];
        this.enemyQueue = [];
        this.spawnTimer = 0;
        this.spawnInterval = 1500;

        // Projectiles
        this.projectiles = [];

        // Wave system
        this.wave = 1;
        this.waveEnemies = 0;
        this.waveKills = 0;
        this.betweenWaves = false;
        this.waveTimer = 0;

        // Game stats
        this.lives = 20;
        this.gold = 0;
        this.towersPlaced = 0;
        this.enemiesKilled = 0;

        // Pending tower placement
        this.pendingTowers = [];

        // Visual
        this.stars = [];
        this.generateStars();
        this.generatePath();
    }

    generateStars() {
        for (let i = 0; i < 100; i++) {
            this.stars.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                size: Math.random() * 2 + 0.5,
                brightness: Math.random()
            });
        }
    }

    generatePath() {
        // Generate a winding path from left to right
        this.path = [];
        let y = Math.floor(this.gridHeight / 2);

        for (let x = 0; x < this.gridWidth; x++) {
            this.path.push({ x, y });
            this.pathCells.add(`${x},${y}`);

            // Occasionally change direction
            if (x < this.gridWidth - 1 && Math.random() < 0.3) {
                const dir = Math.random() < 0.5 ? -1 : 1;
                const newY = y + dir;
                if (newY >= 1 && newY < this.gridHeight - 1) {
                    y = newY;
                    this.path.push({ x, y });
                    this.pathCells.add(`${x},${y}`);
                }
            }
        }
    }

    start() {
        super.start();
        this.startWave();
    }

    startWave() {
        this.waveEnemies = 5 + this.wave * 3;
        this.waveKills = 0;
        this.betweenWaves = false;
        this.spawnInterval = Math.max(500, 1500 - this.wave * 50);
        this.sounds.play('waveStart');
        this.addFloatingText(this.canvas.width / 2, 100, `WAVE ${this.wave}`, '#ffcc00', 40);
    }

    queueTask(task) {
        super.queueTask(task);

        // Check for errors - spawn stronger enemies on errors
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > (this.lastErrorCount || 0)) {
            this.onNewError(currentErrors - (this.lastErrorCount || 0));
            this.sounds.play('error');
            // Spawn extra error enemies
            this.spawnErrorEnemy();
        }
        this.lastErrorCount = currentErrors;

        // Get language for tower color customization
        const lang = this.getTaskLanguage(task);

        // Each tool creates a tower in the pending queue
        this.pendingTowers.push({
            tool: task.tool,
            timestamp: Date.now(),
            language: lang
        });
    }

    // Extract language from task
    getTaskLanguage(task) {
        const filePath = task.eventData?.tool_input?.file_path ||
                        task.eventData?.tool_input?.path || '';
        const ext = filePath.split('.').pop()?.toLowerCase();
        const extToLang = {
            'js': 'javascript', 'ts': 'typescript', 'py': 'python',
            'java': 'java', 'go': 'go', 'rs': 'rust', 'c': 'c', 'cpp': 'cpp',
            'rb': 'ruby', 'php': 'php', 'swift': 'swift', 'kt': 'kotlin',
            'html': 'html', 'css': 'css', 'json': 'json', 'sh': 'shell'
        };
        return extToLang[ext] || null;
    }

    spawnErrorEnemy() {
        // Spawn a special error enemy
        if (this.path && this.path.length > 0) {
            const startPoint = this.path[0];
            this.enemies.push({
                x: startPoint.x,
                y: startPoint.y,
                pathIndex: 0,
                type: 'error',
                health: 150 + this.wave * 30,
                maxHealth: 150 + this.wave * 30,
                speed: 0.8,
                reward: 50,
                color: '#ff0000',
                isError: true
            });
            this.sounds.play('bossSpawn');
        }
    }

    processTaskQueue() {
        while (this.taskQueue.length > 0) {
            const task = this.taskQueue.shift();
            this.placeTowerFromTool(task.tool);
        }
    }

    placeTowerFromTool(tool) {
        const towerType = this.towerTypes[tool] || this.towerTypes['Read'];

        // Find a valid placement spot (not on path, not occupied)
        let attempts = 0;
        while (attempts < 50) {
            const gridX = Math.floor(Math.random() * this.gridWidth);
            const gridY = Math.floor(Math.random() * this.gridHeight);

            if (!this.pathCells.has(`${gridX},${gridY}`) &&
                !this.towers.some(t => t.gridX === gridX && t.gridY === gridY)) {

                const tower = {
                    gridX,
                    gridY,
                    x: this.gridOffsetX + gridX * this.cellSize + this.cellSize / 2,
                    y: this.gridOffsetY + gridY * this.cellSize + this.cellSize / 2,
                    type: tool,
                    ...towerType,
                    level: 1,
                    lastFire: 0,
                    angle: 0,
                    targetEnemy: null
                };

                this.towers.push(tower);
                this.towersPlaced++;
                this.sounds.play('towerPlace');
                this.spawnParticles(tower.x, tower.y, towerType.color, 10);
                this.addFloatingText(tower.x, tower.y - 20, `+${towerType.name}`, towerType.color);
                break;
            }
            attempts++;
        }
    }

    spawnEnemy() {
        if (this.waveEnemies <= 0) return;

        const types = ['bug', 'error', 'warning', 'virus'];
        const type = types[Math.floor(Math.random() * types.length)];

        const baseHealth = 50 + this.wave * 20;
        const baseSpeed = 0.3 + Math.min(this.wave * 0.02, 0.5);

        const enemy = {
            type,
            pathIndex: 0,
            pathProgress: 0,
            x: this.gridOffsetX + this.path[0].x * this.cellSize + this.cellSize / 2,
            y: this.gridOffsetY + this.path[0].y * this.cellSize + this.cellSize / 2,
            health: baseHealth * (type === 'virus' ? 2 : type === 'error' ? 1.5 : 1),
            maxHealth: baseHealth * (type === 'virus' ? 2 : type === 'error' ? 1.5 : 1),
            speed: baseSpeed * (type === 'warning' ? 1.5 : type === 'virus' ? 0.7 : 1),
            color: type === 'bug' ? '#ff4444' : type === 'error' ? '#ff8800' : type === 'warning' ? '#ffff00' : '#ff00ff',
            value: 10 + this.wave * 2,
            size: type === 'virus' ? 18 : 14
        };

        this.enemies.push(enemy);
        this.waveEnemies--;
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        this.processTaskQueue();

        // Spawn enemies
        this.spawnTimer += deltaTime;
        if (this.spawnTimer >= this.spawnInterval && this.waveEnemies > 0) {
            this.spawnEnemy();
            this.spawnTimer = 0;
        }

        // Update enemies
        this.updateEnemies(deltaTime);

        // Update towers
        this.updateTowers(deltaTime);

        // Update projectiles
        this.updateProjectiles(deltaTime);

        // Check wave completion
        if (this.waveEnemies <= 0 && this.enemies.length === 0 && !this.betweenWaves) {
            this.betweenWaves = true;
            this.waveTimer = 3000;
        }

        if (this.betweenWaves) {
            this.waveTimer -= deltaTime;
            if (this.waveTimer <= 0) {
                this.wave++;
                this.startWave();
            }
        }

        // Update stars
        this.stars.forEach(star => {
            star.brightness = 0.3 + Math.sin(Date.now() * 0.002 + star.x) * 0.7;
        });

        super.update(deltaTime);
    }

    updateEnemies(deltaTime) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];

            // Move along path
            if (enemy.pathIndex < this.path.length - 1) {
                const currentCell = this.path[enemy.pathIndex];
                const nextCell = this.path[enemy.pathIndex + 1];

                const targetX = this.gridOffsetX + nextCell.x * this.cellSize + this.cellSize / 2;
                const targetY = this.gridOffsetY + nextCell.y * this.cellSize + this.cellSize / 2;

                const dx = targetX - enemy.x;
                const dy = targetY - enemy.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < enemy.speed * deltaTime * 0.1) {
                    enemy.pathIndex++;
                    enemy.x = targetX;
                    enemy.y = targetY;
                } else {
                    enemy.x += (dx / dist) * enemy.speed * deltaTime * 0.1;
                    enemy.y += (dy / dist) * enemy.speed * deltaTime * 0.1;
                }
            } else {
                // Enemy reached the end
                this.lives--;
                this.sounds.play('enemyReachBase');
                this.triggerScreenShake(10);
                this.addFloatingText(enemy.x, enemy.y, '-1 LIFE', '#ff0000', 20);
                this.enemies.splice(i, 1);
                continue;
            }

            // Check if dead
            if (enemy.health <= 0) {
                this.sounds.play('enemyDeath');
                this.gold += enemy.value;
                this.score += enemy.value * 10;
                this.enemiesKilled++;
                this.waveKills++;
                this.spawnParticles(enemy.x, enemy.y, enemy.color, 15);
                this.addFloatingText(enemy.x, enemy.y, `+${enemy.value}`, '#ffcc00');
                this.enemies.splice(i, 1);
            }
        }
    }

    updateTowers(deltaTime) {
        const now = Date.now();

        for (const tower of this.towers) {
            // Find target
            let closestEnemy = null;
            let closestDist = tower.range;

            for (const enemy of this.enemies) {
                const dx = enemy.x - tower.x;
                const dy = enemy.y - tower.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < closestDist) {
                    closestDist = dist;
                    closestEnemy = enemy;
                }
            }

            tower.targetEnemy = closestEnemy;

            if (closestEnemy) {
                // Rotate towards target
                const dx = closestEnemy.x - tower.x;
                const dy = closestEnemy.y - tower.y;
                tower.angle = Math.atan2(dy, dx);

                // Fire if ready
                if (now - tower.lastFire >= tower.fireRate) {
                    this.fireProjectile(tower, closestEnemy);
                    tower.lastFire = now;
                }
            }
        }
    }

    fireProjectile(tower, target) {
        const dx = target.x - tower.x;
        const dy = target.y - tower.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        this.projectiles.push({
            x: tower.x,
            y: tower.y,
            vx: (dx / dist) * 8,
            vy: (dy / dist) * 8,
            damage: tower.damage,
            color: tower.color,
            target
        });

        this.sounds.play('towerShoot');
    }

    updateProjectiles(deltaTime) {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];

            proj.x += proj.vx;
            proj.y += proj.vy;

            // Check collision with target
            if (proj.target && this.enemies.includes(proj.target)) {
                const dx = proj.x - proj.target.x;
                const dy = proj.y - proj.target.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 15) {
                    proj.target.health -= proj.damage;
                    this.sounds.play('enemyHit');
                    this.spawnParticles(proj.x, proj.y, proj.color, 5);
                    this.projectiles.splice(i, 1);
                    continue;
                }
            }

            // Remove if out of bounds
            if (proj.x < 0 || proj.x > this.canvas.width ||
                proj.y < 0 || proj.y > this.canvas.height) {
                this.projectiles.splice(i, 1);
            }
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.fillStyle = this.options.backgroundColor;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw stars
        this.renderStars();

        // Draw grid
        this.renderGrid();

        // Draw path
        this.renderPath();

        // Draw towers
        this.renderTowers();

        // Draw enemies
        this.renderEnemies();

        // Draw projectiles
        this.renderProjectiles();

        // Draw UI
        this.renderUI();

        // Base effects
        super.render();
    }

    renderStars() {
        const ctx = this.ctx;
        this.stars.forEach(star => {
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    renderGrid() {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(50, 100, 150, 0.2)';
        ctx.lineWidth = 1;

        for (let x = 0; x <= this.gridWidth; x++) {
            ctx.beginPath();
            ctx.moveTo(this.gridOffsetX + x * this.cellSize, this.gridOffsetY);
            ctx.lineTo(this.gridOffsetX + x * this.cellSize, this.gridOffsetY + this.gridHeight * this.cellSize);
            ctx.stroke();
        }

        for (let y = 0; y <= this.gridHeight; y++) {
            ctx.beginPath();
            ctx.moveTo(this.gridOffsetX, this.gridOffsetY + y * this.cellSize);
            ctx.lineTo(this.gridOffsetX + this.gridWidth * this.cellSize, this.gridOffsetY + y * this.cellSize);
            ctx.stroke();
        }
    }

    renderPath() {
        const ctx = this.ctx;

        // Draw path cells
        ctx.fillStyle = 'rgba(100, 80, 60, 0.4)';
        for (const cell of this.path) {
            ctx.fillRect(
                this.gridOffsetX + cell.x * this.cellSize + 2,
                this.gridOffsetY + cell.y * this.cellSize + 2,
                this.cellSize - 4,
                this.cellSize - 4
            );
        }

        // Draw path line
        ctx.strokeStyle = 'rgba(200, 150, 100, 0.5)';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let i = 0; i < this.path.length; i++) {
            const cell = this.path[i];
            const x = this.gridOffsetX + cell.x * this.cellSize + this.cellSize / 2;
            const y = this.gridOffsetY + cell.y * this.cellSize + this.cellSize / 2;
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw spawn point
        const spawn = this.path[0];
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.arc(
            this.gridOffsetX + spawn.x * this.cellSize + this.cellSize / 2,
            this.gridOffsetY + spawn.y * this.cellSize + this.cellSize / 2,
            8, 0, Math.PI * 2
        );
        ctx.fill();

        // Draw base (end point)
        const base = this.path[this.path.length - 1];
        ctx.fillStyle = '#ff4444';
        ctx.fillRect(
            this.gridOffsetX + base.x * this.cellSize + 5,
            this.gridOffsetY + base.y * this.cellSize + 5,
            this.cellSize - 10,
            this.cellSize - 10
        );
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText('REPO',
            this.gridOffsetX + base.x * this.cellSize + this.cellSize / 2,
            this.gridOffsetY + base.y * this.cellSize + this.cellSize / 2 + 4
        );
    }

    renderTowers() {
        const ctx = this.ctx;

        for (const tower of this.towers) {
            // Range indicator (when targeting)
            if (tower.targetEnemy) {
                ctx.strokeStyle = `${tower.color}33`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(tower.x, tower.y, tower.range, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Tower base
            ctx.fillStyle = '#333';
            ctx.beginPath();
            ctx.arc(tower.x, tower.y, 15, 0, Math.PI * 2);
            ctx.fill();

            // Tower color ring
            ctx.strokeStyle = tower.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(tower.x, tower.y, 15, 0, Math.PI * 2);
            ctx.stroke();

            // Tower turret
            ctx.save();
            ctx.translate(tower.x, tower.y);
            ctx.rotate(tower.angle);
            ctx.fillStyle = tower.color;
            ctx.fillRect(0, -4, 20, 8);
            ctx.restore();

            // Level indicator
            if (tower.level > 1) {
                ctx.fillStyle = '#ffcc00';
                ctx.font = '10px JetBrains Mono';
                ctx.textAlign = 'center';
                ctx.fillText(`Lv${tower.level}`, tower.x, tower.y + 25);
            }
        }
    }

    renderEnemies() {
        const ctx = this.ctx;

        for (const enemy of this.enemies) {
            // Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(enemy.x, enemy.y + enemy.size, enemy.size * 0.8, enemy.size * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();

            // Enemy body
            ctx.fillStyle = enemy.color;

            if (enemy.type === 'bug') {
                // Bug shape (beetle-like)
                ctx.beginPath();
                ctx.ellipse(enemy.x, enemy.y, enemy.size, enemy.size * 0.7, 0, 0, Math.PI * 2);
                ctx.fill();
                // Antennae
                ctx.strokeStyle = enemy.color;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(enemy.x - 5, enemy.y - enemy.size * 0.5);
                ctx.lineTo(enemy.x - 8, enemy.y - enemy.size);
                ctx.moveTo(enemy.x + 5, enemy.y - enemy.size * 0.5);
                ctx.lineTo(enemy.x + 8, enemy.y - enemy.size);
                ctx.stroke();
            } else if (enemy.type === 'error') {
                // Error (X shape)
                ctx.lineWidth = 4;
                ctx.strokeStyle = enemy.color;
                ctx.beginPath();
                ctx.moveTo(enemy.x - enemy.size, enemy.y - enemy.size);
                ctx.lineTo(enemy.x + enemy.size, enemy.y + enemy.size);
                ctx.moveTo(enemy.x + enemy.size, enemy.y - enemy.size);
                ctx.lineTo(enemy.x - enemy.size, enemy.y + enemy.size);
                ctx.stroke();
            } else if (enemy.type === 'warning') {
                // Warning (triangle)
                ctx.beginPath();
                ctx.moveTo(enemy.x, enemy.y - enemy.size);
                ctx.lineTo(enemy.x + enemy.size, enemy.y + enemy.size * 0.7);
                ctx.lineTo(enemy.x - enemy.size, enemy.y + enemy.size * 0.7);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#000';
                ctx.font = `${enemy.size}px Arial`;
                ctx.textAlign = 'center';
                ctx.fillText('!', enemy.x, enemy.y + 5);
            } else {
                // Virus (spiky circle)
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const angle = (i / 8) * Math.PI * 2;
                    const r = i % 2 === 0 ? enemy.size : enemy.size * 0.6;
                    const x = enemy.x + Math.cos(angle) * r;
                    const y = enemy.y + Math.sin(angle) * r;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();
            }

            // Health bar
            const barWidth = enemy.size * 2;
            const barHeight = 4;
            const healthPercent = enemy.health / enemy.maxHealth;

            ctx.fillStyle = '#333';
            ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.size - 10, barWidth, barHeight);

            ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
            ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.size - 10, barWidth * healthPercent, barHeight);
        }
    }

    renderProjectiles() {
        const ctx = this.ctx;

        for (const proj of this.projectiles) {
            ctx.fillStyle = proj.color;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, 5, 0, Math.PI * 2);
            ctx.fill();

            // Trail
            ctx.strokeStyle = `${proj.color}66`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(proj.x, proj.y);
            ctx.lineTo(proj.x - proj.vx * 3, proj.y - proj.vy * 3);
            ctx.stroke();
        }
    }

    renderUI() {
        const ctx = this.ctx;

        // Wave indicator
        if (this.betweenWaves) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(this.canvas.width / 2 - 100, 20, 200, 30);
            ctx.fillStyle = '#ffcc00';
            ctx.font = '14px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`NEXT WAVE IN ${Math.ceil(this.waveTimer / 1000)}`, this.canvas.width / 2, 42);
        }

        // Lives hearts
        ctx.fillStyle = '#ff4444';
        ctx.font = '16px Arial';
        for (let i = 0; i < Math.min(this.lives, 20); i++) {
            ctx.fillText('♥', 10 + (i % 10) * 18, 25 + Math.floor(i / 10) * 20);
        }

        // Tower count
        ctx.fillStyle = '#888';
        ctx.font = '12px JetBrains Mono';
        ctx.textAlign = 'left';
        ctx.fillText(`TOWERS: ${this.towers.length}`, 10, this.canvas.height - 10);

        ctx.textAlign = 'right';
        ctx.fillText(`KILLS: ${this.enemiesKilled}`, this.canvas.width - 10, this.canvas.height - 10);
    }
}
