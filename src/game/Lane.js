// Agent Tapper - Lane Class (represents one bar counter / agent track)
import { Patron } from './Patron.js';
import { Beer } from './Beer.js';

export class Lane {
    constructor(index, y, height, width) {
        this.index = index;
        this.y = y;
        this.height = height;
        this.width = width;

        // Lane boundaries
        this.barStart = 80;  // Where bartender stands
        this.barEnd = width - 100;  // Where patrons spawn

        // Entities on this lane
        this.patrons = [];
        this.beers = [];
        this.mugs = [];  // Returning empty mugs

        // Lane state
        this.isActive = true;

        // Agent lane configuration
        this.agentName = `Agent ${index + 1}`;
        this.agentStatus = 'idle';
    }

    reset() {
        this.patrons = [];
        this.beers = [];
        this.mugs = [];
        this.agentStatus = 'idle';
    }

    update(dt) {
        const result = {
            patronReachedEnd: false,
            patronServed: false,
            mugMissed: false,
            mugCaught: false,
            patron: null,
            mug: null
        };

        // Update patrons (walking toward bartender)
        for (let i = this.patrons.length - 1; i >= 0; i--) {
            const patron = this.patrons[i];
            patron.update(dt);

            // Check if patron reached the bar end (failure)
            if (patron.x <= this.barStart) {
                result.patronReachedEnd = true;
                result.patron = patron;
                this.patrons.splice(i, 1);
                continue;
            }

            // Check for beer collision
            for (let j = this.beers.length - 1; j >= 0; j--) {
                const beer = this.beers[j];
                if (this.checkCollision(patron, beer)) {
                    // Patron served!
                    patron.serve();
                    result.patronServed = true;
                    result.patron = patron;

                    // Create returning mug
                    this.mugs.push(beer.toMug());
                    this.beers.splice(j, 1);

                    // Start patron leaving animation
                    patron.startLeaving();
                    break;
                }
            }

            // Remove patrons that have left
            if (patron.hasLeft) {
                this.patrons.splice(i, 1);
            }
        }

        // Update beers (sliding down the bar)
        for (let i = this.beers.length - 1; i >= 0; i--) {
            const beer = this.beers[i];
            beer.update(dt);

            // Beer fell off the end of the bar
            if (beer.x >= this.barEnd) {
                this.beers.splice(i, 1);
                // Beer wasted - could add penalty here
            }
        }

        // Update mugs (returning to bartender)
        for (let i = this.mugs.length - 1; i >= 0; i--) {
            const mug = this.mugs[i];
            mug.update(dt);

            // Mug missed (fell off bartender's end)
            if (mug.x <= this.barStart - 20) {
                result.mugMissed = true;
                result.mug = mug;
                this.mugs.splice(i, 1);
            }
        }

        // Update agent status based on activity
        if (this.patrons.length > 0) {
            this.agentStatus = 'busy';
        } else if (this.beers.length > 0) {
            this.agentStatus = 'processing';
        } else {
            this.agentStatus = 'idle';
        }

        return result;
    }

    render(ctx, sprites) {
        // Draw lane number/agent indicator
        ctx.fillStyle = '#ffd700';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(this.agentName, 15, this.y + this.height * 0.5);

        // Draw patrons
        this.patrons.forEach(patron => patron.render(ctx, sprites, this.y, this.height));

        // Draw beers
        this.beers.forEach(beer => beer.render(ctx, sprites, this.y, this.height));

        // Draw returning mugs
        this.mugs.forEach(mug => mug.render(ctx, sprites, this.y, this.height));

        // Draw task labels above patrons
        this.patrons.forEach(patron => {
            if (patron.taskData) {
                ctx.fillStyle = patron.taskData.priority === 'high' ? '#ff4444' : '#44ff44';
                ctx.font = '6px "Press Start 2P", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(patron.taskData.name, patron.x, this.y + this.height * 0.2);
            }
        });
    }

    spawnPatron(taskData) {
        const patron = new Patron(this.barEnd - 30, taskData);
        this.patrons.push(patron);
        return patron;
    }

    canServeBeer() {
        // Can serve if there are patrons to serve and bartender isn't already serving
        return this.patrons.length > 0;
    }

    serveBeer() {
        const beer = new Beer(this.barStart + 40);
        this.beers.push(beer);
        return beer;
    }

    catchMug() {
        // Find the closest mug to the bartender
        const catchZone = this.barStart + 50;
        for (let i = 0; i < this.mugs.length; i++) {
            const mug = this.mugs[i];
            if (mug.x <= catchZone && mug.x >= this.barStart) {
                this.mugs.splice(i, 1);
                return mug;
            }
        }
        return null;
    }

    checkCollision(patron, beer) {
        const patronBox = {
            x: patron.x - 15,
            width: 30,
        };
        const beerBox = {
            x: beer.x - 10,
            width: 20,
        };

        return patronBox.x < beerBox.x + beerBox.width &&
               patronBox.x + patronBox.width > beerBox.x;
    }

    getPatronCount() {
        return this.patrons.length;
    }

    getAgentInfo() {
        return {
            name: this.agentName,
            status: this.agentStatus,
            queueLength: this.patrons.length
        };
    }
}
