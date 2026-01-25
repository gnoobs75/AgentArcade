// Tetris: Code Blocks - Tools become tetrominos falling into place
// Watch as Claude's coding activity builds a structure block by block

import { BaseGame } from '../shared/BaseGame.js';
import { VisualEffectsManager } from '../shared/VisualEffectsManager.js';

export class TetrisGame extends BaseGame {
    constructor(canvas, ctx) {
        super(canvas, ctx);

        // Grid settings
        this.cols = 10;
        this.rows = 20;
        this.cellSize = Math.floor(Math.min(
            (this.height - 100) / this.rows,
            (this.width - 200) / this.cols
        ));
        this.gridX = (this.width - this.cols * this.cellSize) / 2 - 80;
        this.gridY = 50;

        // Game board
        this.board = this.createBoard();

        // Current and next pieces
        this.currentPiece = null;
        this.nextPiece = null;
        this.holdPiece = null;
        this.canHold = true;

        // Piece queue from tasks
        this.pieceQueue = [];

        // Game state
        this.linesCleared = 0;
        this.level = 1;
        this.dropInterval = 1000;
        this.dropTimer = 0;
        this.lockDelay = 500;
        this.lockTimer = 0;
        this.isLocking = false;

        // Ghost piece
        this.ghostY = 0;

        // Effects
        this.lineClearEffect = null;
        this.flashLines = [];

        // Sound manager
        this.sounds = new TetrisSoundManager();

        // Visual effects manager
        this.vfx = new VisualEffectsManager(ctx, canvas, {
            theme: 'arcade',
            maxParticles: 200,
            enableDecals: false
        });

        // Tetromino definitions (classic shapes)
        this.tetrominoes = {
            I: { shape: [[1,1,1,1]], color: '#00ffff' },
            O: { shape: [[1,1],[1,1]], color: '#ffff00' },
            T: { shape: [[0,1,0],[1,1,1]], color: '#ff00ff' },
            S: { shape: [[0,1,1],[1,1,0]], color: '#00ff00' },
            Z: { shape: [[1,1,0],[0,1,1]], color: '#ff0000' },
            J: { shape: [[1,0,0],[1,1,1]], color: '#0000ff' },
            L: { shape: [[0,0,1],[1,1,1]], color: '#ff8800' }
        };

        // Map tools to tetromino types
        this.toolToTetromino = {
            'Read': 'I',      // Long reads
            'Write': 'O',     // Solid writes
            'Edit': 'T',      // Versatile edits
            'Grep': 'S',      // Search patterns
            'Glob': 'Z',      // File patterns
            'Bash': 'J',      // Commands
            'Task': 'L',      // Tasks
            'WebFetch': 'T',
            'WebSearch': 'S',
            'TodoWrite': 'O'
        };

        // Statistics
        this.pieceStats = { I: 0, O: 0, T: 0, S: 0, Z: 0, J: 0, L: 0 };

        // Enhanced telemetry tracking
        this.lastErrorCount = 0;
        this.comboCount = 0;
        this.backToBackTetris = false;
    }

    createBoard() {
        return Array(this.rows).fill(null).map(() =>
            Array(this.cols).fill(null)
        );
    }

    start() {
        super.start();
        this.board = this.createBoard();
        this.score = 0;
        this.linesCleared = 0;
        this.level = 1;
        this.dropInterval = 1000;

        this.spawnNextPiece();
        this.spawnPiece();
        this.sounds.init();
    }

