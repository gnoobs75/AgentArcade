// Agent Tapper - Dashboard Hub
// Central monitoring for all Claude CLI instances

export class Dashboard {
    constructor() {
        // Session tracking
        this.sessions = new Map();
        this.sessionColors = ['#00ffff', '#ff00ff', '#00ff00', '#ffff00', '#ff6600', '#6699ff', '#ff6699', '#99ff66'];
        this.colorIndex = 0;

        // Company (project) tracking - groups sessions by project
        this.companies = new Map();
        this.companyColors = new Map();

        // Metrics
        this.metrics = {
            totalTools: 0,
            totalTokens: 0,
            totalLinesChanged: 0,
            toolCounts: {},
            sessionStats: {},
            startTime: Date.now()
        };

        // Global token/cost metrics (from server)
        this.globalMetrics = {
            totalInputTokens: 0,
            totalOutputTokens: 0,
            totalCacheReadTokens: 0,
            totalTokens: 0,
            totalThinkingTokens: 0,
            totalCostUsd: 0,
            totalDurationMs: 0,
            sessionsTracked: 0
        };

        // Per-session token metrics
        this.sessionTokenMetrics = new Map();

        // Task history with full details
        this.taskHistory = [];
        this.maxHistory = 200;

        // Currently hovered task
        this.hoveredTask = null;

        this.initUI();
    }

