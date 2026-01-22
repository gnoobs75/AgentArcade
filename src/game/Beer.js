// Agent Tapper - Beer Class (represents a response being sent)

export class Beer {
    constructor(x) {
        this.x = x;
        this.speed = 0.25; // Pixels per ms - faster than patrons
        this.isSliding = true;

        // Animation
        this.wobble = 0;
        this.wobbleSpeed = 0.01;

        // Visual
        this.foamHeight = 8;
    }

    update(dt) {
        if (this.isSliding) {
            this.x += this.speed * dt;
            this.wobble = Math.sin(Date.now() * this.wobbleSpeed) * 2;
        }
    }

    render(ctx, sprites, laneY, laneHeight) {
        const y = laneY + laneHeight * 0.45 + this.wobble;
        sprites.drawBeerMug(this.x, y);
    }

    toMug() {
        // Convert to an empty mug that returns to the bartender
        return new Mug(this.x);
    }
}

// Empty mug class - returns to bartender after patron drinks
export class Mug {
    constructor(x) {
        this.x = x;
        this.speed = 0.15; // Slower than full beer
        this.isReturning = true;

        // Animation
        this.rotation = 0;
        this.rotationSpeed = 0.005;
    }

    update(dt) {
        if (this.isReturning) {
            this.x -= this.speed * dt;
            this.rotation += this.rotationSpeed * dt;
        }
    }

    render(ctx, sprites, laneY, laneHeight) {
        const y = laneY + laneHeight * 0.45;
        sprites.drawEmptyMug(this.x, y, this.rotation);
    }
}