    queueTask(task) {
        super.queueTask(task);

        // Check for new errors
        const currentErrors = task.eventData?.sessionMetrics?.errorCount || 0;
        if (currentErrors > this.lastErrorCount) {
            this.onNewError(currentErrors - this.lastErrorCount);
            this.sounds.play('error');
        }
        this.lastErrorCount = currentErrors;

        // Convert task to piece
        const tetrominoType = this.toolToTetromino[task.tool] ||
            ['I', 'O', 'T', 'S', 'Z', 'J', 'L'][Math.floor(Math.random() * 7)];

        // Determine color from language or tool
        let pieceColor = this.getToolColor(task.tool);
        const lang = this.getTaskLanguage(task);
        if (lang) {
            pieceColor = this.getLanguageColor(lang);
        }

        // Error pieces are red-tinted
        const isError = currentErrors > this.lastErrorCount;

        this.pieceQueue.push({
            type: tetrominoType,
            tool: task.tool,
            task: task,
            color: isError ? '#ff4444' : pieceColor,
            language: lang,
            isError: isError
        });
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

    spawnNextPiece() {
        let pieceData;

        if (this.pieceQueue.length > 0) {
            pieceData = this.pieceQueue.shift();
        } else {
            // Random piece if no tasks
            const types = Object.keys(this.tetrominoes);
            const type = types[Math.floor(Math.random() * types.length)];
            pieceData = {
                type: type,
                tool: null,
                color: this.tetrominoes[type].color
            };
        }

        const template = this.tetrominoes[pieceData.type];
        this.nextPiece = {
            type: pieceData.type,
            shape: template.shape.map(row => [...row]),
            color: pieceData.color || template.color,
            tool: pieceData.tool,
            task: pieceData.task,
            x: 0,
            y: 0
        };
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.spawnNextPiece();
        }

        this.currentPiece = this.nextPiece;
        this.currentPiece.x = Math.floor((this.cols - this.currentPiece.shape[0].length) / 2);
        this.currentPiece.y = 0;

        this.spawnNextPiece();
        this.canHold = true;
        this.isLocking = false;
        this.updateGhost();

        // Update stats
        this.pieceStats[this.currentPiece.type]++;

        // Check game over
        if (this.checkCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.shape)) {
            this.gameOver();
        }
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        super.update(deltaTime);

        // Process line clear effect
        if (this.lineClearEffect) {
            this.lineClearEffect.timer -= deltaTime;
            if (this.lineClearEffect.timer <= 0) {
                this.removeLines(this.lineClearEffect.lines);
                this.lineClearEffect = null;
            }
            return;
        }

        if (!this.currentPiece) {
            this.spawnPiece();
            return;
        }

        // Drop timer
        this.dropTimer += deltaTime;

        // Lock delay handling
        if (this.isLocking) {
            this.lockTimer += deltaTime;
            if (this.lockTimer >= this.lockDelay) {
                this.lockPiece();
            }
        } else if (this.dropTimer >= this.dropInterval) {
            this.dropTimer = 0;
            this.movePiece(0, 1);
        }

