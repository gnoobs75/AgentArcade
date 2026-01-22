// Agent Tapper - Bartender Class (the player / main orchestrating agent)

export class Bartender {
    constructor(lane) {
        this.lane = lane;
        this.x = 50; // Fixed x position at the bar

        // Animation state
        this.state = 'idle'; // 'idle', 'serving', 'catching', 'moving'
        this.frame = 0;
        this.frameTime = 0;
        this.frameDelay = 150;

        // Action timing
        this.serveAnimation = 0;
        this.serveDuration = 300;
        this.catchAnimation = 0;
        this.catchDuration = 200;

        // Movement animation
        this.targetY = 0;
        this.currentY = 0;
        this.moveSpeed = 0.5; // pixels per ms
    }

    setLane(lane) {
        this.lane = lane;
        this.targetY = lane.y + lane.height * 0.3;
    }

    update(dt) {
        this.frameTime += dt;

        // Update frame animation
        if (this.frameTime >= this.frameDelay) {
            this.frame = (this.frame + 1) % 2;
            this.frameTime = 0;
        }

        // Smooth vertical movement between lanes
        if (Math.abs(this.currentY - this.targetY) > 1) {
            const direction = this.targetY > this.currentY ? 1 : -1;
            this.currentY += direction * this.moveSpeed * dt;
            this.state = 'moving';
        } else {
            this.currentY = this.targetY;
            if (this.state === 'moving') {
                this.state = 'idle';
            }
        }

        // Update serve animation
        if (this.serveAnimation > 0) {
            this.serveAnimation -= dt;
            this.state = 'serving';
            if (this.serveAnimation <= 0) {
                this.state = 'idle';
            }
        }

        // Update catch animation
        if (this.catchAnimation > 0) {
            this.catchAnimation -= dt;
            this.state = 'catching';
            if (this.catchAnimation <= 0) {
                this.state = 'idle';
            }
        }
    }

    render(ctx, sprites) {
        const y = this.currentY || this.lane.y + this.lane.height * 0.3;

        // Draw bartender based on state
        switch (this.state) {
            case 'serving':
                sprites.drawBartenderServing(this.x, y, this.frame);
                break;
            case 'catching':
                sprites.drawBartenderCatching(this.x, y, this.frame);
                break;
            case 'moving':
                sprites.drawBartenderMoving(this.x, y, this.frame);
                break;
            default:
                sprites.drawBartenderIdle(this.x, y, this.frame);
        }

        // Draw "Claude" label
        ctx.fillStyle = '#ffd700';
        ctx.font = '6px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CLAUDE', this.x + 15, y - 30);
    }

    serve() {
        this.serveAnimation = this.serveDuration;
        this.state = 'serving';
    }

    catch() {
        this.catchAnimation = this.catchDuration;
        this.state = 'catching';
    }
}
