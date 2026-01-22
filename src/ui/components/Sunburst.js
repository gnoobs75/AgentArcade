// Sunburst - Radial tool usage distribution visualization

export class Sunburst {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            innerRadius: 40,
            maxRadius: 150,
            startAngle: 0,
            animationDuration: 500,
            ...options
        };

        // Data structure: { name, value, children: [] }
        this.data = { name: 'root', value: 0, children: [] };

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
            'AskUserQuestion': '#88ff88',
            'NotebookEdit': '#88aaff'
        };

        this.hoveredSegment = null;
        this.selectedPath = [];

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.canvas = this.container.querySelector('.sunburst-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.setupEventListeners();
        this.resize();
    }

    createHTML() {
        return `
            <div class="sunburst-wrapper">
                <div class="sunburst-header">
                    <span class="sunburst-title">TOOL DISTRIBUTION</span>
                    <div class="sunburst-controls">
                        <button class="sunburst-reset-btn">Reset View</button>
                    </div>
                </div>
                <div class="sunburst-container">
                    <canvas class="sunburst-canvas"></canvas>
                    <div class="sunburst-center-label"></div>
                </div>
                <div class="sunburst-legend"></div>
                <div class="sunburst-tooltip hidden"></div>
            </div>
        `;
    }

    setupEventListeners() {
        // Reset button
        this.container.querySelector('.sunburst-reset-btn').addEventListener('click', () => {
            this.selectedPath = [];
            this.render();
        });

        // Canvas interactions
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.handleHover(x, y, e.clientX, e.clientY);
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.hoveredSegment = null;
            this.hideTooltip();
            this.render();
        });

        this.canvas.addEventListener('click', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.handleClick(x, y);
        });

        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        const rect = this.container.querySelector('.sunburst-container').getBoundingClientRect();
        const size = Math.min(rect.width, 300);
        this.canvas.width = size;
        this.canvas.height = size;
        this.centerX = size / 2;
        this.centerY = size / 2;
        this.options.maxRadius = (size / 2) - 20;
        this.render();
    }

    // Update with tool usage data
    update(toolUsage) {
        // toolUsage: { toolName: { count, byProject: { projectName: count } } }
        this.data = {
            name: 'All Tools',
            value: 0,
            children: []
        };

        for (const [tool, data] of Object.entries(toolUsage)) {
            const toolNode = {
                name: tool,
                value: data.count || 0,
                color: this.toolColors[tool] || '#888',
                children: []
            };

            // Add project breakdown if available
            if (data.byProject) {
                for (const [project, count] of Object.entries(data.byProject)) {
                    toolNode.children.push({
                        name: project,
                        value: count,
                        color: this.adjustColor(toolNode.color, -30)
                    });
                }
            }

            this.data.children.push(toolNode);
            this.data.value += toolNode.value;
        }

        // Sort by value
        this.data.children.sort((a, b) => b.value - a.value);

        this.render();
    }

    // Add single event
    addEvent(event) {
        const tool = event.tool || 'Unknown';
        const project = event.project || 'Unknown';

        // Find or create tool node
        let toolNode = this.data.children.find(c => c.name === tool);
        if (!toolNode) {
            toolNode = {
                name: tool,
                value: 0,
                color: this.toolColors[tool] || '#888',
                children: []
            };
            this.data.children.push(toolNode);
        }

        toolNode.value++;
        this.data.value++;

        // Find or create project node
        let projectNode = toolNode.children.find(c => c.name === project);
        if (!projectNode) {
            projectNode = {
                name: project,
                value: 0,
                color: this.adjustColor(toolNode.color, -30)
            };
            toolNode.children.push(projectNode);
        }
        projectNode.value++;

        // Re-sort
        this.data.children.sort((a, b) => b.value - a.value);
        toolNode.children.sort((a, b) => b.value - a.value);

        this.render();
    }

    clear() {
        this.data = { name: 'root', value: 0, children: [] };
        this.selectedPath = [];
        this.render();
    }

    render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(0, 0, width, height);

        this.segments = [];

        if (this.data.value === 0) {
            ctx.fillStyle = '#666';
            ctx.font = '12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('No data yet', this.centerX, this.centerY);
            this.updateCenterLabel('No Data', 0);
            return;
        }

        // Determine root node based on selection
        let rootNode = this.data;
        for (const pathPart of this.selectedPath) {
            const child = rootNode.children?.find(c => c.name === pathPart);
            if (child && child.children?.length > 0) {
                rootNode = child;
            } else {
                break;
            }
        }

        // Calculate angles
        this.calculateAngles(rootNode, 0, Math.PI * 2);

        // Draw rings
        const ringWidth = (this.options.maxRadius - this.options.innerRadius) / 3;

        this.drawRing(ctx, rootNode.children || [], this.options.innerRadius, ringWidth, 1);

        // Draw second level
        for (const child of rootNode.children || []) {
            if (child.children?.length > 0) {
                this.drawRing(ctx, child.children, this.options.innerRadius + ringWidth, ringWidth * 0.8, 2);
            }
        }

        // Draw center circle
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, this.options.innerRadius - 5, 0, Math.PI * 2);
        ctx.fill();

        // Update center label
        this.updateCenterLabel(rootNode.name, rootNode.value);

        // Draw legend
        this.renderLegend();
    }

    calculateAngles(node, startAngle, angleRange) {
        if (!node.children || node.children.length === 0) return;

        let currentAngle = startAngle;
        const total = node.children.reduce((sum, c) => sum + c.value, 0);

        for (const child of node.children) {
            const childAngle = (child.value / total) * angleRange;
            child._startAngle = currentAngle;
            child._endAngle = currentAngle + childAngle;
            this.calculateAngles(child, currentAngle, childAngle);
            currentAngle += childAngle;
        }
    }

    drawRing(ctx, nodes, innerRadius, ringWidth, level) {
        const outerRadius = innerRadius + ringWidth;

        for (const node of nodes) {
            if (node._startAngle === undefined) continue;

            const isHovered = this.hoveredSegment === node;
            const hoverOffset = isHovered ? 5 : 0;

            ctx.save();

            // Draw arc
            ctx.beginPath();
            ctx.arc(this.centerX, this.centerY, outerRadius + hoverOffset, node._startAngle - Math.PI / 2, node._endAngle - Math.PI / 2);
            ctx.arc(this.centerX, this.centerY, innerRadius + hoverOffset, node._endAngle - Math.PI / 2, node._startAngle - Math.PI / 2, true);
            ctx.closePath();

            ctx.fillStyle = isHovered ? this.adjustColor(node.color, 30) : node.color;
            ctx.fill();

            ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Store segment for hit testing
            this.segments.push({
                node,
                innerRadius,
                outerRadius,
                startAngle: node._startAngle,
                endAngle: node._endAngle,
                level
            });

            // Draw label if segment is large enough
            const angleSpan = node._endAngle - node._startAngle;
            if (angleSpan > 0.3 && level === 1) {
                const midAngle = (node._startAngle + node._endAngle) / 2 - Math.PI / 2;
                const labelRadius = innerRadius + ringWidth / 2;
                const x = this.centerX + Math.cos(midAngle) * labelRadius;
                const y = this.centerY + Math.sin(midAngle) * labelRadius;

                ctx.fillStyle = '#000';
                ctx.font = '9px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(node.name.substring(0, 6), x, y);
            }

            ctx.restore();
        }
    }

    handleHover(x, y, mouseX, mouseY) {
        const dx = x - this.centerX;
        const dy = y - this.centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        let angle = Math.atan2(dy, dx) + Math.PI / 2;
        if (angle < 0) angle += Math.PI * 2;

        this.hoveredSegment = null;

        for (const seg of this.segments) {
            if (distance >= seg.innerRadius && distance <= seg.outerRadius) {
                let startAngle = seg.startAngle;
                let endAngle = seg.endAngle;

                if (angle >= startAngle && angle <= endAngle) {
                    this.hoveredSegment = seg.node;
                    this.showTooltip(seg.node, mouseX, mouseY);
                    this.render();
                    return;
                }
            }
        }

        this.hideTooltip();
        this.render();
    }

    handleClick(x, y) {
        if (this.hoveredSegment) {
            const node = this.hoveredSegment;
            if (node.children && node.children.length > 0) {
                this.selectedPath.push(node.name);
            }
            this.render();
        } else {
            // Click on center to go back
            const dx = x - this.centerX;
            const dy = y - this.centerY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < this.options.innerRadius) {
                this.selectedPath.pop();
                this.render();
            }
        }
    }

    showTooltip(node, mouseX, mouseY) {
        const tooltip = this.container.querySelector('.sunburst-tooltip');
        const percentage = ((node.value / this.data.value) * 100).toFixed(1);

        tooltip.innerHTML = `
            <div class="tooltip-name" style="color: ${node.color}">${node.name}</div>
            <div class="tooltip-value">${node.value} operations (${percentage}%)</div>
            ${node.children?.length > 0 ? `<div class="tooltip-hint">Click to drill down</div>` : ''}
        `;

        tooltip.style.left = `${mouseX + 10}px`;
        tooltip.style.top = `${mouseY - 10}px`;
        tooltip.classList.remove('hidden');
    }

    hideTooltip() {
        this.container.querySelector('.sunburst-tooltip').classList.add('hidden');
    }

    updateCenterLabel(name, value) {
        const label = this.container.querySelector('.sunburst-center-label');
        label.innerHTML = `
            <div class="center-name">${name}</div>
            <div class="center-value">${value}</div>
        `;
    }

    renderLegend() {
        const legend = this.container.querySelector('.sunburst-legend');
        const topItems = this.data.children.slice(0, 6);

        legend.innerHTML = topItems.map(item => `
            <span class="legend-item">
                <span class="legend-dot" style="background: ${item.color}"></span>
                ${item.name}: ${item.value}
            </span>
        `).join('');
    }

    adjustColor(color, amount) {
        // Simple color adjustment
        const hex = color.replace('#', '');
        const r = Math.max(0, Math.min(255, parseInt(hex.substring(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(hex.substring(2, 4), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(hex.substring(4, 6), 16) + amount));
        return `rgb(${r}, ${g}, ${b})`;
    }

    static getStyles() {
        return `
            .sunburst-wrapper {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #ff44ff;
                border-radius: 8px;
                padding: 10px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 10px;
                color: #fff;
                position: relative;
            }

            .sunburst-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
            }

            .sunburst-title {
                color: #ff44ff;
                font-size: 10px;
                font-weight: bold;
            }

            .sunburst-reset-btn {
                background: #333;
                border: 1px solid #555;
                color: #fff;
                padding: 4px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 8px;
            }

            .sunburst-reset-btn:hover {
                background: #444;
            }

            .sunburst-container {
                position: relative;
                display: flex;
                justify-content: center;
                min-height: 200px;
            }

            .sunburst-canvas {
                display: block;
            }

            .sunburst-center-label {
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                text-align: center;
                pointer-events: none;
            }

            .center-name {
                color: #fff;
                font-size: 10px;
                font-weight: bold;
            }

            .center-value {
                color: #888;
                font-size: 12px;
            }

            .sunburst-legend {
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
                font-size: 8px;
            }

            .legend-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
            }

            .sunburst-tooltip {
                position: fixed;
                background: rgba(0, 0, 0, 0.95);
                border: 1px solid #ff44ff;
                border-radius: 6px;
                padding: 10px;
                z-index: 1000;
                pointer-events: none;
            }

            .sunburst-tooltip.hidden {
                display: none;
            }

            .tooltip-name {
                font-size: 11px;
                font-weight: bold;
                margin-bottom: 4px;
            }

            .tooltip-value {
                color: #aaa;
                font-size: 9px;
            }

            .tooltip-hint {
                color: #666;
                font-size: 8px;
                margin-top: 6px;
                font-style: italic;
            }
        `;
    }
}
