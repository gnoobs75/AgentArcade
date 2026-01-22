// Agent Tapper - Patron Class (represents a task/request)

export class Patron {
    constructor(x, taskData) {
        this.x = x;
        this.taskData = taskData;

        // Movement
        this.speed = 0.03 + Math.random() * 0.02; // Pixels per ms
        this.isWalking = true;
        this.isServed = false;
        this.isLeaving = false;
        this.hasLeft = false;

        // Animation
        this.frame = 0;
        this.frameTime = 0;
        this.frameDelay = 200;

        // Visual variety
        this.color = this.getColorFromTask(taskData);
        this.size = taskData?.priority === 'high' ? 1.2 : 1;

        // State timing
        this.waitTime = 0;
        this.maxWaitTime = 15000; // 15 seconds before getting angry
        this.drinkingTime = 0;
        this.drinkDuration = 1500;
    }

    getColorFromTask(taskData) {
        if (!taskData) return '#00ff00';

        const colorMap = {
            'Read file': '#00ffff',
            'Search code': '#ffff00',
            'Edit code': '#ff00ff',
            'Run tests': '#00ff00',
            'Build project': '#ffa500',
            'Git commit': '#4488ff',
            'Analyze': '#ff4488',
            'Deploy': '#ff0000'
        };

        return colorMap[taskData.name] || '#00ff00';
    }

    update(dt) {
        this.frameTime += dt;

        if (this.isLeaving) {
            // Walking back after being served
            this.x += this.speed * dt * 3;
            if (this.x > 900) {
                this.hasLeft = true;
            }
        } else if (this.isServed) {
            // Drinking animation
            this.drinkingTime += dt;
            if (this.drinkingTime >= this.drinkDuration) {
                this.isLeaving = true;
            }
        } else if (this.isWalking) {
            // Walking toward bar
            this.x -= this.speed * dt;
            this.waitTime += dt;

            // Update animation frame
            if (this.frameTime >= this.frameDelay) {
                this.frame = (this.frame + 1) % 4;
                this.frameTime = 0;
            }
        }
    }

    render(ctx, sprites, laneY, laneHeight) {
        const y = laneY + laneHeight * 0.35;
        const scale = this.size;

        // Choose appearance based on state
        if (this.isServed && !this.isLeaving) {
            // Drinking animation
            sprites.drawPatronDrinking(this.x, y, this.color, scale);
        } else if (this.isLeaving) {
            // Happy patron walking away
            sprites.drawPatronHappy(this.x, y, this.color, this.frame, scale);
        } else {
            // Walking patron
            const urgency = this.waitTime / this.maxWaitTime;
            sprites.drawPatronWalking(this.x, y, this.color, this.frame, scale, urgency);
        }

        // Draw task icon above patron
        if (this.taskData?.icon && !this.isLeaving) {
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(this.taskData.icon, this.x, y - 25 * scale);
        }

        // Draw urgency indicator
        if (!this.isServed && !this.isLeaving) {
            const urgency = this.waitTime / this.maxWaitTime;
            if (urgency > 0.5) {
                ctx.fillStyle = urgency > 0.8 ? '#ff0000' : '#ffff00';
                ctx.font = '10px sans-serif';
                ctx.fillText(urgency > 0.8 ? '!!!' : '!', this.x, y - 35 * scale);
            }
        }
    }

    serve() {
        this.isServed = true;
        this.isWalking = false;
    }

    startLeaving() {
        this.isLeaving = true;
    }

    getState() {
        if (this.hasLeft) return 'completed';
        if (this.isLeaving) return 'leaving';
        if (this.isServed) return 'drinking';
        return 'waiting';
    }
}