    initUI() {
        // Create customers panel content
        this.customersPanel = document.getElementById('agent-list');
        this.taskLog = document.getElementById('task-log');

        // Metrics panel visibility
        this.metricsVisible = false;

        // Update stats display
        this.updateStatsDisplay();

        // Create tooltip element
        this.createTooltip();

        // Setup metrics button
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => this.toggleMetricsPanel());
        }

        // Start periodic refresh
        setInterval(() => this.refreshUI(), 1000);
    }

    toggleMetricsPanel() {
        this.metricsVisible = !this.metricsVisible;
        const panel = document.getElementById('global-stats-panel');
        if (panel) {
            panel.style.display = this.metricsVisible ? 'block' : 'none';
        }
        const btn = document.getElementById('metricsBtn');
        if (btn) {
            btn.textContent = this.metricsVisible ? '📊 HIDE METRICS' : '📊 METRICS';
        }
    }

    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.id = 'task-tooltip';
        this.tooltip.style.cssText = `
            position: fixed;
            display: none;
            background: linear-gradient(180deg, rgba(15, 10, 30, 0.98) 0%, rgba(10, 5, 20, 0.98) 100%);
            border: 3px solid #7b5c9a;
            border-radius: 12px;
            padding: 18px;
            max-width: 450px;
            z-index: 3000;
            font-family: 'JetBrains Mono', 'Consolas', monospace;
            font-size: 11px;
            color: #fff;
            box-shadow: 0 0 40px rgba(123, 92, 154, 0.6), 0 10px 30px rgba(0, 0, 0, 0.5);
            pointer-events: none;
        `;
        document.body.appendChild(this.tooltip);
    }

    // Register a new session or update existing
    registerSession(sessionData) {
        const { id, project, cwd, pid } = sessionData;

        // Determine if this is a sub-agent (Task tool spawns these)
        const isSubAgent = id.includes('-task-') || (sessionData.parentSession != null);
        const parentProject = project || 'Unknown';

        if (!this.sessions.has(id)) {
            this.sessions.set(id, {
                id,
                project: parentProject,
                cwd,
                pid,
                isSubAgent,
                parentSession: sessionData.parentSession || null,
                color: this.sessionColors[this.colorIndex++ % this.sessionColors.length],
                firstSeen: Date.now(),
                lastSeen: Date.now(),
                status: 'idle', // idle, busy, queued
                currentTask: null,
                toolCount: 0,
                tools: {},
                recentTasks: []
            });
        } else {
            const session = this.sessions.get(id);
            session.lastSeen = Date.now();
        }

        // Register/update company (project)
        this.registerCompany(parentProject, id, cwd);

        return this.sessions.get(id);
    }

    // Register a company (project directory)
    registerCompany(projectName, sessionId, cwd) {
        if (!this.companies.has(projectName)) {
            this.companies.set(projectName, {
                name: projectName,
                cwd: cwd,
                color: this.sessionColors[this.companyColors.size % this.sessionColors.length],
                agents: new Set(),
                firstSeen: Date.now(),
                lastSeen: Date.now(),
                totalTools: 0
            });
            this.companyColors.set(projectName, this.companies.get(projectName).color);
        }

        const company = this.companies.get(projectName);
        company.agents.add(sessionId);
        company.lastSeen = Date.now();
        return company;
    }

    // Track a tool event
    trackTool(event) {
        const session = event.session ? this.registerSession(event.session) : null;
        const task = event.task || {};

        // Update global metrics
        this.metrics.totalTools++;
        const toolName = task.tool || event.tool || 'Unknown';
        this.metrics.toolCounts[toolName] = (this.metrics.toolCounts[toolName] || 0) + 1;

        // Track tokens if available
        if (event.tokens) {
            this.metrics.totalTokens += event.tokens;
        }

        // Track lines changed from event metrics
        if (event.metrics) {
            const linesChanged = (event.metrics.linesAdded || 0) + (event.metrics.linesRemoved || 0);
            this.metrics.totalLinesChanged += linesChanged;
        }

        // Update global metrics from server
        if (event.globalMetrics) {
            this.globalMetrics = { ...event.globalMetrics };
        }

        // Track session-specific token metrics
        if (event.sessionMetrics && session) {
            this.sessionTokenMetrics.set(session.id, {
                ...event.sessionMetrics,
                lastUpdated: Date.now()
            });

            // Also update the session object
            session.tokenMetrics = event.sessionMetrics;
        }

        // Update session stats
        if (session) {
            session.toolCount++;
            session.tools[toolName] = (session.tools[toolName] || 0) + 1;
            session.status = 'busy';
            session.currentTask = toolName;
            session.recentTasks.unshift({
                ...task,
                timestamp: Date.now(),
                toolInput: event.tool_input,
                toolResponse: event.tool_response
            });
            if (session.recentTasks.length > 20) {
                session.recentTasks.pop();
            }

            // Mark as idle after a short delay (simulates task completion)
            setTimeout(() => {
                if (session.currentTask === toolName) {
                    session.status = 'idle';
                    session.currentTask = null;
                    this.refreshUI();
                }
            }, 1500);

            // Update company stats
            const company = this.companies.get(session.project);
            if (company) {
                company.totalTools++;
                company.lastSeen = Date.now();
            }
        }

        // Add to global history
        this.taskHistory.unshift({
            ...task,
            session: session?.id,
            sessionColor: session?.color,
            project: session?.project || task.project,
            timestamp: Date.now(),
            toolInput: event.tool_input,
            toolResponse: event.tool_response,
            raw: event
        });
        if (this.taskHistory.length > this.maxHistory) {
            this.taskHistory.pop();
        }

        this.refreshUI();
    }

    refreshUI() {
        this.renderCustomersPanel();
        this.updateStatsDisplay();
    }

    renderCustomersPanel() {
        const now = Date.now();

        // Group by company (project), categorize as active or recent
        const activeCompanies = [];
        const recentCompanies = [];

        this.companies.forEach((company, name) => {
            // Get agents for this company
            const agents = Array.from(company.agents)
                .map(id => this.sessions.get(id))
                .filter(s => s != null);

            // Count agent statuses
            const busyAgents = agents.filter(a => a.status === 'busy').length;
            const activeAgents = agents.filter(a => now - a.lastSeen < 30000).length;
            const totalAgents = agents.length;

            const companyData = {
                ...company,
                agents,
                busyAgents,
                activeAgents,
                totalAgents,
                isActive: now - company.lastSeen < 30000
            };

            if (companyData.isActive) {
                activeCompanies.push(companyData);
            } else if (now - company.lastSeen < 300000) {
                recentCompanies.push(companyData);
            }
        });

        // Sort by activity
        activeCompanies.sort((a, b) => b.lastSeen - a.lastSeen);
        recentCompanies.sort((a, b) => b.lastSeen - a.lastSeen);

        let html = '';

        if (activeCompanies.length > 0) {
            html += `<div class="customers-section">
                <div class="section-header active">● ACTIVE REPOSITORIES</div>
                ${activeCompanies.map(c => this.renderCompanyCard(c, true)).join('')}
            </div>`;
        }

        if (recentCompanies.length > 0) {
            html += `<div class="customers-section">
                <div class="section-header recent">○ RECENT</div>
                ${recentCompanies.map(c => this.renderCompanyCard(c, false)).join('')}
            </div>`;
        }

        if (activeCompanies.length === 0 && recentCompanies.length === 0) {
            html = `<div class="no-customers">
                <div class="waiting-icon">📂</div>
                <div>Waiting for repositories...</div>
                <div class="hint">Start a Claude session</div>
            </div>`;
        }

        this.customersPanel.innerHTML = html;

        // Add hover events for company and agent cards
        this.customersPanel.querySelectorAll('.company-card').forEach(card => {
            card.addEventListener('mouseenter', (e) => this.showCompanyTooltip(e, card.dataset.companyName));
            card.addEventListener('mouseleave', () => this.hideTooltip());
        });

        this.customersPanel.querySelectorAll('.agent-item').forEach(item => {
            item.addEventListener('mouseenter', (e) => this.showSessionTooltip(e, item.dataset.sessionId));
            item.addEventListener('mouseleave', () => this.hideTooltip());
        });
    }

    renderCompanyCard(company, isActive) {
        const timeAgo = this.formatTimeAgo(company.lastSeen);

        // Render agent list
        const agentsList = company.agents
            .sort((a, b) => b.lastSeen - a.lastSeen)
            .slice(0, 5) // Show max 5 agents
            .map(agent => this.renderAgentItem(agent))
            .join('');

        const moreAgents = company.totalAgents > 5
            ? `<div class="more-agents">+${company.totalAgents - 5} more</div>`
            : '';

        // Aggregate token metrics for all agents in this company
        const companyMetrics = this.getCompanyMetrics(company);

        return `
            <div class="company-card ${isActive ? 'active' : 'inactive'}"
                 data-company-name="${company.name}"
                 style="border-left-color: ${company.color}">
                <div class="company-header">
                    <div class="company-name" style="color: ${company.color}">
                        📂 ${company.name}
                    </div>
                    ${isActive ? '<span class="live-dot"></span>' : ''}
                </div>
                <div class="company-stats">
                    <span class="agent-count">
                        <span class="stat-busy">${company.busyAgents}</span> busy /
                        <span class="stat-total">${company.totalAgents}</span> agents
                    </span>
                    <span class="time-ago">${timeAgo}</span>
                </div>
                <div class="company-tools">🔧 ${company.totalTools} tools</div>
                ${companyMetrics.totalTokens > 0 ? `
                <div class="company-metrics">
                    <span class="metric-item tokens">🎯 ${this.formatNumber(companyMetrics.totalTokens)}</span>
                    <span class="metric-item cost">💵 $${companyMetrics.estimatedCostUsd.toFixed(2)}</span>
                    ${companyMetrics.durationMs > 0 ? `<span class="metric-item time">⏱️ ${this.formatDuration(companyMetrics.durationMs)}</span>` : ''}
                </div>
                ` : ''}
                <div class="agents-list">
                    ${agentsList}
                    ${moreAgents}
                </div>
            </div>
        `;
    }

    // Aggregate metrics for all sessions in a company
    getCompanyMetrics(company) {
        const metrics = {
            totalTokens: 0,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            durationMs: 0,
            linesChanged: 0
        };

        for (const agent of company.agents) {
            const sessionMetrics = this.sessionTokenMetrics.get(agent.id);
            if (sessionMetrics) {
                metrics.totalTokens += sessionMetrics.totalTokens || 0;
                metrics.inputTokens += sessionMetrics.inputTokens || 0;
                metrics.outputTokens += sessionMetrics.outputTokens || 0;
                metrics.estimatedCostUsd += sessionMetrics.estimatedCostUsd || 0;
                metrics.durationMs = Math.max(metrics.durationMs, sessionMetrics.durationMs || 0);
            }
        }

        return metrics;
    }

    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    renderAgentItem(agent) {
        const statusClass = agent.status === 'busy' ? 'busy' : 'idle';
        const statusIcon = agent.status === 'busy' ? '⚡' : '💤';
        const taskInfo = agent.currentTask ? `→ ${agent.currentTask}` : '';

        return `
            <div class="agent-item ${statusClass}" data-session-id="${agent.id}">
                <span class="agent-status">${statusIcon}</span>
                <span class="agent-id">${agent.id.substring(0, 12)}...</span>
                <span class="agent-task">${taskInfo}</span>
                <span class="agent-tools">${agent.toolCount}</span>
            </div>
        `;
    }

    renderSessionCard(session, isActive) {
        const timeAgo = this.formatTimeAgo(session.lastSeen);
        const topTools = Object.entries(session.tools)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([tool, count]) => `${this.getToolIcon(tool)}${count}`)
            .join(' ');

        const activityGraph = this.renderActivityGraph(session.id);

        return `
            <div class="session-card ${isActive ? 'active' : 'inactive'}"
                 data-session-id="${session.id}"
                 style="border-left-color: ${session.color}">
                <div class="session-header">
                    <div class="session-project" style="color: ${session.color}">
                        ${session.project}
                    </div>
                    ${isActive ? '<span class="live-dot"></span>' : ''}
                </div>
                <div class="session-stats">
                    <span class="tool-count">${session.toolCount} tools</span>
                    <span class="time-ago">${timeAgo}</span>
                </div>
                <div class="session-tools">${topTools || 'No activity yet'}</div>
                ${activityGraph}
            </div>
        `;
    }

    updateStatsDisplay() {
        const scoreEl = document.getElementById('score');
        const levelEl = document.getElementById('level');
        const tasksEl = document.getElementById('tasks');

        const now = Date.now();
        const activeCompanies = Array.from(this.companies.values()).filter(c => now - c.lastSeen < 30000).length;
        const busyAgents = Array.from(this.sessions.values()).filter(s => s.status === 'busy').length;
        const totalAgents = this.sessions.size;

        if (scoreEl) {
            const tokenStr = this.globalMetrics.totalTokens > 0
                ? ` | 🎯 ${this.formatNumber(this.globalMetrics.totalTokens)}`
                : '';
            scoreEl.innerHTML = `<span class="stat-label">TOOLS:</span> ${this.metrics.totalTools.toLocaleString()}${tokenStr}`;
        }
        if (levelEl) {
            const tokenStr = this.globalMetrics.totalTokens > 0
                ? ` | 🎯 ${this.formatNumber(this.globalMetrics.totalTokens)}`
                : '';
            levelEl.innerHTML = `<span class="stat-label">REPOS:</span> ${activeCompanies} <span style="color:#888;font-size:8px">(${busyAgents}/${totalAgents} agents)</span>${tokenStr}`;
        }
        if (tasksEl) {
            const uptime = this.formatDuration(Date.now() - this.metrics.startTime);
            const linesStr = this.metrics.totalLinesChanged > 0
                ? ` | 📝 ${this.metrics.totalLinesChanged} lines`
                : '';
            tasksEl.innerHTML = `<span class="stat-label">UPTIME:</span> ${uptime}${linesStr}`;
        }

        // Update global stats panel if it exists
        this.updateGlobalStatsPanel();
    }

    updateGlobalStatsPanel() {
        let panel = document.getElementById('global-stats-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'global-stats-panel';
            panel.className = 'global-stats-panel';
            panel.style.display = 'none'; // Hidden by default
            const container = document.getElementById('game-container') || document.body;
            container.appendChild(panel);

            // Add close button
            const closeBtn = document.createElement('button');
            closeBtn.className = 'metrics-close-btn';
            closeBtn.textContent = '✕';
            closeBtn.onclick = () => this.toggleMetricsPanel();
            panel.appendChild(closeBtn);
        }

        if (this.globalMetrics.totalTokens === 0) {
            return;
        }

        // Only update content if visible
        if (!this.metricsVisible) return;
        panel.innerHTML = `
            <div class="stats-header">📊 SESSION METRICS</div>
            <div class="stats-grid">
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.globalMetrics.totalInputTokens)}</div>
                    <div class="stat-label">Input</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.globalMetrics.totalOutputTokens)}</div>
                    <div class="stat-label">Output</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.globalMetrics.totalCacheReadTokens)}</div>
                    <div class="stat-label">Cache</div>
                </div>
                <div class="stat-box highlight">
                    <div class="stat-value">${this.formatNumber(this.globalMetrics.totalTokens)}</div>
                    <div class="stat-label">Total Tokens</div>
                </div>
                <div class="stat-box cost">
                    <div class="stat-value">$${this.globalMetrics.totalCostUsd.toFixed(4)}</div>
                    <div class="stat-label">Est. Cost</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatDuration(this.globalMetrics.totalDurationMs)}</div>
                    <div class="stat-label">Duration</div>
                </div>
            </div>
        `;
    }

    // Render task log entry with hover support
    renderTaskEntry(task) {
        const entry = document.createElement('div');
        entry.className = `task-item ${task.priority === 'high' ? 'high-priority' : ''}`;
        entry.dataset.taskId = task.id;

        const icon = task.icon || this.getToolIcon(task.tool);
        const time = new Date(task.timestamp).toLocaleTimeString();

        entry.innerHTML = `
            <div class="task-header">
                <span class="task-icon">${icon}</span>
                <span class="task-name">${task.name || task.tool}</span>
                ${task.sessionColor ? `<span class="session-dot" style="background: ${task.sessionColor}"></span>` : ''}
            </div>
            ${task.project ? `<div class="task-project">[${task.project}]</div>` : ''}
            ${task.details ? `<div class="task-details">${task.details}</div>` : ''}
            <div class="task-time">${time}</div>
        `;

        // Hover events
        entry.addEventListener('mouseenter', (e) => this.showTaskTooltip(e, task));
        entry.addEventListener('mouseleave', () => this.hideTooltip());

        return entry;
    }

    showTaskTooltip(event, task) {
        const rect = event.target.getBoundingClientRect();

        let content = `
            <div class="tooltip-header">
                <span class="tooltip-icon">${task.icon || '📋'}</span>
                <span class="tooltip-title">${task.name || task.tool}</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Tool</div>
                <div class="tooltip-value">${task.tool}</div>
            </div>
        `;

        if (task.project) {
            content += `
                <div class="tooltip-section">
                    <div class="tooltip-label">Project</div>
                    <div class="tooltip-value">${task.project}</div>
                </div>
            `;
        }

        if (task.toolInput) {
            content += `
                <div class="tooltip-section">
                    <div class="tooltip-label">Input</div>
                    <div class="tooltip-code">${this.formatJSON(task.toolInput)}</div>
                </div>
            `;
        }

        if (task.toolResponse) {
            content += `
                <div class="tooltip-section">
                    <div class="tooltip-label">Response</div>
                    <div class="tooltip-code">${this.formatJSON(task.toolResponse)}</div>
                </div>
            `;
        }

        content += `
            <div class="tooltip-section">
                <div class="tooltip-label">Time</div>
                <div class="tooltip-value">${new Date(task.timestamp).toLocaleString()}</div>
            </div>
        `;

        this.tooltip.innerHTML = content;
        this.tooltip.style.display = 'block';

        // Position tooltip
        const tooltipRect = this.tooltip.getBoundingClientRect();
        let left = rect.right + 10;
        let top = rect.top;

        // Keep on screen
        if (left + tooltipRect.width > window.innerWidth) {
            left = rect.left - tooltipRect.width - 10;
        }
        if (top + tooltipRect.height > window.innerHeight) {
            top = window.innerHeight - tooltipRect.height - 10;
        }

        this.tooltip.style.left = `${left}px`;
        this.tooltip.style.top = `${top}px`;
    }

    showCompanyTooltip(event, companyName) {
        const company = this.companies.get(companyName);
        if (!company) return;

        const rect = event.target.getBoundingClientRect();

        const agents = Array.from(company.agents)
            .map(id => this.sessions.get(id))
            .filter(s => s != null);

        const busyAgents = agents.filter(a => a.status === 'busy');
        const idleAgents = agents.filter(a => a.status === 'idle');

        // Get company metrics
        const metrics = this.getCompanyMetrics(company);

        let content = `
            <div class="tooltip-header" style="color: ${company.color}">
                <span class="tooltip-icon">📂</span>
                <span class="tooltip-title">${company.name}</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Repository Path</div>
                <div class="tooltip-value" style="font-size: 6px; word-break: break-all;">${company.cwd}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Agents</div>
                <div class="tooltip-value">
                    <span style="color: #ffff00">${busyAgents.length} busy</span> /
                    <span style="color: #888">${idleAgents.length} idle</span> /
                    <span style="color: #fff">${agents.length} total</span>
                </div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Tools Used</div>
                <div class="tooltip-value">🔧 ${company.totalTools}</div>
            </div>
            ${metrics.totalTokens > 0 ? `
            <div class="tooltip-section">
                <div class="tooltip-label">Token Usage</div>
                <div class="tooltip-value">
                    <span style="color: #00ddff">🎯 ${this.formatNumber(metrics.totalTokens)} total</span><br>
                    <span style="color: #888">↓ ${this.formatNumber(metrics.inputTokens)} in</span> /
                    <span style="color: #888">↑ ${this.formatNumber(metrics.outputTokens)} out</span>
                </div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">API Value</div>
                <div class="tooltip-value" style="color: #ffdd00">💵 $${metrics.estimatedCostUsd.toFixed(2)}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Session Duration</div>
                <div class="tooltip-value" style="color: #00ff88">⏱️ ${this.formatDuration(metrics.durationMs)}</div>
            </div>
            ` : ''}
            <div class="tooltip-section">
                <div class="tooltip-label">First Seen</div>
                <div class="tooltip-value">${new Date(company.firstSeen).toLocaleString()}</div>
            </div>
            ${busyAgents.length > 0 ? `
            <div class="tooltip-section">
                <div class="tooltip-label">Currently Working On</div>
                <div class="tooltip-value">${busyAgents.map(a => `${this.getToolIcon(a.currentTask)} ${a.currentTask}`).join('<br>')}</div>
            </div>
            ` : ''}
        `;

        this.tooltip.innerHTML = content;
        this.tooltip.style.display = 'block';

        const tooltipRect = this.tooltip.getBoundingClientRect();
        let left = rect.right + 10;
        let top = rect.top;

        if (left + tooltipRect.width > window.innerWidth) {
            left = rect.left - tooltipRect.width - 10;
        }
        if (top + tooltipRect.height > window.innerHeight) {
            top = window.innerHeight - tooltipRect.height - 10;
        }

        this.tooltip.style.left = `${left}px`;
        this.tooltip.style.top = `${top}px`;
    }

    showSessionTooltip(event, sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) return;

        const rect = event.target.getBoundingClientRect();

        const toolsSummary = Object.entries(session.tools)
            .sort((a, b) => b[1] - a[1])
            .map(([tool, count]) => `${this.getToolIcon(tool)} ${tool}: ${count}`)
            .join('<br>');

        const statusText = session.status === 'busy'
            ? `<span style="color: #ffff00">BUSY → ${session.currentTask}</span>`
            : `<span style="color: #888">IDLE</span>`;

        let content = `
            <div class="tooltip-header" style="color: ${session.color}">
                <span class="tooltip-icon">🤖</span>
                <span class="tooltip-title">Agent</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Session ID</div>
                <div class="tooltip-value" style="font-size: 6px;">${session.id}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Status</div>
                <div class="tooltip-value">${statusText}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Company</div>
                <div class="tooltip-value">${session.project}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Total Tools</div>
                <div class="tooltip-value">${session.toolCount}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">Tool Breakdown</div>
                <div class="tooltip-value">${toolsSummary || 'No tools yet'}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">First Seen</div>
                <div class="tooltip-value">${new Date(session.firstSeen).toLocaleString()}</div>
            </div>
        `;

        this.tooltip.innerHTML = content;
        this.tooltip.style.display = 'block';

        const tooltipRect = this.tooltip.getBoundingClientRect();
        let left = rect.right + 10;
        let top = rect.top;

        if (left + tooltipRect.width > window.innerWidth) {
            left = rect.left - tooltipRect.width - 10;
        }
        if (top + tooltipRect.height > window.innerHeight) {
            top = window.innerHeight - tooltipRect.height - 10;
        }

        this.tooltip.style.left = `${left}px`;
        this.tooltip.style.top = `${top}px`;
    }

    hideTooltip() {
        this.tooltip.style.display = 'none';
    }

    formatJSON(obj) {
        if (!obj) return 'null';
        try {
            const str = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
            // Truncate if too long
            if (str.length > 500) {
                return str.substring(0, 500) + '...';
            }
            return str.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        } catch {
            return String(obj);
        }
    }

    formatTimeAgo(timestamp) {
        const seconds = Math.floor((Date.now() - timestamp) / 1000);
        if (seconds < 5) return 'now';
        if (seconds < 60) return `${seconds}s`;
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m`;
        const hours = Math.floor(minutes / 60);
        return `${hours}h`;
    }

    formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        }
        if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        }
        return `${seconds}s`;
    }

    getToolIcon(tool) {
        const icons = {
            'Read': '📄', 'Write': '✍️', 'Edit': '✏️', 'Grep': '🔍', 'Glob': '📁',
            'Bash': '💻', 'Task': '🤖', 'WebFetch': '🌐', 'WebSearch': '🔎',
            'TodoWrite': '📋', 'AskUserQuestion': '❓'
        };
        return icons[tool] || '📋';
    }

    getMetrics() {
        return {
            ...this.metrics,
            activeSessions: Array.from(this.sessions.values()).filter(s => Date.now() - s.lastSeen < 30000).length,
            totalSessions: this.sessions.size
        };
    }

    // Get activity timeline for a session or all sessions
    getActivityTimeline(sessionId = null, limit = 50) {
        let history = this.taskHistory;
        if (sessionId) {
            history = history.filter(t => t.session === sessionId);
        }
        return history.slice(0, limit).map(task => ({
            time: new Date(task.timestamp).toLocaleTimeString(),
            timeAgo: this.formatTimeAgo(task.timestamp),
            tool: task.tool,
            icon: task.icon || this.getToolIcon(task.tool),
            name: task.name,
            project: task.project,
            details: task.details,
            sessionColor: task.sessionColor
        }));
    }

    // Get session history with activity counts per time bucket
    getSessionHistory(sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) return null;

        // Calculate activity per minute for the last 10 minutes
        const now = Date.now();
        const buckets = [];
        for (let i = 0; i < 10; i++) {
            const bucketStart = now - ((i + 1) * 60000);
            const bucketEnd = now - (i * 60000);
            const count = session.recentTasks.filter(t =>
                t.timestamp >= bucketStart && t.timestamp < bucketEnd
            ).length;
            buckets.unshift({ minute: i, count });
        }

        return {
            session,
            activityBuckets: buckets,
            peakActivity: Math.max(...buckets.map(b => b.count)),
            avgActivity: buckets.reduce((sum, b) => sum + b.count, 0) / buckets.length
        };
    }

    // Render mini activity graph for a session
    renderActivityGraph(sessionId) {
        const history = this.getSessionHistory(sessionId);
        if (!history || history.peakActivity === 0) return '';

        const bars = history.activityBuckets.map(bucket => {
            const height = history.peakActivity > 0
                ? Math.round((bucket.count / history.peakActivity) * 20)
                : 0;
            return `<div class="activity-bar" style="height: ${Math.max(2, height)}px"></div>`;
        }).join('');

        return `<div class="activity-graph">${bars}</div>`;
    }
}

// Add dashboard styles
const dashboardStyles = document.createElement('style');
dashboardStyles.textContent = `
    .customers-section {
        margin-bottom: 20px;
    }

    .section-header {
        font-size: 11px;
        font-weight: 600;
        padding: 8px 12px;
        margin-bottom: 12px;
        border-radius: 6px;
    }

    .section-header.active {
        color: #00ff88;
        background: rgba(0, 255, 136, 0.15);
        border: 1px solid rgba(0, 255, 136, 0.3);
    }

    .section-header.recent {
        color: #888;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .session-card {
        background: linear-gradient(180deg, rgba(0, 0, 0, 0.5) 0%, rgba(0, 0, 0, 0.3) 100%);
        border-left: 4px solid #00ffff;
        padding: 12px;
        margin-bottom: 10px;
        border-radius: 0 8px 8px 0;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .session-card:hover {
        background: linear-gradient(180deg, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.5) 100%);
        transform: translateX(4px);
    }

    .session-card.inactive {
        opacity: 0.6;
    }

    .session-project {
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 6px;
    }

    .session-stats {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        color: #999;
        margin-bottom: 6px;
    }

    .session-tools {
        font-size: 11px;
        color: #777;
    }

    .no-customers {
        text-align: center;
        padding: 40px 15px;
        color: #777;
    }

    .waiting-icon {
        font-size: 48px;
        margin-bottom: 15px;
        animation: pulse 2s ease-in-out infinite;
    }

    .hint {
        font-size: 10px;
        margin-top: 15px;
        color: #555;
    }

    .stat-label {
        color: #999;
        margin-right: 6px;
    }

    .session-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        display: inline-block;
        margin-left: 6px;
    }

    .task-item {
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .task-item:hover {
        background: rgba(255, 255, 255, 0.1) !important;
        transform: translateX(4px);
    }

    .task-item.high-priority {
        border-left-color: #ff4444 !important;
    }

    .task-time {
        font-size: 9px;
        color: #777;
        margin-top: 6px;
    }

    /* Tooltip styles */
    .tooltip-header {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 14px;
        padding-bottom: 10px;
        border-bottom: 2px solid #5a4a7a;
    }

    .tooltip-icon {
        font-size: 20px;
    }

    .tooltip-title {
        font-size: 13px;
        font-weight: 700;
        color: #ffd700;
    }

    .tooltip-section {
        margin-bottom: 12px;
    }

    .tooltip-label {
        color: #999;
        font-size: 9px;
        margin-bottom: 4px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .tooltip-value {
        color: #fff;
        font-size: 11px;
    }

    .tooltip-code {
        background: rgba(0, 0, 0, 0.5);
        padding: 10px;
        border-radius: 6px;
        font-size: 9px;
        color: #00ff88;
        max-height: 180px;
        overflow-y: auto;
        white-space: pre-wrap;
        word-break: break-all;
        border: 1px solid #3a3a5a;
    }

    /* Session header with live indicator */
    .session-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .live-dot {
        width: 10px;
        height: 10px;
        background: #00ff88;
        border-radius: 50%;
        animation: pulse-live 1s ease-in-out infinite;
        box-shadow: 0 0 10px #00ff88;
    }

    @keyframes pulse-live {
        0%, 100% { opacity: 1; box-shadow: 0 0 10px rgba(0, 255, 136, 0.8); }
        50% { opacity: 0.6; box-shadow: 0 0 20px rgba(0, 255, 136, 0.4); }
    }

    /* Activity graph */
    .activity-graph {
        display: flex;
        align-items: flex-end;
        gap: 3px;
        height: 32px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.15);
    }

    .activity-bar {
        flex: 1;
        background: linear-gradient(to top, #00ff88, #00aa66);
        border-radius: 2px;
        min-height: 3px;
        transition: height 0.3s ease;
    }

    .activity-bar:last-child {
        background: linear-gradient(to top, #00ddff, #0088bb);
    }

    /* Timeline view */
    .timeline-entry {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .timeline-time {
        font-size: 9px;
        color: #777;
        min-width: 50px;
    }

    .timeline-icon {
        font-size: 14px;
    }

    .timeline-name {
        font-size: 10px;
        color: #fff;
        flex: 1;
    }

    .timeline-project {
        font-size: 9px;
        padding: 3px 8px;
        border-radius: 4px;
        background: rgba(0, 255, 255, 0.2);
        border: 1px solid rgba(0, 255, 255, 0.3);
    }

    /* Company card styles */
    .company-card {
        background: linear-gradient(180deg, rgba(0, 0, 0, 0.6) 0%, rgba(0, 0, 0, 0.4) 100%);
        border-left: 5px solid #00ffff;
        padding: 14px;
        margin-bottom: 14px;
        border-radius: 0 10px 10px 0;
        transition: all 0.2s ease;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
    }

    .company-card:hover {
        background: linear-gradient(180deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.6) 100%);
        transform: translateX(4px);
    }

    .company-card.inactive {
        opacity: 0.5;
    }

    .company-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
    }

    .company-name {
        font-size: 13px;
        font-weight: 700;
    }

    .company-stats {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: #999;
        margin-bottom: 8px;
    }

    .stat-busy {
        color: #ffff00;
        font-weight: 700;
    }

    .stat-total {
        color: #fff;
    }

    .company-tools {
        font-size: 10px;
        color: #777;
        margin-bottom: 12px;
    }

    /* Agents list within company */
    .agents-list {
        background: rgba(0, 0, 0, 0.4);
        border-radius: 6px;
        padding: 8px;
    }

    .agent-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        margin-bottom: 4px;
        background: rgba(255, 255, 255, 0.05);
        border-radius: 5px;
        font-size: 10px;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .agent-item:hover {
        background: rgba(255, 255, 255, 0.15);
        transform: translateX(3px);
    }

    .agent-item:last-child {
        margin-bottom: 0;
    }

    .agent-item.busy {
        background: rgba(255, 255, 0, 0.15);
        border-left: 3px solid #ffff00;
    }

    .agent-item.idle {
        border-left: 3px solid #444;
    }

    .agent-status {
        font-size: 12px;
    }

    .agent-id {
        color: #999;
        flex: 1;
        font-size: 9px;
    }

    .agent-task {
        color: #ffff00;
        font-size: 9px;
        font-weight: 600;
    }

    .agent-tools {
        color: #00ddff;
        font-size: 10px;
        min-width: 25px;
        text-align: right;
        font-weight: 600;
    }

    .more-agents {
        font-size: 10px;
        color: #666;
        text-align: center;
        padding: 8px;
    }

    /* Company metrics row */
    .company-metrics {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        margin: 8px 0;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .metric-item {
        font-size: 10px;
        color: #aaa;
    }

    .metric-item.tokens {
        color: #00ddff;
    }

    .metric-item.cost {
        color: #ffdd00;
    }

    .metric-item.time {
        color: #00ff88;
    }

    /* Global stats panel */
    .global-stats-panel {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: linear-gradient(180deg, rgba(15, 10, 30, 0.95) 0%, rgba(10, 5, 20, 0.95) 100%);
        border: 2px solid #7b5c9a;
        border-radius: 12px;
        padding: 16px;
        min-width: 280px;
        z-index: 1000;
        box-shadow: 0 0 30px rgba(123, 92, 154, 0.5);
        font-family: 'JetBrains Mono', 'Consolas', monospace;
    }

    .stats-header {
        font-size: 12px;
        font-weight: 700;
        color: #ffd700;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 1px solid #5a4a7a;
    }

    .stats-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
    }

    .stat-box {
        background: rgba(0, 0, 0, 0.4);
        border-radius: 8px;
        padding: 10px;
        text-align: center;
    }

    .stat-box.highlight {
        background: rgba(0, 221, 255, 0.15);
        border: 1px solid rgba(0, 221, 255, 0.3);
    }

    .stat-box.cost {
        background: rgba(255, 221, 0, 0.15);
        border: 1px solid rgba(255, 221, 0, 0.3);
    }

    .stat-box .stat-value {
        font-size: 14px;
        font-weight: 700;
        color: #fff;
        margin-bottom: 4px;
    }

    .stat-box .stat-label {
        font-size: 8px;
        color: #888;
        text-transform: uppercase;
    }

    .stat-box.highlight .stat-value {
        color: #00ddff;
    }

    .stat-box.cost .stat-value {
        color: #ffdd00;
    }

    .metrics-close-btn {
        position: absolute;
        top: 8px;
        right: 8px;
        background: none;
        border: 1px solid #666;
        color: #888;
        width: 24px;
        height: 24px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        line-height: 1;
        transition: all 0.2s;
    }

    .metrics-close-btn:hover {
        border-color: #7b5c9a;
        color: #7b5c9a;
    }

    #metricsBtn {
        background: linear-gradient(180deg, #3a2a5a 0%, #2a1a4a 100%);
        border: 2px solid #7b5c9a;
    }

    #metricsBtn:hover {
        background: linear-gradient(180deg, #4a3a6a 0%, #3a2a5a 100%);
        border-color: #9b7cba;
    }
`;
document.head.appendChild(dashboardStyles);
