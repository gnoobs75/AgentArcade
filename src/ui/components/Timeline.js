// Timeline - Horizontal scrolling event timeline visualization

export class Timeline {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            height: 120,
            eventHeight: 40,
            zoomLevel: 1,  // 1 = 1 minute per 100px
            showLabels: true,
            ...options
        };

        this.events = [];
        this.scrollOffset = 0;
        this.selectedEvent = null;

        this.toolColors = {
            'Read': '#4488ff',
            'Write': '#ff8844',
            'Edit': '#44ff88',
            'Grep': '#ff44ff',
            'Glob': '#44ffff',
            'Bash': '#ffff44',
            'Task': '#ff4444',
            'WebFetch': '#8844ff',
            'WebSearch': '#44ff44',
            'TodoWrite': '#ff8888',
            'AskUserQuestion': '#88ff88'
        };

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.canvas = this.container.querySelector('.timeline-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.setupEventListeners();
        this.resize();
    }

    createHTML() {
        return `
            <div class="timeline-wrapper">
                <div class="timeline-header">
                    <span class="timeline-title">EVENT TIMELINE</span>
                    <div class="timeline-controls">
                        <button class="zoom-btn" data-zoom="out">-</button>
                        <span class="zoom-level">1x</span>
                        <button class="zoom-btn" data-zoom="in">+</button>
                    </div>
                </div>
                <div class="timeline-container">
                    <canvas class="timeline-canvas"></canvas>
                </div>
                <div class="timeline-legend"></div>
                <div class="event-tooltip hidden"></div>
            </div>
        `;
    }

    setupEventListeners() {
        // Zoom controls
        this.container.querySelectorAll('.zoom-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const direction = btn.dataset.zoom;
                if (direction === 'in') {
                    this.options.zoomLevel = Math.min(this.options.zoomLevel * 1.5, 10);
                } else {
                    this.options.zoomLevel = Math.max(this.options.zoomLevel / 1.5, 0.1);
                }
                this.container.querySelector('.zoom-level').textContent = `${this.options.zoomLevel.toFixed(1)}x`;
                this.render();
            });
        });

        // Scroll/pan
        let isDragging = false;
        let startX = 0;
        let startOffset = 0;

        this.canvas.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX;
            startOffset = this.scrollOffset;
            this.canvas.style.cursor = 'grabbing';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const diff = e.clientX - startX;
            this.scrollOffset = Math.max(0, startOffset - diff);
            this.render();
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            this.canvas.style.cursor = 'grab';
        });

        // Hover for tooltip
        this.canvas.addEventListener('mousemove', (e) => {
            if (isDragging) return;
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left + this.scrollOffset;
            const y = e.clientY - rect.top;

            const event = this.findEventAt(x, y);
            this.showTooltip(event, e.clientX, e.clientY);
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.hideTooltip();
        });

        // Resize
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        const rect = this.container.querySelector('.timeline-container').getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = this.options.height;
        this.render();
    }

    addEvent(event) {
        this.events.push({
            ...event,
            timestamp: event.timestamp || Date.now()
        });

        // Keep only last 500 events
        if (this.events.length > 500) {
            this.events.shift();
        }

        this.render();
    }

    addEvents(events) {
        events.forEach(e => this.addEvent(e));
    }

    clear() {
        this.events = [];
        this.render();
    }

    render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, width, height);

        if (this.events.length === 0) {
            ctx.fillStyle = '#666';
            ctx.font = '12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('No events yet', width / 2, height / 2);
            return;
        }

        // Calculate time range
        const minTime = Math.min(...this.events.map(e => e.timestamp));
        const maxTime = Math.max(...this.events.map(e => e.timestamp));
        const timeRange = maxTime - minTime || 60000;

        // Pixels per millisecond
        const pxPerMs = (width * this.options.zoomLevel) / timeRange;
        const totalWidth = timeRange * pxPerMs;

        // Draw time axis
        this.drawTimeAxis(ctx, width, height, minTime, maxTime, pxPerMs);

        // Draw events
        const eventY = 40;
        const eventHeight = this.options.eventHeight;

        this.events.forEach((event, i) => {
            const x = (event.timestamp - minTime) * pxPerMs - this.scrollOffset;

            if (x < -20 || x > width + 20) return; // Skip off-screen events

            const tool = event.tool || event.task?.tool || 'unknown';
            const color = this.toolColors[tool] || '#888';

            // Event marker
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, eventY + eventHeight / 2, 6, 0, Math.PI * 2);
            ctx.fill();

            // Event line down to axis
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.3;
            ctx.beginPath();
            ctx.moveTo(x, eventY + eventHeight);
            ctx.lineTo(x, height - 20);
            ctx.stroke();
            ctx.globalAlpha = 1;

            // Store position for hit testing
            event._renderX = x;
            event._renderY = eventY + eventHeight / 2;
        });

        // Draw legend
        this.renderLegend();
    }

    drawTimeAxis(ctx, width, height, minTime, maxTime, pxPerMs) {
        const axisY = height - 15;

        ctx.strokeStyle = '#444';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, axisY);
        ctx.lineTo(width, axisY);
        ctx.stroke();

        // Time markers
        ctx.fillStyle = '#666';
        ctx.font = '8px monospace';
        ctx.textAlign = 'center';

        const timeRange = maxTime - minTime;
        const markerInterval = this.getMarkerInterval(timeRange);

        let markerTime = Math.ceil(minTime / markerInterval) * markerInterval;
        while (markerTime <= maxTime) {
            const x = (markerTime - minTime) * pxPerMs - this.scrollOffset;

            if (x >= 0 && x <= width) {
                ctx.fillRect(x, axisY - 3, 1, 6);

                const label = this.formatTime(markerTime);
                ctx.fillText(label, x, axisY + 12);
            }

            markerTime += markerInterval;
        }
    }

    getMarkerInterval(timeRange) {
        if (timeRange < 60000) return 10000;      // 10 seconds
        if (timeRange < 300000) return 30000;     // 30 seconds
        if (timeRange < 600000) return 60000;     // 1 minute
        if (timeRange < 1800000) return 300000;   // 5 minutes
        if (timeRange < 3600000) return 600000;   // 10 minutes
        return 1800000;  // 30 minutes
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    renderLegend() {
        const legend = this.container.querySelector('.timeline-legend');
        const usedTools = [...new Set(this.events.map(e => e.tool || e.task?.tool).filter(Boolean))];

        legend.innerHTML = usedTools.map(tool => `
            <span class="legend-item">
                <span class="legend-dot" style="background: ${this.toolColors[tool] || '#888'}"></span>
                ${tool}
            </span>
        `).join('');
    }

    findEventAt(x, y) {
        const threshold = 15;
        return this.events.find(event => {
            if (!event._renderX) return false;
            const dx = Math.abs(event._renderX - x + this.scrollOffset);
            const dy = Math.abs(event._renderY - y);
            return dx < threshold && dy < threshold;
        });
    }

    showTooltip(event, mouseX, mouseY) {
        const tooltip = this.container.querySelector('.event-tooltip');

        if (!event) {
            tooltip.classList.add('hidden');
            return;
        }

        const tool = event.tool || event.task?.tool || 'unknown';
        const time = new Date(event.timestamp).toLocaleTimeString();
        const details = event.task?.details || event.description || '';

        tooltip.innerHTML = `
            <div class="tooltip-tool">${tool}</div>
            <div class="tooltip-time">${time}</div>
            ${details ? `<div class="tooltip-details">${details}</div>` : ''}
        `;

        tooltip.style.left = `${mouseX + 10}px`;
        tooltip.style.top = `${mouseY - 40}px`;
        tooltip.classList.remove('hidden');
    }

    hideTooltip() {
        this.container.querySelector('.event-tooltip').classList.add('hidden');
    }

    // Export as image
    exportImage() {
        return this.canvas.toDataURL('image/png');
    }

    static getStyles() {
        return `
            .timeline-wrapper {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #00ffff;
                border-radius: 8px;
                padding: 10px;
                font-family: 'Press Start 2P', monospace;
                font-size: 8px;
                color: #fff;
                position: relative;
            }

            .timeline-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
            }

            .timeline-title {
                color: #00ffff;
                font-size: 10px;
            }

            .timeline-controls {
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .zoom-btn {
                background: #333;
                border: 1px solid #555;
                color: #fff;
                width: 24px;
                height: 24px;
                border-radius: 4px;
                cursor: pointer;
                font-family: inherit;
                font-size: 12px;
            }

            .zoom-btn:hover {
                background: #444;
            }

            .zoom-level {
                color: #888;
                min-width: 30px;
                text-align: center;
            }

            .timeline-container {
                border: 1px solid #333;
                border-radius: 4px;
                overflow: hidden;
            }

            .timeline-canvas {
                display: block;
                cursor: grab;
            }

            .timeline-legend {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px solid #333;
            }

            .legend-item {
                display: flex;
                align-items: center;
                gap: 4px;
                color: #888;
            }

            .legend-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
            }

            .event-tooltip {
                position: fixed;
                background: rgba(0, 0, 0, 0.95);
                border: 1px solid #00ffff;
                border-radius: 4px;
                padding: 8px 12px;
                z-index: 1000;
                pointer-events: none;
            }

            .event-tooltip.hidden {
                display: none;
            }

            .tooltip-tool {
                color: #00ffff;
                font-size: 10px;
                margin-bottom: 4px;
            }

            .tooltip-time {
                color: #888;
                font-size: 8px;
            }

            .tooltip-details {
                color: #aaa;
                font-size: 7px;
                margin-top: 4px;
                max-width: 200px;
                word-break: break-word;
            }
        `;
    }
}
