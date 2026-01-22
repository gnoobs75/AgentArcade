// Agent Tapper - Sprite Renderer (Pixel Art Drawing)

export class SpriteRenderer {
    constructor(ctx) {
        this.ctx = ctx;
    }

    // ========== BARTENDER SPRITES ==========

    drawBartenderIdle(x, y, frame) {
        const ctx = this.ctx;

        // Body
        ctx.fillStyle = '#ffffff'; // White shirt
        ctx.fillRect(x, y, 30, 35);

        // Apron
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(x + 2, y + 15, 26, 20);

        // Head
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x + 5, y - 20, 20, 20);

        // Hair
        ctx.fillStyle = '#4a3728';
        ctx.fillRect(x + 5, y - 22, 20, 8);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 8, y - 14, 4, 4);
        ctx.fillRect(x + 18, y - 14, 4, 4);

        // Smile
        ctx.fillRect(x + 10, y - 6, 10, 2);

        // Arms (idle animation)
        ctx.fillStyle = '#ffffff';
        if (frame === 0) {
            ctx.fillRect(x - 8, y + 5, 8, 20);
            ctx.fillRect(x + 30, y + 5, 8, 20);
        } else {
            ctx.fillRect(x - 8, y + 3, 8, 20);
            ctx.fillRect(x + 30, y + 7, 8, 20);
        }

        // Hands
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x - 8, y + 20, 8, 8);
        ctx.fillRect(x + 30, y + 20, 8, 8);
    }

    drawBartenderServing(x, y, frame) {
        const ctx = this.ctx;

        // Body
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 30, 35);

        // Apron
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(x + 2, y + 15, 26, 20);

        // Head
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x + 5, y - 20, 20, 20);

        // Hair
        ctx.fillStyle = '#4a3728';
        ctx.fillRect(x + 5, y - 22, 20, 8);

        // Eyes (focused)
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 10, y - 14, 4, 4);
        ctx.fillRect(x + 18, y - 14, 4, 4);

        // Arms extended (serving)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 30, y + 5, 25, 10);

        // Hand pushing beer
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x + 50, y + 3, 10, 14);
    }

    drawBartenderCatching(x, y, frame) {
        const ctx = this.ctx;

        // Body
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 30, 35);

        // Apron
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(x + 2, y + 15, 26, 20);

        // Head (looking left)
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x + 5, y - 20, 20, 20);

        // Hair
        ctx.fillStyle = '#4a3728';
        ctx.fillRect(x + 5, y - 22, 20, 8);

        // Eyes (looking left)
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 6, y - 14, 4, 4);
        ctx.fillRect(x + 14, y - 14, 4, 4);

        // Arms catching
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 20, y + 8, 20, 10);

        // Hands ready to catch
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x - 25, y + 5, 10, 16);
    }

    drawBartenderMoving(x, y, frame) {
        // Same as idle but slightly squished (moving animation)
        this.drawBartenderIdle(x, y + (frame * 2), frame);
    }

    // ========== PATRON SPRITES ==========

    drawPatronWalking(x, y, color, frame, scale = 1, urgency = 0) {
        const ctx = this.ctx;
        const s = scale;

        // Glow effect for urgent patrons
        if (urgency > 0.5) {
            ctx.fillStyle = urgency > 0.8 ? 'rgba(255, 0, 0, 0.3)' : 'rgba(255, 255, 0, 0.2)';
            ctx.beginPath();
            ctx.arc(x, y + 15 * s, 30 * s, 0, Math.PI * 2);
            ctx.fill();
        }

        // Body (colored based on task type)
        ctx.fillStyle = color;
        ctx.fillRect(x - 12 * s, y, 24 * s, 30 * s);

        // Head
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x - 8 * s, y - 18 * s, 16 * s, 16 * s);

        // Hat/hair variations
        ctx.fillStyle = this.darkenColor(color, 30);
        ctx.fillRect(x - 10 * s, y - 22 * s, 20 * s, 6 * s);

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 5 * s, y - 12 * s, 3 * s, 3 * s);
        ctx.fillRect(x + 2 * s, y - 12 * s, 3 * s, 3 * s);

        // Walking legs animation
        ctx.fillStyle = '#333';
        if (frame % 2 === 0) {
            ctx.fillRect(x - 8 * s, y + 30 * s, 6 * s, 12 * s);
            ctx.fillRect(x + 2 * s, y + 30 * s, 6 * s, 8 * s);
        } else {
            ctx.fillRect(x - 8 * s, y + 30 * s, 6 * s, 8 * s);
            ctx.fillRect(x + 2 * s, y + 30 * s, 6 * s, 12 * s);
        }
    }

    drawPatronDrinking(x, y, color, scale = 1) {
        const ctx = this.ctx;
        const s = scale;

        // Body
        ctx.fillStyle = color;
        ctx.fillRect(x - 12 * s, y, 24 * s, 30 * s);

        // Head (tilted back)
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x - 8 * s, y - 16 * s, 16 * s, 14 * s);

        // Eyes closed (drinking)
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 5 * s, y - 10 * s, 4 * s, 2 * s);
        ctx.fillRect(x + 1 * s, y - 10 * s, 4 * s, 2 * s);

        // Beer mug at mouth
        this.drawSmallMugAtAngle(x + 8 * s, y - 8 * s, -0.5);

        // Legs standing
        ctx.fillStyle = '#333';
        ctx.fillRect(x - 8 * s, y + 30 * s, 6 * s, 10 * s);
        ctx.fillRect(x + 2 * s, y + 30 * s, 6 * s, 10 * s);
    }

    drawPatronHappy(x, y, color, frame, scale = 1) {
        const ctx = this.ctx;
        const s = scale;

        // Body
        ctx.fillStyle = color;
        ctx.fillRect(x - 12 * s, y, 24 * s, 30 * s);

        // Head
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(x - 8 * s, y - 18 * s, 16 * s, 16 * s);

        // Happy eyes (closed/squint)
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 5 * s, y - 12 * s, 4 * s, 2 * s);
        ctx.fillRect(x + 1 * s, y - 12 * s, 4 * s, 2 * s);

        // Big smile
        ctx.fillRect(x - 4 * s, y - 6 * s, 8 * s, 2 * s);
        ctx.fillRect(x - 5 * s, y - 8 * s, 2 * s, 2 * s);
        ctx.fillRect(x + 3 * s, y - 8 * s, 2 * s, 2 * s);

        // Legs walking away (faster)
        ctx.fillStyle = '#333';
        if (frame % 2 === 0) {
            ctx.fillRect(x - 8 * s, y + 30 * s, 6 * s, 14 * s);
            ctx.fillRect(x + 2 * s, y + 30 * s, 6 * s, 6 * s);
        } else {
            ctx.fillRect(x - 8 * s, y + 30 * s, 6 * s, 6 * s);
            ctx.fillRect(x + 2 * s, y + 30 * s, 6 * s, 14 * s);
        }
    }

    // ========== BEER SPRITES ==========

    drawBeerMug(x, y) {
        const ctx = this.ctx;

        // Mug body
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(x - 10, y, 20, 25);

        // Beer
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x - 8, y + 8, 16, 15);

        // Foam
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 8, y + 2, 16, 8);

        // Foam bubbles
        ctx.beginPath();
        ctx.arc(x - 4, y, 4, 0, Math.PI * 2);
        ctx.arc(x + 4, y, 5, 0, Math.PI * 2);
        ctx.arc(x, y - 2, 3, 0, Math.PI * 2);
        ctx.fill();

        // Handle
        ctx.fillStyle = '#b8956e';
        ctx.fillRect(x + 10, y + 5, 6, 15);
        ctx.fillRect(x + 14, y + 8, 4, 9);

        // Shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(x - 6, y + 10, 3, 10);
    }

    drawEmptyMug(x, y, rotation = 0) {
        const ctx = this.ctx;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);

        // Mug body
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(-10, 0, 20, 25);

        // Empty inside
        ctx.fillStyle = '#8b6914';
        ctx.fillRect(-8, 3, 16, 20);

        // Handle
        ctx.fillStyle = '#b8956e';
        ctx.fillRect(10, 5, 6, 15);
        ctx.fillRect(14, 8, 4, 9);

        ctx.restore();
    }

    drawSmallMug(x, y) {
        const ctx = this.ctx;

        // Mini mug for HUD
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(x, y, 12, 15);
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x + 2, y + 5, 8, 8);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 2, y + 2, 8, 4);
        ctx.fillStyle = '#b8956e';
        ctx.fillRect(x + 12, y + 3, 4, 9);
    }

    drawSmallMugAtAngle(x, y, angle) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        this.drawSmallMug(-6, -7);
        ctx.restore();
    }

    // ========== BAR EQUIPMENT ==========

    drawBeerTap(x, y) {
        const ctx = this.ctx;

        // Tap base
        ctx.fillStyle = '#c0c0c0';
        ctx.fillRect(x - 8, y + 20, 16, 10);

        // Tap body
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x - 5, y, 10, 25);

        // Tap handle
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(x - 3, y - 15, 6, 18);
        ctx.fillRect(x - 6, y - 18, 12, 6);

        // Tap shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(x - 3, y + 2, 2, 15);
    }

    // ========== UTILITY ==========

    darkenColor(hex, percent) {
        // Convert hex to RGB, darken, convert back
        const num = parseInt(hex.slice(1), 16);
        const r = Math.max(0, (num >> 16) - percent);
        const g = Math.max(0, ((num >> 8) & 0x00FF) - percent);
        const b = Math.max(0, (num & 0x0000FF) - percent);
        return `rgb(${r}, ${g}, ${b})`;
    }

    lightenColor(hex, percent) {
        const num = parseInt(hex.slice(1), 16);
        const r = Math.min(255, (num >> 16) + percent);
        const g = Math.min(255, ((num >> 8) & 0x00FF) + percent);
        const b = Math.min(255, (num & 0x0000FF) + percent);
        return `rgb(${r}, ${g}, ${b})`;
    }
}
