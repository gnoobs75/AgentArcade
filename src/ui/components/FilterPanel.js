// FilterPanel - Tool type, project, and time range filters

export class FilterPanel {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            onFilterChange: () => {},
            ...options
        };

        // Available options
        this.tools = [
            'Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash',
            'Task', 'WebFetch', 'WebSearch', 'TodoWrite', 'AskUserQuestion'
        ];
        this.projects = new Set();

        // Current filter state
        this.filters = {
            tools: new Set(this.tools), // All tools selected by default
            projects: new Set(),
            timeRange: 'all', // 'all', '1h', '6h', '24h', '7d'
            customRange: { start: null, end: null },
            focusMode: false,
            focusProject: null
        };

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.setupEventListeners();
        this.render();
    }

    createHTML() {
        return `
            <div class="filter-panel">
                <div class="filter-header">
                    <span class="filter-title">FILTERS</span>
                    <button class="filter-reset-btn">Reset</button>
                </div>

                <div class="filter-section">
                    <div class="filter-section-title">Focus Mode</div>
                    <div class="focus-mode-toggle">
                        <label class="toggle-switch">
                            <input type="checkbox" class="focus-toggle">
                            <span class="toggle-slider"></span>
                        </label>
                        <span class="focus-label">Single Project View</span>
                    </div>
                    <select class="focus-project-select hidden">
                        <option value="">Select Project...</option>
                    </select>
                </div>

                <div class="filter-section">
                    <div class="filter-section-title">Time Range</div>
                    <div class="time-range-buttons">
                        <button class="time-btn active" data-range="all">All</button>
                        <button class="time-btn" data-range="1h">1h</button>
                        <button class="time-btn" data-range="6h">6h</button>
                        <button class="time-btn" data-range="24h">24h</button>
                        <button class="time-btn" data-range="7d">7d</button>
                    </div>
                    <div class="custom-range hidden">
                        <input type="datetime-local" class="range-start">
                        <span>to</span>
                        <input type="datetime-local" class="range-end">
                    </div>
                </div>

                <div class="filter-section">
                    <div class="filter-section-title">
                        Tools
                        <button class="select-all-btn" data-target="tools">All</button>
                        <button class="select-none-btn" data-target="tools">None</button>
                    </div>
                    <div class="tool-filters"></div>
                </div>

                <div class="filter-section">
                    <div class="filter-section-title">
                        Projects
                        <button class="select-all-btn" data-target="projects">All</button>
                        <button class="select-none-btn" data-target="projects">None</button>
                    </div>
                    <div class="project-filters"></div>
                </div>

                <div class="filter-section">
                    <div class="filter-section-title">Quick Filters</div>
                    <div class="quick-filters">
                        <button class="quick-filter-btn" data-filter="file-ops">File Operations</button>
                        <button class="quick-filter-btn" data-filter="search">Search Only</button>
                        <button class="quick-filter-btn" data-filter="bash">Bash Only</button>
                        <button class="quick-filter-btn" data-filter="ai-tools">AI Tools</button>
                    </div>
                </div>

                <div class="filter-summary">
                    <span class="summary-text"></span>
                </div>
            </div>
        `;
    }

    setupEventListeners() {
        // Focus mode toggle
        this.container.querySelector('.focus-toggle').addEventListener('change', (e) => {
            this.filters.focusMode = e.target.checked;
            this.container.querySelector('.focus-project-select').classList.toggle('hidden', !e.target.checked);
            this.notifyChange();
        });

        // Focus project select
        this.container.querySelector('.focus-project-select').addEventListener('change', (e) => {
            this.filters.focusProject = e.target.value || null;
            this.notifyChange();
        });

        // Time range buttons
        this.container.querySelectorAll('.time-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.container.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filters.timeRange = btn.dataset.range;
                this.notifyChange();
            });
        });

        // Select all/none buttons
        this.container.querySelectorAll('.select-all-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.target;
                if (target === 'tools') {
                    this.filters.tools = new Set(this.tools);
                } else {
                    this.filters.projects = new Set(this.projects);
                }
                this.render();
                this.notifyChange();
            });
        });

        this.container.querySelectorAll('.select-none-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.target;
                if (target === 'tools') {
                    this.filters.tools.clear();
                } else {
                    this.filters.projects.clear();
                }
                this.render();
                this.notifyChange();
            });
        });

        // Quick filters
        this.container.querySelectorAll('.quick-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.applyQuickFilter(btn.dataset.filter);
            });
        });

        // Reset button
        this.container.querySelector('.filter-reset-btn').addEventListener('click', () => {
            this.reset();
        });
    }

    // Add a project to the filter options
    addProject(projectName) {
        if (!projectName || this.projects.has(projectName)) return;

        this.projects.add(projectName);
        this.filters.projects.add(projectName);
        this.render();
    }

    // Update projects list
    setProjects(projects) {
        this.projects = new Set(projects);
        this.filters.projects = new Set(projects);
        this.render();
    }

    render() {
        this.renderToolFilters();
        this.renderProjectFilters();
        this.renderFocusProjectSelect();
        this.updateSummary();
    }

    renderToolFilters() {
        const container = this.container.querySelector('.tool-filters');

        const toolIcons = {
            'Read': '📄', 'Write': '✍️', 'Edit': '✏️', 'Grep': '🔍', 'Glob': '📁',
            'Bash': '💻', 'Task': '🤖', 'WebFetch': '🌐', 'WebSearch': '🔎',
            'TodoWrite': '📋', 'AskUserQuestion': '❓'
        };

        container.innerHTML = this.tools.map(tool => `
            <label class="filter-checkbox ${this.filters.tools.has(tool) ? 'checked' : ''}">
                <input type="checkbox" data-type="tool" data-value="${tool}"
                    ${this.filters.tools.has(tool) ? 'checked' : ''}>
                <span class="checkbox-icon">${toolIcons[tool] || '📋'}</span>
                <span class="checkbox-label">${tool}</span>
            </label>
        `).join('');

        // Add event listeners
        container.querySelectorAll('input').forEach(input => {
            input.addEventListener('change', () => {
                const tool = input.dataset.value;
                if (input.checked) {
                    this.filters.tools.add(tool);
                } else {
                    this.filters.tools.delete(tool);
                }
                input.closest('.filter-checkbox').classList.toggle('checked', input.checked);
                this.updateSummary();
                this.notifyChange();
            });
        });
    }

    renderProjectFilters() {
        const container = this.container.querySelector('.project-filters');

        if (this.projects.size === 0) {
            container.innerHTML = '<div class="no-projects">No projects yet</div>';
            return;
        }

        container.innerHTML = Array.from(this.projects).map(project => `
            <label class="filter-checkbox ${this.filters.projects.has(project) ? 'checked' : ''}">
                <input type="checkbox" data-type="project" data-value="${project}"
                    ${this.filters.projects.has(project) ? 'checked' : ''}>
                <span class="checkbox-icon">📂</span>
                <span class="checkbox-label">${project}</span>
            </label>
        `).join('');

        // Add event listeners
        container.querySelectorAll('input').forEach(input => {
            input.addEventListener('change', () => {
                const project = input.dataset.value;
                if (input.checked) {
                    this.filters.projects.add(project);
                } else {
                    this.filters.projects.delete(project);
                }
                input.closest('.filter-checkbox').classList.toggle('checked', input.checked);
                this.updateSummary();
                this.notifyChange();
            });
        });
    }

    renderFocusProjectSelect() {
        const select = this.container.querySelector('.focus-project-select');
        select.innerHTML = `
            <option value="">Select Project...</option>
            ${Array.from(this.projects).map(p => `
                <option value="${p}" ${this.filters.focusProject === p ? 'selected' : ''}>${p}</option>
            `).join('')}
        `;
    }

    applyQuickFilter(filter) {
        this.filters.tools.clear();

        switch (filter) {
            case 'file-ops':
                ['Read', 'Write', 'Edit', 'Glob'].forEach(t => this.filters.tools.add(t));
                break;
            case 'search':
                ['Grep', 'Glob', 'WebSearch'].forEach(t => this.filters.tools.add(t));
                break;
            case 'bash':
                this.filters.tools.add('Bash');
                break;
            case 'ai-tools':
                ['Task', 'WebFetch', 'WebSearch', 'AskUserQuestion'].forEach(t => this.filters.tools.add(t));
                break;
        }

        this.render();
        this.notifyChange();
    }

    reset() {
        this.filters = {
            tools: new Set(this.tools),
            projects: new Set(this.projects),
            timeRange: 'all',
            customRange: { start: null, end: null },
            focusMode: false,
            focusProject: null
        };

        this.container.querySelector('.focus-toggle').checked = false;
        this.container.querySelector('.focus-project-select').classList.add('hidden');
        this.container.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
        this.container.querySelector('[data-range="all"]').classList.add('active');

        this.render();
        this.notifyChange();
    }

    updateSummary() {
        const summary = this.container.querySelector('.summary-text');
        const toolCount = this.filters.tools.size;
        const projectCount = this.filters.projects.size;

        const parts = [];
        if (toolCount < this.tools.length) {
            parts.push(`${toolCount}/${this.tools.length} tools`);
        }
        if (projectCount < this.projects.size) {
            parts.push(`${projectCount}/${this.projects.size} projects`);
        }
        if (this.filters.timeRange !== 'all') {
            parts.push(`Last ${this.filters.timeRange}`);
        }
        if (this.filters.focusMode && this.filters.focusProject) {
            parts.push(`Focus: ${this.filters.focusProject}`);
        }

        summary.textContent = parts.length > 0 ? parts.join(' | ') : 'All data';
    }

    // Get current filter state
    getFilters() {
        return { ...this.filters };
    }

    // Apply filters to a list of events
    filterEvents(events) {
        const now = Date.now();
        const timeRanges = {
            '1h': 60 * 60 * 1000,
            '6h': 6 * 60 * 60 * 1000,
            '24h': 24 * 60 * 60 * 1000,
            '7d': 7 * 24 * 60 * 60 * 1000
        };

        return events.filter(event => {
            // Tool filter
            const tool = event.tool || event.task?.tool;
            if (tool && !this.filters.tools.has(tool)) return false;

            // Project filter
            const project = event.project || event.task?.project;
            if (project && this.filters.projects.size > 0 && !this.filters.projects.has(project)) {
                return false;
            }

            // Focus mode
            if (this.filters.focusMode && this.filters.focusProject) {
                if (project !== this.filters.focusProject) return false;
            }

            // Time range
            if (this.filters.timeRange !== 'all' && timeRanges[this.filters.timeRange]) {
                const eventTime = event.timestamp || 0;
                if (now - eventTime > timeRanges[this.filters.timeRange]) return false;
            }

            return true;
        });
    }

    notifyChange() {
        this.options.onFilterChange(this.getFilters());
    }

    static getStyles() {
        return `
            .filter-panel {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #00ffff;
                border-radius: 8px;
                padding: 12px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 10px;
                color: #fff;
            }

            .filter-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 12px;
                padding-bottom: 8px;
                border-bottom: 1px solid #333;
            }

            .filter-title {
                color: #00ffff;
                font-size: 11px;
                font-weight: bold;
            }

            .filter-reset-btn {
                background: #333;
                border: 1px solid #555;
                color: #aaa;
                padding: 4px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 8px;
            }

            .filter-reset-btn:hover {
                background: #444;
                color: #fff;
            }

            .filter-section {
                margin-bottom: 12px;
            }

            .filter-section-title {
                color: #888;
                font-size: 9px;
                text-transform: uppercase;
                margin-bottom: 6px;
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .filter-section-title button {
                background: none;
                border: 1px solid #444;
                color: #666;
                padding: 2px 6px;
                border-radius: 3px;
                cursor: pointer;
                font-size: 7px;
            }

            .filter-section-title button:hover {
                background: #333;
                color: #aaa;
            }

            .focus-mode-toggle {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 8px;
            }

            .toggle-switch {
                position: relative;
                display: inline-block;
                width: 36px;
                height: 18px;
            }

            .toggle-switch input {
                opacity: 0;
                width: 0;
                height: 0;
            }

            .toggle-slider {
                position: absolute;
                cursor: pointer;
                top: 0; left: 0; right: 0; bottom: 0;
                background-color: #333;
                border-radius: 18px;
                transition: 0.3s;
            }

            .toggle-slider:before {
                position: absolute;
                content: "";
                height: 12px;
                width: 12px;
                left: 3px;
                bottom: 3px;
                background-color: #666;
                border-radius: 50%;
                transition: 0.3s;
            }

            .toggle-switch input:checked + .toggle-slider {
                background-color: #00ffff;
            }

            .toggle-switch input:checked + .toggle-slider:before {
                transform: translateX(18px);
                background-color: #000;
            }

            .focus-label {
                color: #888;
            }

            .focus-project-select {
                width: 100%;
                background: #222;
                border: 1px solid #444;
                color: #fff;
                padding: 6px;
                border-radius: 4px;
                font-size: 9px;
            }

            .focus-project-select.hidden {
                display: none;
            }

            .time-range-buttons {
                display: flex;
                gap: 4px;
            }

            .time-btn {
                flex: 1;
                background: #222;
                border: 1px solid #444;
                color: #888;
                padding: 6px 0;
                border-radius: 4px;
                cursor: pointer;
                font-size: 8px;
                transition: all 0.2s;
            }

            .time-btn:hover {
                background: #333;
                color: #fff;
            }

            .time-btn.active {
                background: #00ffff;
                border-color: #00ffff;
                color: #000;
            }

            .tool-filters,
            .project-filters {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
            }

            .filter-checkbox {
                display: flex;
                align-items: center;
                gap: 4px;
                padding: 4px 8px;
                background: #222;
                border: 1px solid #333;
                border-radius: 4px;
                cursor: pointer;
                transition: all 0.2s;
            }

            .filter-checkbox:hover {
                background: #333;
            }

            .filter-checkbox.checked {
                background: rgba(0, 255, 255, 0.1);
                border-color: #00ffff;
            }

            .filter-checkbox input {
                display: none;
            }

            .checkbox-icon {
                font-size: 10px;
            }

            .checkbox-label {
                font-size: 8px;
                color: #aaa;
            }

            .filter-checkbox.checked .checkbox-label {
                color: #fff;
            }

            .no-projects {
                color: #555;
                font-style: italic;
                padding: 8px;
            }

            .quick-filters {
                display: flex;
                flex-wrap: wrap;
                gap: 4px;
            }

            .quick-filter-btn {
                background: #1a1a2e;
                border: 1px solid #333;
                color: #888;
                padding: 4px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 8px;
            }

            .quick-filter-btn:hover {
                background: #2a2a4e;
                color: #fff;
                border-color: #555;
            }

            .filter-summary {
                margin-top: 12px;
                padding-top: 8px;
                border-top: 1px solid #333;
            }

            .summary-text {
                color: #666;
                font-size: 8px;
            }

            .custom-range {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-top: 8px;
            }

            .custom-range.hidden {
                display: none;
            }

            .custom-range input {
                flex: 1;
                background: #222;
                border: 1px solid #444;
                color: #fff;
                padding: 4px;
                border-radius: 4px;
                font-size: 9px;
            }

            .custom-range span {
                color: #666;
            }
        `;
    }
}