        // Update visual effects
        this.vfx.update(deltaTime);
    }

    movePiece(dx, dy) {
        if (!this.currentPiece) return false;

        const newX = this.currentPiece.x + dx;
        const newY = this.currentPiece.y + dy;

        if (!this.checkCollision(newX, newY, this.currentPiece.shape)) {
            this.currentPiece.x = newX;
            this.currentPiece.y = newY;

            if (dy > 0) {
                // Reset lock timer on downward movement
                this.isLocking = false;
                this.lockTimer = 0;
            }

            this.updateGhost();
            return true;
        } else if (dy > 0) {
            // Piece hit bottom or another piece
            this.isLocking = true;
            this.lockTimer = 0;
        }

        return false;
    }

    rotatePiece(direction = 1) {
        if (!this.currentPiece) return false;

        const rotated = this.rotateMatrix(this.currentPiece.shape, direction);

        // Try basic rotation
        if (!this.checkCollision(this.currentPiece.x, this.currentPiece.y, rotated)) {
            this.currentPiece.shape = rotated;
            this.sounds.play('rotate');
            this.updateGhost();
            return true;
        }

        // Wall kicks
        const kicks = [-1, 1, -2, 2];
        for (const kick of kicks) {
            if (!this.checkCollision(this.currentPiece.x + kick, this.currentPiece.y, rotated)) {
                this.currentPiece.x += kick;
                this.currentPiece.shape = rotated;
                this.sounds.play('rotate');
                this.updateGhost();
                return true;
            }
        }

        return false;
    }

    rotateMatrix(matrix, direction) {
        const rows = matrix.length;
        const cols = matrix[0].length;
        const rotated = [];

        if (direction > 0) {
            // Clockwise
            for (let c = 0; c < cols; c++) {
                rotated[c] = [];
                for (let r = rows - 1; r >= 0; r--) {
                    rotated[c][rows - 1 - r] = matrix[r][c];
                }
            }
        } else {
            // Counter-clockwise
            for (let c = cols - 1; c >= 0; c--) {
                rotated[cols - 1 - c] = [];
                for (let r = 0; r < rows; r++) {
                    rotated[cols - 1 - c][r] = matrix[r][c];
                }
            }
        }

        return rotated;
    }

    hardDrop() {
        if (!this.currentPiece) return;

        let dropDistance = 0;
        while (!this.checkCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.shape)) {
            this.currentPiece.y++;
            dropDistance++;
        }

        this.score += dropDistance * 2;
        this.lockPiece();
        this.sounds.play('drop');
    }

    lockPiece() {
        if (!this.currentPiece) return;

        // Place piece on board
        for (let r = 0; r < this.currentPiece.shape.length; r++) {
            for (let c = 0; c < this.currentPiece.shape[r].length; c++) {
                if (this.currentPiece.shape[r][c]) {
                    const boardY = this.currentPiece.y + r;
                    const boardX = this.currentPiece.x + c;

                    if (boardY >= 0 && boardY < this.rows && boardX >= 0 && boardX < this.cols) {
                        this.board[boardY][boardX] = {
                            color: this.currentPiece.color,
                            tool: this.currentPiece.tool
                        };
                    }
                }
            }
        }

        this.sounds.play('lock');
        this.spawnParticles(
            this.gridX + this.currentPiece.x * this.cellSize + this.cellSize,
            this.gridY + this.currentPiece.y * this.cellSize + this.cellSize,
            this.currentPiece.color,
            8
        );

        this.currentPiece = null;
        this.isLocking = false;
        this.lockTimer = 0;

        // Check for completed lines
        this.checkLines();

        this.metrics.tasksCompleted++;
    }

    checkCollision(x, y, shape) {
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    const boardX = x + c;
                    const boardY = y + r;

                    // Check boundaries
                    if (boardX < 0 || boardX >= this.cols || boardY >= this.rows) {
                        return true;
                    }

                    // Check board collision (ignore if above board)
                    if (boardY >= 0 && this.board[boardY][boardX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    updateGhost() {
        if (!this.currentPiece) return;

        this.ghostY = this.currentPiece.y;
        while (!this.checkCollision(this.currentPiece.x, this.ghostY + 1, this.currentPiece.shape)) {
            this.ghostY++;
        }
    }

    checkLines() {
        const completedLines = [];

        for (let r = 0; r < this.rows; r++) {
            if (this.board[r].every(cell => cell !== null)) {
                completedLines.push(r);
            }
        }

        if (completedLines.length > 0) {
            // Start line clear effect
            this.lineClearEffect = {
                lines: completedLines,
                timer: 300
            };
            this.flashLines = [...completedLines];

            // Calculate score
            const lineScores = [0, 100, 300, 500, 800];
            this.score += (lineScores[completedLines.length] || 800) * this.level;
            this.linesCleared += completedLines.length;

            // Level up every 10 lines
            const newLevel = Math.floor(this.linesCleared / 10) + 1;
            if (newLevel > this.level) {
                this.level = newLevel;
                this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 80);
                this.sounds.play('levelUp');
                this.triggerScreenFlash('#00ffff', 0.3, 300);
            }

            // Sound based on lines cleared
            if (completedLines.length === 4) {
                this.sounds.play('tetris');
                this.addFloatingText(
                    this.gridX + this.cols * this.cellSize / 2,
                    this.gridY + completedLines[0] * this.cellSize,
                    'TETRIS!',
                    '#00ffff',
                    { size: 24 }
                );
                // Massive VFX for tetris!
                this.vfx.flash('#00ffff', 0.4, 300);
                this.vfx.shake(12);
                this.vfx.spawnFireworks(this.gridX + this.cols * this.cellSize / 2, this.gridY + completedLines[1] * this.cellSize, 8);
            } else {
                this.sounds.play('clear');
                // Normal line clear VFX
                for (const line of completedLines) {
                    this.vfx.spawn('explosion',
                        this.gridX + this.cols * this.cellSize / 2,
                        this.gridY + line * this.cellSize + this.cellSize / 2,
                        { count: 15 }
                    );
                }
                this.vfx.shake(3 * completedLines.length);
            }
        }
    }

    removeLines(lines) {
        // Remove completed lines
        for (const line of lines.sort((a, b) => b - a)) {
            this.board.splice(line, 1);
            this.board.unshift(Array(this.cols).fill(null));
        }
        this.flashLines = [];
    }

    holdPieceAction() {
        if (!this.canHold || !this.currentPiece) return;

        const currentType = this.currentPiece.type;

        if (this.holdPiece) {
            // Swap with hold piece
            const template = this.tetrominoes[this.holdPiece.type];
            const temp = {
                type: this.holdPiece.type,
                shape: template.shape.map(row => [...row]),
                color: this.holdPiece.color,
                tool: this.holdPiece.tool,
                x: Math.floor((this.cols - template.shape[0].length) / 2),
                y: 0
            };

            this.holdPiece = {
                type: currentType,
                color: this.currentPiece.color,
                tool: this.currentPiece.tool
            };

            this.currentPiece = temp;
        } else {
            // Put current piece in hold
            this.holdPiece = {
                type: currentType,
                color: this.currentPiece.color,
                tool: this.currentPiece.tool
            };
            this.spawnPiece();
        }

        this.canHold = false;
        this.updateGhost();
        this.sounds.play('hold');
    }

    gameOver() {
        this.isRunning = false;
        this.sounds.play('gameOver');
        this.vfx.flash('#ff0000', 0.6, 500);
        this.vfx.shake(15);

        // Dramatic game over explosion
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                this.vfx.spawn('explosion',
                    this.gridX + Math.random() * this.cols * this.cellSize,
                    this.gridY + Math.random() * this.rows * this.cellSize,
                    { count: 20 }
                );
            }, i * 100);
        }

        this.addFloatingText(
            this.gridX + this.cols * this.cellSize / 2,
            this.gridY + this.rows * this.cellSize / 2,
            'GAME OVER',
            '#ff0000',
            { size: 28 }
        );

        // Auto restart after delay
        setTimeout(() => {
            this.start();
        }, 2000);
    }

    render() {
        const ctx = this.ctx;

        // Clear canvas
        ctx.save();
        this.applyScreenShake();

        // Background
        this.drawBackground();

        // Draw grid
        this.drawGrid();

        // Draw placed pieces
        this.drawBoard();

        // Draw ghost piece
        this.drawGhost();

        // Draw current piece
        this.drawCurrentPiece();

        // Draw line clear effect
        this.drawLineClearEffect();

        // Draw sidebar (next, hold, stats)
        this.drawSidebar();

        // Draw particles and effects
        this.renderParticles();
        this.renderFloatingTexts();

        // Render VFX
        this.vfx.render();

        ctx.restore();
    }

    drawBackground() {
        const ctx = this.ctx;
        const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#0a0a2a');
        gradient.addColorStop(0.5, '#1a1a4a');
        gradient.addColorStop(1, '#0a0a2a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        // Grid pattern background
        ctx.strokeStyle = '#ffffff08';
        ctx.lineWidth = 1;
        for (let x = 0; x < this.width; x += 30) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, this.height);
            ctx.stroke();
        }
        for (let y = 0; y < this.height; y += 30) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
            ctx.stroke();
        }
    }

    drawGrid() {
        const ctx = this.ctx;

        // Grid background
        ctx.fillStyle = '#000';
        ctx.fillRect(this.gridX, this.gridY, this.cols * this.cellSize, this.rows * this.cellSize);

        // Grid border
        ctx.strokeStyle = '#6644aa';
        ctx.lineWidth = 4;
        ctx.strokeRect(this.gridX - 2, this.gridY - 2, this.cols * this.cellSize + 4, this.rows * this.cellSize + 4);

        // Grid lines
        ctx.strokeStyle = '#222244';
        ctx.lineWidth = 1;
        for (let c = 1; c < this.cols; c++) {
            ctx.beginPath();
            ctx.moveTo(this.gridX + c * this.cellSize, this.gridY);
            ctx.lineTo(this.gridX + c * this.cellSize, this.gridY + this.rows * this.cellSize);
            ctx.stroke();
        }
        for (let r = 1; r < this.rows; r++) {
            ctx.beginPath();
            ctx.moveTo(this.gridX, this.gridY + r * this.cellSize);
            ctx.lineTo(this.gridX + this.cols * this.cellSize, this.gridY + r * this.cellSize);
            ctx.stroke();
        }
    }

    drawBoard() {
        const ctx = this.ctx;

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.board[r][c];
                if (cell) {
                    this.drawCell(
                        this.gridX + c * this.cellSize,
                        this.gridY + r * this.cellSize,
                        cell.color,
                        this.flashLines.includes(r)
                    );
                }
            }
        }
    }

    drawGhost() {
        if (!this.currentPiece) return;

        const ctx = this.ctx;
        ctx.globalAlpha = 0.3;

        for (let r = 0; r < this.currentPiece.shape.length; r++) {
            for (let c = 0; c < this.currentPiece.shape[r].length; c++) {
                if (this.currentPiece.shape[r][c]) {
                    const x = this.gridX + (this.currentPiece.x + c) * this.cellSize;
                    const y = this.gridY + (this.ghostY + r) * this.cellSize;

                    ctx.strokeStyle = this.currentPiece.color;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x + 2, y + 2, this.cellSize - 4, this.cellSize - 4);
                }
            }
        }

        ctx.globalAlpha = 1;
    }

    drawCurrentPiece() {
        if (!this.currentPiece) return;

        const ctx = this.ctx;

        for (let r = 0; r < this.currentPiece.shape.length; r++) {
            for (let c = 0; c < this.currentPiece.shape[r].length; c++) {
                if (this.currentPiece.shape[r][c]) {
                    const x = this.gridX + (this.currentPiece.x + c) * this.cellSize;
                    const y = this.gridY + (this.currentPiece.y + r) * this.cellSize;
                    this.drawCell(x, y, this.currentPiece.color, this.isLocking);
                }
            }
        }

        // Tool icon above piece
        if (this.currentPiece.tool) {
            ctx.fillStyle = '#fff';
            ctx.font = '14px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(
                this.getToolIcon(this.currentPiece.tool),
                this.gridX + (this.currentPiece.x + this.currentPiece.shape[0].length / 2) * this.cellSize,
                this.gridY + this.currentPiece.y * this.cellSize - 5
            );
        }
    }

    drawCell(x, y, color, flash = false) {
        const ctx = this.ctx;
        const size = this.cellSize;
        const inset = 2;

        // Main fill
        ctx.fillStyle = flash ? '#fff' : color;
        ctx.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);

        // Highlight (top-left)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(x + inset, y + inset, size - inset * 2, 3);
        ctx.fillRect(x + inset, y + inset, 3, size - inset * 2);

        // Shadow (bottom-right)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(x + inset, y + size - inset - 3, size - inset * 2, 3);
        ctx.fillRect(x + size - inset - 3, y + inset, 3, size - inset * 2);
    }

    drawLineClearEffect() {
        if (!this.lineClearEffect) return;

        const ctx = this.ctx;
        const progress = 1 - this.lineClearEffect.timer / 300;

        ctx.fillStyle = `rgba(255, 255, 255, ${0.8 - progress * 0.8})`;

        for (const line of this.lineClearEffect.lines) {
            ctx.fillRect(
                this.gridX,
                this.gridY + line * this.cellSize,
                this.cols * this.cellSize,
                this.cellSize
            );
        }
    }

    drawSidebar() {
        const ctx = this.ctx;
        const sideX = this.gridX + this.cols * this.cellSize + 30;

        // Next piece
        ctx.fillStyle = '#6644aa';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText('NEXT', sideX, this.gridY + 20);

        ctx.fillStyle = '#111';
        ctx.fillRect(sideX, this.gridY + 30, 100, 70);
        ctx.strokeStyle = '#6644aa';
        ctx.lineWidth = 2;
        ctx.strokeRect(sideX, this.gridY + 30, 100, 70);

        if (this.nextPiece) {
            this.drawPreviewPiece(this.nextPiece, sideX + 50, this.gridY + 65);
        }

        // Hold piece
        ctx.fillStyle = this.canHold ? '#6644aa' : '#444';
        ctx.fillText('HOLD', sideX, this.gridY + 130);

        ctx.fillStyle = '#111';
        ctx.fillRect(sideX, this.gridY + 140, 100, 70);
        ctx.strokeStyle = this.canHold ? '#6644aa' : '#444';
        ctx.strokeRect(sideX, this.gridY + 140, 100, 70);

        if (this.holdPiece) {
            this.drawPreviewPiece(this.holdPiece, sideX + 50, this.gridY + 175, !this.canHold);
        }

        // Stats
        ctx.fillStyle = '#fff';
        ctx.font = '10px "Press Start 2P", monospace';

        const stats = [
            { label: 'SCORE', value: this.formatNumber(this.score), color: '#00ff88' },
            { label: 'LEVEL', value: this.level, color: '#00ffff' },
            { label: 'LINES', value: this.linesCleared, color: '#ff66ff' }
        ];

        stats.forEach((stat, i) => {
            const y = this.gridY + 250 + i * 50;
            ctx.fillStyle = '#888';
            ctx.fillText(stat.label, sideX, y);
            ctx.fillStyle = stat.color;
            ctx.font = '14px "Press Start 2P", monospace';
            ctx.fillText(stat.value.toString(), sideX, y + 20);
            ctx.font = '10px "Press Start 2P", monospace';
        });

        // Piece queue preview
        ctx.fillStyle = '#444';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.fillText('QUEUE', sideX, this.gridY + 420);

        for (let i = 0; i < Math.min(3, this.pieceQueue.length); i++) {
            const piece = this.pieceQueue[i];
            ctx.fillStyle = piece.color;
            ctx.fillText(
                `${this.getToolIcon(piece.tool)} ${piece.type}`,
                sideX,
                this.gridY + 440 + i * 20
            );
        }
    }

    drawPreviewPiece(piece, centerX, centerY, faded = false) {
        const ctx = this.ctx;
        const template = this.tetrominoes[piece.type];
        const previewSize = 15;

        const width = template.shape[0].length * previewSize;
        const height = template.shape.length * previewSize;
        const startX = centerX - width / 2;
        const startY = centerY - height / 2;

        ctx.globalAlpha = faded ? 0.5 : 1;

        for (let r = 0; r < template.shape.length; r++) {
            for (let c = 0; c < template.shape[r].length; c++) {
                if (template.shape[r][c]) {
                    ctx.fillStyle = piece.color;
                    ctx.fillRect(
                        startX + c * previewSize + 1,
                        startY + r * previewSize + 1,
                        previewSize - 2,
                        previewSize - 2
                    );
                }
            }
        }

        ctx.globalAlpha = 1;

        // Tool icon
        if (piece.tool) {
            ctx.fillStyle = '#fff';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(this.getToolIcon(piece.tool), centerX, centerY + height / 2 + 15);
        }
    }
}

