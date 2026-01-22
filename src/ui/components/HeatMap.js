// HeatMap - Codebase activity heat map visualization

export class HeatMap {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            cellSize: 12,
            gap: 2,
            maxDepth: 4,
            colorScheme: 'heat', // 'heat', 'cool', 'rainbow'
            ...options
        };

        // File activity data: path -> { count, lastAccess, tools }
        this.fileActivity = new Map();
        this.directoryTree = {};
        this.selectedPath = null;
        this.hoveredPath = null;

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.canvas = this.container.querySelector('.heatmap-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.setupEventListeners();
        this.resize();
    }

    createHTML() {
        return `
            <div class="heatmap-wrapper">
                <div class="heatmap-header">
                    <span class="heatmap-title">CODEBASE HEATMAP</span>
                    <div class="heatmap-controls">
                        <select class="heatmap-view-select">
                            <option value="tree">Tree View</option>
                            <option value="grid">Grid View</option>
                            <option value="treemap">Treemap</option>
                        </select>
                        <select class="heatmap-color-select">
                            <option value="heat">Heat</option>
                            <option value="cool">Cool</option>
                            <option value="rainbow">Rainbow</option>
                        </select>
                    </div>
                </div>
                <div class="heatmap-breadcrumb"></div>
                <div class="heatmap-container">
                    <canvas class="heatmap-canvas"></canvas>
                </div>
                <div class="heatmap-legend"></div>
                <div class="heatmap-tooltip hidden"></div>
            </div>
        `;
    }

    setupEventListeners() {
        // View/color select
        this.container.querySelector('.heatmap-view-select').addEventListener('change', (e) => {
            this.options.viewMode = e.target.value;
            this.render();
        });

        this.container.querySelector('.heatmap-color-select').addEventListener('change', (e) => {
            this.options.colorScheme = e.target.value;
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
            this.hoveredPath = null;
            this.hideTooltip();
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
        const rect = this.container.querySelector('.heatmap-container').getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = Math.max(200, rect.height);
        this.render();
    }

    // Add file activity
    addActivity(filePath, tool = 'unknown') {
        if (!filePath) return;

        // Normalize path
        const normalizedPath = filePath.replace(/\\/g, '/');

        if (!this.fileActivity.has(normalizedPath)) {
            this.fileActivity.set(normalizedPath, {
                count: 0,
                tools: {},
                lastAccess: Date.now(),
                firstAccess: Date.now()
            });
        }

        const activity = this.fileActivity.get(normalizedPath);
        activity.count++;
        activity.lastAccess = Date.now();
        activity.tools[tool] = (activity.tools[tool] || 0) + 1;

        // Rebuild directory tree
        this.buildDirectoryTree();
        this.render();
    }

    // Add multiple activities
    addActivities(activities) {
        activities.forEach(a => this.addActivity(a.path, a.tool));
    }

    buildDirectoryTree() {
        this.directoryTree = { name: 'root', children: {}, count: 0, files: [] };

        for (const [path, activity] of this.fileActivity) {
            const parts = path.split('/').filter(Boolean);
            let current = this.directoryTree;

            // Process directory parts
            for (let i = 0; i < parts.length - 1; i++) {
                const part = parts[i];
                if (!current.children[part]) {
                    current.children[part] = { name: part, children: {}, count: 0, files: [] };
                }
                current = current.children[part];
                current.count += activity.count;
            }

            // Add file
            const fileName = parts[parts.length - 1];
            current.files.push({ name: fileName, path, ...activity });
            current.count += activity.count;
        }
    }

    clear() {
        this.fileActivity.clear();
        this.directoryTree = {};
        this.render();
    }

    render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(0, 0, width, height);

        if (this.fileActivity.size === 0) {
            ctx.fillStyle = '#666';
            ctx.font = '12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('No file activity yet', width / 2, height / 2);
            return;
        }

        const viewMode = this.options.viewMode || 'tree';
        this.renderPositions = [];

        switch (viewMode) {
            case 'grid':
                this.renderGrid(ctx, width, height);
                break;
            case 'treemap':
                this.renderTreemap(ctx, width, height);
                break;
            default:
                this.renderTree(ctx, width, height);
        }

        this.renderLegend();
        this.renderBreadcrumb();
    }

    renderTree(ctx, width, height) {
        const startY = 10;
        const startX = 10;
        const indent = 20;
        const lineHeight = 18;

        let y = startY;
        const maxCount = Math.max(...Array.from(this.fileActivity.values()).map(a => a.count));

        const renderNode = (node, x, depth) => {
            if (depth > this.options.maxDepth) return;

            // Draw directories
            for (const [name, child] of Object.entries(node.children)) {
                if (y > height - 20) return;

                const intensity = child.count / maxCount;
                const color = this.getColor(intensity);

                // Directory icon and name
                ctx.fillStyle = color;
                ctx.font = '10px monospace';
                ctx.fillText(`📁 ${name}`, x, y);

                // Activity count
                ctx.fillStyle = '#666';
                ctx.font = '8px monospace';
                ctx.fillText(`(${child.count})`, x + ctx.measureText(`📁 ${name}`).width + 5, y);

                // Store position for hit testing
                this.renderPositions.push({
                    x, y: y - 12, width: 200, height: lineHeight,
                    type: 'directory',
                    path: name,
                    data: child
                });

                y += lineHeight;
                renderNode(child, x + indent, depth + 1);
            }

            // Draw files
            for (const file of node.files) {
                if (y > height - 20) return;

                const intensity = file.count / maxCount;
                const color = this.getColor(intensity);

                // File icon and name
                ctx.fillStyle = color;
                ctx.font = '10px monospace';
                const icon = this.getFileIcon(file.name);
                ctx.fillText(`${icon} ${file.name}`, x, y);

                // Activity count
                ctx.fillStyle = '#888';
                ctx.font = '8px monospace';
                ctx.fillText(`(${file.count})`, x + ctx.measureText(`${icon} ${file.name}`).width + 5, y);

                // Store position
                this.renderPositions.push({
                    x, y: y - 12, width: 200, height: lineHeight,
                    type: 'file',
                    path: file.path,
                    data: file
                });

                y += lineHeight;
            }
        };

        renderNode(this.directoryTree, startX, 0);
    }

    renderGrid(ctx, width, height) {
        const cellSize = this.options.cellSize;
        const gap = this.options.gap;
        const cols = Math.floor(width / (cellSize + gap));
        const maxCount = Math.max(...Array.from(this.fileActivity.values()).map(a => a.count));

        let i = 0;
        for (const [path, activity] of this.fileActivity) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = col * (cellSize + gap) + gap;
            const y = row * (cellSize + gap) + gap;

            if (y > height - cellSize) break;

            const intensity = activity.count / maxCount;
            const color = this.getColor(intensity);

            ctx.fillStyle = color;
            ctx.fillRect(x, y, cellSize, cellSize);

            // Store position
            this.renderPositions.push({
                x, y, width: cellSize, height: cellSize,
                type: 'file',
                path: path,
                data: activity
            });

            i++;
        }
    }

    renderTreemap(ctx, width, height) {
        // Simple treemap implementation
        const files = Array.from(this.fileActivity.entries())
            .map(([path, activity]) => ({ path, ...activity }))
            .sort((a, b) => b.count - a.count);

        const totalCount = files.reduce((sum, f) => sum + f.count, 0);
        const maxCount = Math.max(...files.map(f => f.count));

        let x = 0;
        let y = 0;
        let rowHeight = 0;

        for (const file of files) {
            const ratio = file.count / totalCount;
            const area = width * height * ratio;
            const fileWidth = Math.sqrt(area);
            const fileHeight = Math.sqrt(area);

            // Wrap to next row if needed
            if (x + fileWidth > width) {
                x = 0;
                y += rowHeight + 2;
                rowHeight = 0;
            }

            if (y + fileHeight > height) break;

            rowHeight = Math.max(rowHeight, fileHeight);

            const intensity = file.count / maxCount;
            const color = this.getColor(intensity);

            ctx.fillStyle = color;
            ctx.fillRect(x, y, fileWidth - 1, fileHeight - 1);

            // Draw filename if cell is big enough
            if (fileWidth > 50 && fileHeight > 15) {
                ctx.fillStyle = '#000';
                ctx.font = '8px monospace';
                const name = file.path.split('/').pop();
                ctx.fillText(name.substring(0, 10), x + 3, y + 10);
            }

            // Store position
            this.renderPositions.push({
                x, y, width: fileWidth, height: fileHeight,
                type: 'file',
                path: file.path,
                data: file
            });

            x += fileWidth;
        }
    }

    getColor(intensity) {
        const scheme = this.options.colorScheme;

        if (scheme === 'heat') {
            // Red -> Yellow -> White
            if (intensity < 0.5) {
                const r = Math.floor(255 * intensity * 2);
                return `rgb(${r}, 0, 0)`;
            } else {
                const g = Math.floor(255 * (intensity - 0.5) * 2);
                return `rgb(255, ${g}, 0)`;
            }
        } else if (scheme === 'cool') {
            // Blue -> Cyan -> White
            if (intensity < 0.5) {
                const g = Math.floor(255 * intensity * 2);
                return `rgb(0, ${g}, 255)`;
            } else {
                const r = Math.floor(255 * (intensity - 0.5) * 2);
                return `rgb(${r}, 255, 255)`;
            }
        } else {
            // Rainbow
            const hue = (1 - intensity) * 240;
            return `hsl(${hue}, 100%, 50%)`;
        }
    }

    getFileIcon(filename) {
        const ext = filename.split('.').pop().toLowerCase();
        const icons = {
            'js': '📜', 'ts': '📘', 'jsx': '⚛️', 'tsx': '⚛️',
            'py': '🐍', 'rb': '💎', 'go': '🔵', 'rs': '🦀',
            'java': '☕', 'cpp': '⚙️', 'c': '⚙️', 'h': '📎',
            'html': '🌐', 'css': '🎨', 'scss': '🎨', 'less': '🎨',
            'json': '📋', 'yaml': '📋', 'yml': '📋', 'toml': '📋',
            'md': '📝', 'txt': '📄', 'pdf': '📕',
            'sql': '🗃️', 'sh': '🐚', 'bash': '🐚',
            'png': '🖼️', 'jpg': '🖼️', 'svg': '🎯'
        };
        return icons[ext] || '📄';
    }

    handleHover(x, y, mouseX, mouseY) {
        for (const pos of this.renderPositions) {
            if (x >= pos.x && x <= pos.x + pos.width &&
                y >= pos.y && y <= pos.y + pos.height) {
                this.hoveredPath = pos.path;
                this.showTooltip(pos, mouseX, mouseY);
                return;
            }
        }
        this.hoveredPath = null;
        this.hideTooltip();
    }

    handleClick(x, y) {
        for (const pos of this.renderPositions) {
            if (x >= pos.x && x <= pos.x + pos.width &&
                y >= pos.y && y <= pos.y + pos.height) {
                this.selectedPath = pos.path;
                this.render();
                return;
            }
        }
    }

    showTooltip(pos, mouseX, mouseY) {
        const tooltip = this.container.querySelector('.heatmap-tooltip');
        const data = pos.data;

        const toolsBreakdown = Object.entries(data.tools || {})
            .sort((a, b) => b[1] - a[1])
            .map(([tool, count]) => `${tool}: ${count}`)
            .join('<br>') || 'None';

        tooltip.innerHTML = `
            <div class="tooltip-path">${pos.path}</div>
            <div class="tooltip-stat">Accesses: <strong>${data.count}</strong></div>
            <div class="tooltip-stat">Tools:<br>${toolsBreakdown}</div>
            <div class="tooltip-stat">Last: ${new Date(data.lastAccess).toLocaleTimeString()}</div>
        `;

        tooltip.style.left = `${mouseX + 10}px`;
        tooltip.style.top = `${mouseY - 10}px`;
        tooltip.classList.remove('hidden');
    }

    hideTooltip() {
        this.container.querySelector('.heatmap-tooltip').classList.add('hidden');
    }

    renderLegend() {
        const legend = this.container.querySelector('.heatmap-legend');
        const scheme = this.options.colorScheme;

        legend.innerHTML = `
            <span class="legend-label">Activity: </span>
            <span class="legend-gradient" style="background: linear-gradient(to right, ${this.getColor(0)}, ${this.getColor(0.5)}, ${this.getColor(1)})"></span>
            <span class="legend-label">Low</span>
            <span class="legend-label">High</span>
        `;
    }

    renderBreadcrumb() {
        const breadcrumb = this.container.querySelector('.heatmap-breadcrumb');
        if (!this.selectedPath) {
            breadcrumb.innerHTML = '<span class="breadcrumb-item">/ (root)</span>';
            return;
        }

        const parts = this.selectedPath.split('/').filter(Boolean);
        breadcrumb.innerHTML = parts.map((part, i) =>
            `<span class="breadcrumb-item" data-path="${parts.slice(0, i + 1).join('/')}">${part}</span>`
        ).join(' / ');
    }

    static getStyles() {
        return `
            .heatmap-wrapper {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #ff8800;
                border-radius: 8px;
                padding: 10px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 10px;
                color: #fff;
                position: relative;
            }

            .heatmap-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
            }

            .heatmap-title {
                color: #ff8800;
                font-size: 10px;
                font-weight: bold;
            }

            .heatmap-controls {
                display: flex;
                gap: 8px;
            }

            .heatmap-controls select {
                background: #222;
                border: 1px solid #444;
                color: #fff;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 9px;
                cursor: pointer;
            }

            .heatmap-breadcrumb {
                color: #888;
                font-size: 9px;
                margin-bottom: 8px;
                padding: 4px;
                background: rgba(0, 0, 0, 0.3);
                border-radius: 4px;
            }

            .breadcrumb-item {
                cursor: pointer;
            }

            .breadcrumb-item:hover {
                color: #ff8800;
            }

            .heatmap-container {
                border: 1px solid #333;
                border-radius: 4px;
                overflow: hidden;
                min-height: 200px;
            }

            .heatmap-canvas {
                display: block;
            }

            .heatmap-legend {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-top: 8px;
                padding-top: 8px;
                border-top: 1px solid #333;
            }

            .legend-label {
                color: #666;
                font-size: 8px;
            }

            .legend-gradient {
                width: 100px;
                height: 10px;
                border-radius: 2px;
            }

            .heatmap-tooltip {
                position: fixed;
                background: rgba(0, 0, 0, 0.95);
                border: 1px solid #ff8800;
                border-radius: 6px;
                padding: 10px;
                z-index: 1000;
                pointer-events: none;
                max-width: 300px;
            }

            .heatmap-tooltip.hidden {
                display: none;
            }

            .tooltip-path {
                color: #ff8800;
                font-size: 10px;
                margin-bottom: 6px;
                word-break: break-all;
            }

            .tooltip-stat {
                color: #aaa;
                font-size: 9px;
                margin: 4px 0;
            }

            .tooltip-stat strong {
                color: #fff;
            }
        `;
    }
}