// Sound manager for Tetris - Enhanced with more sounds
class TetrisSoundManager {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
        this.enabled = true;
        this.volume = 0.3;
        this.mode = 'full'; // 'full', 'minimal', 'mute'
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
    }

    shouldPlay(soundType) {
        if (this.mode === 'mute') return false;
        if (this.mode === 'minimal') {
            const importantSounds = ['tetris', 'levelUp', 'gameOver', 'error', 'combo'];
            return importantSounds.includes(soundType);
        }
        return true;
    }

    play(sound) {
        if (!this.enabled || !this.initialized) return;
        if (!this.shouldPlay(sound)) return;

        switch (sound) {
            case 'move':
                this.playTone(200, 0.05, 'square', 0.1);
                break;
            case 'rotate':
                this.playTone(400, 0.08, 'sine', 0.2);
                break;
            case 'drop':
                this.playTone(150, 0.15, 'triangle', 0.3);
                break;
            case 'lock':
                this.playTone(300, 0.1, 'square', 0.2);
                break;
            case 'clear':
                this.playTone(523, 0.15, 'sine', 0.3);
                setTimeout(() => this.playTone(659, 0.15, 'sine', 0.25), 100);
                break;
            case 'tetris':
                [523, 659, 784, 1047].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.2, 'sine', 0.3), i * 80);
                });
                break;
            case 'hold':
                this.playTone(350, 0.1, 'sine', 0.2);
                break;
            case 'levelUp':
                [440, 554, 659, 880].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.15, 'sine', 0.25), i * 100);
                });
                break;
            case 'gameOver':
                [400, 350, 300, 250, 200].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.25, 'sawtooth', 0.3), i * 150);
                });
                break;

            // New enhanced sounds
            case 'error':
                // Warning beep for errors
                this.playTone(200, 0.1, 'square', 0.3);
                setTimeout(() => this.playTone(150, 0.15, 'square', 0.25), 120);
                break;

            case 'combo':
                // Ascending combo sound
                [660, 880, 1100].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.1, 'sine', 0.25), i * 60);
                });
                break;

            case 'backToBack':
                // Special back-to-back tetris fanfare
                [523, 659, 784, 1047, 1319].forEach((freq, i) => {
                    setTimeout(() => this.playTone(freq, 0.15, 'sine', 0.3), i * 70);
                });
                break;

            case 'spawn':
                // Subtle piece spawn sound
                this.playTone(440, 0.05, 'sine', 0.1);
                break;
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

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}
