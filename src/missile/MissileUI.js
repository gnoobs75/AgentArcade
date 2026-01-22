// Agent Command - UI Manager with Enhanced Metrics and Tooltips

import { TokenDashboard } from '../ui/components/TokenDashboard.js';
import { GamificationPanel } from '../ui/components/GamificationPanel.js';
import { Timeline } from '../ui/components/Timeline.js';

export class MissileUI {
    constructor(game) {
        this.game = game;
        this.companyList = document.getElementById('company-list');
        this.intelLog = document.getElementById('intel-log');

        this.maxLogEntries = 50;
        this.cities = new Map();

        // Enhanced tracking
        this.companyMetrics = new Map(); // Detailed metrics per repository/codebase

        // Metrics panel visibility
        this.metricsVisible = false;
        this.intelHistory = []; // Full history for tooltips
        this.maxHistory = 200;

        // Global metrics
        this.globalMetrics = {
            totalFiles: new Set(),
            linesAdded: 0,
            linesRemoved: 0,
            toolCounts: {}
        };

        // Token/cost metrics from server
        this.tokenMetrics = {
            totalInputTokens: 0,
            totalOutputTokens: 0,
            totalCacheReadTokens: 0,
            totalTokens: 0,
            totalCostUsd: 0,
            totalDurationMs: 0
        };

        // Prompts tracking
        this.prompts = new Map(); // sessionId -> prompts array
        this.promptFetchInterval = null;

        this.initUI();
        this.createTooltip();
        this.startPromptFetching();
    }

    startPromptFetching() {
        // Fetch prompts every 5 seconds
        this.fetchPrompts();
        this.promptFetchInterval = setInterval(() => this.fetchPrompts(), 5000);
    }

    async fetchPrompts() {
        try {
            const response = await fetch('http://localhost:3001/prompts');
            if (response.ok) {
                const data = await response.json();
                if (data.sessions) {
                    for (const session of data.sessions) {
                        this.prompts.set(session.sessionId, session.prompts || []);
                    }
                }
                // Update display if we have new prompts
                this.updatePromptsDisplay();
            }
        } catch (err) {
            // Server not available, that's ok
        }
    }

    updatePromptsDisplay() {
        // Update the stats bar with prompt count
        const totalPrompts = Array.from(this.prompts.values())
            .reduce((sum, arr) => sum + arr.length, 0);

        const tasksEl = document.getElementById('tasks');
        if (tasksEl && totalPrompts > 0) {
            const currentText = tasksEl.innerHTML;
            if (!currentText.includes('prompts')) {
                tasksEl.innerHTML += ` <span style="color:#ff66ff;font-size:9px">(${totalPrompts} prompts)</span>`;
            }
        }
    }

    initUI() {
        this.companyList.innerHTML = `
            <div class="no-cities">
                <div class="no-cities-icon">📂</div>
                <div>No repositories yet</div>
                <div style="font-size: 9px; color: #555; margin-top: 10px">
                    Repos appear when<br>codebases connect
                </div>
            </div>
        `;

        // Add tooltip to RADAR header
        const radarPanel = document.getElementById('radar-panel');
        const radarHeader = radarPanel?.querySelector('h3');
        if (radarHeader) {
            radarHeader.style.cursor = 'help';
            radarHeader.addEventListener('mouseenter', (e) => this.showRadarTooltip(e));
            radarHeader.addEventListener('mouseleave', () => this.hideTooltip());
        }

        // Setup metrics button
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => this.toggleMetricsPanel());
        }

        // Initialize new UI components
        this.initEnhancedComponents();
    }

    initEnhancedComponents() {
        // Add component styles to page
        const styleEl = document.createElement('style');
        styleEl.textContent = `
            ${TokenDashboard.getStyles()}
            ${GamificationPanel.getStyles()}
            ${Timeline.getStyles()}

            #metrics-row {
                display: flex;
                gap: 15px;
                padding: 15px;
                background: rgba(0, 0, 0, 0.5);
                margin: 10px 0;
            }

            #metrics-row.hidden {
                display: none;
            }

            #token-dashboard-container {
                flex: 1;
                max-width: 350px;
            }

            #timeline-container {
                flex: 2;
            }

            #gamification-container {
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #333;
            }

            #gamification-container.hidden {
                display: none;
            }

            #gamification-container h4 {
                color: #ff00ff;
                font-size: 10px;
                margin-bottom: 10px;
            }

            .panel-section {
                margin-top: 10px;
            }
        `;
        document.head.appendChild(styleEl);

        // Initialize TokenDashboard
        const tokenContainer = document.getElementById('token-dashboard-container');
        if (tokenContainer) {
            this.tokenDashboard = new TokenDashboard(tokenContainer);
        }

        // Initialize Timeline
        const timelineContainer = document.getElementById('timeline-container');
        if (timelineContainer) {
            this.timeline = new Timeline(timelineContainer);
        }

        // Initialize GamificationPanel
        const gamificationContainer = document.getElementById('gamification-panel');
        if (gamificationContainer) {
            this.gamificationPanel = new GamificationPanel(gamificationContainer);
        }

        // Fetch initial game state
        this.fetchGameState();
    }

    async fetchGameState() {
        try {
            const response = await fetch('http://localhost:3001/gamestate');
            if (response.ok) {
                const state = await response.json();

                // Update gamification panel
                if (this.gamificationPanel) {
                    this.gamificationPanel.update({
                        score: state.scoring?.score || 0,
                        highScore: state.scoring?.highScore || 0,
                        combo: state.scoring?.combo || 0,
                        multiplier: state.scoring?.multiplier || 1,
                        streak: state.scoring?.streak || 0,
                        achievements: state.achievements,
                        challenges: state.challenges
                    });
                }

                // Update token dashboard
                if (this.tokenDashboard && state.metrics) {
                    this.tokenDashboard.update({
                        inputTokens: state.metrics.totalInputTokens || 0,
                        outputTokens: state.metrics.totalOutputTokens || 0,
                        cacheReadTokens: state.metrics.totalCacheReadTokens || 0,
                        totalTokens: state.metrics.totalTokens || 0,
                        estimatedCostUsd: state.metrics.totalCostUsd || 0,
                        durationMs: state.metrics.totalDurationMs || 0
                    });
                }
            }
        } catch (e) {
            // Server not available
        }
    }

    toggleMetricsPanel() {
        this.metricsVisible = !this.metricsVisible;

        // Toggle old panel
        const panel = document.getElementById('missile-stats-panel');
        if (panel) {
            panel.style.display = this.metricsVisible ? 'block' : 'none';
        }

        // Toggle new metrics row
        const metricsRow = document.getElementById('metrics-row');
        if (metricsRow) {
            metricsRow.classList.toggle('hidden', !this.metricsVisible);
        }

        // Toggle gamification panel
        const gamificationContainer = document.getElementById('gamification-container');
        if (gamificationContainer) {
            gamificationContainer.classList.toggle('hidden', !this.metricsVisible);
        }

        // Refresh game state when showing
        if (this.metricsVisible) {
            this.fetchGameState();
        }

        // Update button text
        const btn = document.getElementById('metricsBtn');
        if (btn) {
            btn.textContent = this.metricsVisible ? '📊 HIDE METRICS' : '📊 METRICS';
        }
    }

    showRadarTooltip(event) {
        const rect = event.target.getBoundingClientRect();

        // Get active repos count
        const activeRepos = this.cities.size;

        // Build global tools breakdown
        const toolsBreakdown = Object.entries(this.globalMetrics.toolCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([tool, count]) => `${this.getToolIcon(tool)} ${tool}: ${count}`)
            .join('<br>') || 'No tools yet';

        // List all repositories
        const reposList = Array.from(this.cities.keys())
            .map(name => {
                const cm = this.companyMetrics.get(name) || {};
                const status = cm.impacts > 0 ? '🔥' : '✅';
                return `${status} ${name} (${cm.files?.size || 0} files)`;
            })
            .join('<br>') || 'No repositories connected';

        // Total prompts count
        const totalPrompts = Array.from(this.prompts.values())
            .reduce((sum, arr) => sum + arr.length, 0);

        // Recent prompts across all sessions
        const allPrompts = Array.from(this.prompts.values()).flat()
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
            .slice(0, 3);
        const recentPromptsList = allPrompts
            .map(p => `💬 "${p.text.substring(0, 50)}${p.text.length > 50 ? '...' : ''}"`)
            .join('<br>') || 'No prompts yet';

        // Token metrics
        const tokenInfo = this.tokenMetrics.totalTokens > 0 ? `
            <div class="tooltip-section">
                <div class="tooltip-label">TOKEN USAGE</div>
                <div class="tooltip-value">
                    Total: <span style="color:#00ddff">${this.formatNumber(this.tokenMetrics.totalTokens)}</span><br>
                    Input: ${this.formatNumber(this.tokenMetrics.totalInputTokens)} |
                    Output: ${this.formatNumber(this.tokenMetrics.totalOutputTokens)}<br>
                    Cache: ${this.formatNumber(this.tokenMetrics.totalCacheReadTokens)}<br>
                    API Value: <span style="color:#ffdd00">$${this.tokenMetrics.totalCostUsd.toFixed(4)}</span>
                </div>
            </div>
        ` : '';

        const content = `
            <div class="tooltip-header">
                <span class="tooltip-icon">📡</span>
                <span class="tooltip-title">REPOSITORY RADAR</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">GLOBAL STATISTICS</div>
                <div class="tooltip-value">
                    Active Repos: <span style="color:#00ddff">${activeRepos}</span><br>
                    Total Files: <span style="color:#00ff88">${this.globalMetrics.totalFiles.size}</span><br>
                    Lines: <span style="color:#00ff88">+${this.globalMetrics.linesAdded}</span> /
                    <span style="color:#ff6666">-${this.globalMetrics.linesRemoved}</span><br>
                    User Prompts: <span style="color:#ff66ff">${totalPrompts}</span>
                </div>
            </div>
            ${tokenInfo}
            <div class="tooltip-section">
                <div class="tooltip-label">ACTIVE REPOSITORIES</div>
                <div class="tooltip-value" style="font-size:9px">${reposList}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">TOOL USAGE (ALL REPOS)</div>
                <div class="tooltip-value">${toolsBreakdown}</div>
            </div>
            ${totalPrompts > 0 ? `
            <div class="tooltip-section">
                <div class="tooltip-label">RECENT USER PROMPTS</div>
                <div class="tooltip-value" style="font-size:9px">${recentPromptsList}</div>
            </div>
            ` : ''}
        `;

        this.showTooltip(content, rect);
    }

    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.id = 'missile-tooltip';
        this.tooltip.style.cssText = `
            position: fixed;
            display: none;
            background: linear-gradient(180deg, rgba(15, 5, 25, 0.98) 0%, rgba(10, 0, 20, 0.98) 100%);
            border: 3px solid #ff0066;
            border-radius: 12px;
            padding: 18px;
            max-width: 450px;
            z-index: 3000;
            font-family: 'JetBrains Mono', 'Consolas', monospace;
            font-size: 11px;
            color: #fff;
            box-shadow: 0 0 40px rgba(255, 0, 102, 0.5), 0 10px 30px rgba(0, 0, 0, 0.5);
            pointer-events: none;
        `;
        document.body.appendChild(this.tooltip);
    }

    // Track an event with full metrics
    trackEvent(event, status) {
        const project = event.task?.project || event.session?.project || 'Unknown';
        const metrics = event.metrics || {};
        const fileInfo = event.fileInfo || {};

        // Initialize company metrics if needed
        if (!this.companyMetrics.has(project)) {
            this.companyMetrics.set(project, {
                files: new Set(),
                linesAdded: 0,
                linesRemoved: 0,
                toolCounts: {},
                recentEvents: [],
                intercepted: 0,
                impacts: 0
            });
        }

        const cm = this.companyMetrics.get(project);

        // Update metrics
        if (fileInfo.fileName) {
            cm.files.add(fileInfo.fileName);
            this.globalMetrics.totalFiles.add(fileInfo.filePath || fileInfo.fileName);
        }

        cm.linesAdded += metrics.linesAdded || 0;
        cm.linesRemoved += metrics.linesRemoved || 0;
        this.globalMetrics.linesAdded += metrics.linesAdded || 0;
        this.globalMetrics.linesRemoved += metrics.linesRemoved || 0;

        const tool = event.tool || event.task?.tool || 'Unknown';
        cm.toolCounts[tool] = (cm.toolCounts[tool] || 0) + 1;
        this.globalMetrics.toolCounts[tool] = (this.globalMetrics.toolCounts[tool] || 0) + 1;

        if (status === 'intercepted') cm.intercepted++;
        if (status === 'impact') cm.impacts++;

        // Store recent event
        cm.recentEvents.unshift({
            ...event,
            status,
            timestamp: Date.now()
        });
        if (cm.recentEvents.length > 20) cm.recentEvents.pop();

        // Store in global history
        this.intelHistory.unshift({
            ...event,
            status,
            timestamp: Date.now()
        });
        if (this.intelHistory.length > this.maxHistory) this.intelHistory.pop();
    }

    updateStats(stats) {
        const scoreEl = document.getElementById('score');
        const levelEl = document.getElementById('level');
        const tasksEl = document.getElementById('tasks');

        if (scoreEl) {
            const linesInfo = this.globalMetrics.linesAdded > 0
                ? ` <span style="color:#00ff88;font-size:9px">(+${this.globalMetrics.linesAdded}/-${this.globalMetrics.linesRemoved})</span>`
                : '';
            const tokenInfo = this.tokenMetrics.totalTokens > 0
                ? ` | 🎯 ${this.formatNumber(this.tokenMetrics.totalTokens)}`
                : '';
            scoreEl.innerHTML = `<span class="stat-label">INTERCEPTED:</span> ${stats.intercepted}${linesInfo}${tokenInfo}`;
        }
        if (levelEl) {
            const filesInfo = this.globalMetrics.totalFiles.size > 0
                ? ` <span style="color:#00ddff;font-size:9px">(${this.globalMetrics.totalFiles.size} files)</span>`
                : '';
            const tokenInfo = this.tokenMetrics.totalTokens > 0
                ? ` | 🎯 ${this.formatNumber(this.tokenMetrics.totalTokens)}`
                : '';
            levelEl.innerHTML = `<span class="stat-label">REPOS:</span> ${stats.companies}${filesInfo}${tokenInfo}`;
        }
        if (tasksEl) {
            const durationInfo = this.tokenMetrics.totalDurationMs > 0
                ? ` | ⏱️ ${this.formatDuration(this.tokenMetrics.totalDurationMs)}`
                : '';
            tasksEl.innerHTML = `<span class="stat-label">INCOMING:</span> ${stats.incoming}${durationInfo}`;
        }

        // Update the global stats panel
        this.updateGlobalStatsPanel();
    }

    // Update token/cost metrics from server
    updateSessionMetrics(sessionMetrics, globalMetrics) {
        if (globalMetrics) {
            this.tokenMetrics = {
                totalInputTokens: globalMetrics.totalInputTokens || 0,
                totalOutputTokens: globalMetrics.totalOutputTokens || 0,
                totalCacheReadTokens: globalMetrics.totalCacheReadTokens || 0,
                totalTokens: globalMetrics.totalTokens || 0,
                totalCostUsd: globalMetrics.totalCostUsd || 0,
                totalDurationMs: globalMetrics.totalDurationMs || 0
            };
        }
    }

    updateGlobalStatsPanel() {
        let panel = document.getElementById('missile-stats-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'missile-stats-panel';
            panel.className = 'missile-stats-panel';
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

        if (this.tokenMetrics.totalTokens === 0) {
            return;
        }

        // Only update content, don't change visibility (controlled by toggle)
        if (!this.metricsVisible) return;
        panel.innerHTML = `
            <div class="stats-header">📊 SESSION METRICS</div>
            <div class="stats-grid">
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.tokenMetrics.totalInputTokens)}</div>
                    <div class="stat-label">Input</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.tokenMetrics.totalOutputTokens)}</div>
                    <div class="stat-label">Output</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatNumber(this.tokenMetrics.totalCacheReadTokens)}</div>
                    <div class="stat-label">Cache</div>
                </div>
                <div class="stat-box highlight">
                    <div class="stat-value">${this.formatNumber(this.tokenMetrics.totalTokens)}</div>
                    <div class="stat-label">Total</div>
                </div>
                <div class="stat-box cost">
                    <div class="stat-value">$${this.tokenMetrics.totalCostUsd.toFixed(4)}</div>
                    <div class="stat-label">Cost</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.formatDuration(this.tokenMetrics.totalDurationMs)}</div>
                    <div class="stat-label">Time</div>
                </div>
            </div>
        `;
    }

    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    formatDuration(ms) {
        if (ms < 1000) return `${ms}ms`;
        if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
        if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
        return `${(ms / 3600000).toFixed(1)}h`;
    }

    addCity(city) {
        if (this.cities.has(city.name)) {
            this.updateCity(city);
            return;
        }

        this.cities.set(city.name, city);

        const noMsg = this.companyList.querySelector('.no-cities');
        if (noMsg) noMsg.remove();

        const card = document.createElement('div');
        card.className = 'city-card';
        card.id = `city-${this.sanitizeId(city.name)}`;
        card.dataset.cityName = city.name;
        card.style.borderLeftColor = city.color;

        card.innerHTML = this.renderCityCard(city);

        // Add hover events
        card.addEventListener('mouseenter', (e) => this.showCityTooltip(e, city.name));
        card.addEventListener('mouseleave', () => this.hideTooltip());

        this.companyList.appendChild(card);
    }

    renderCityCard(city) {
        const cm = this.companyMetrics.get(city.name) || {};
        const fileCount = cm.files?.size || 0;
        const toolCount = Object.values(cm.toolCounts || {}).reduce((a, b) => a + b, 0);

        return `
            <div class="city-name" style="color: ${city.color}">
                📂 ${city.name}
            </div>
            <div class="city-status">
                <span class="city-health-text">Health: ${city.health}%</span>
            </div>
            <div class="city-metrics">
                <span>📄 ${fileCount}</span>
                <span>🔧 ${toolCount}</span>
                <span style="color:#00ff88">+${cm.linesAdded || 0}</span>/<span style="color:#ff6666">-${cm.linesRemoved || 0}</span>
            </div>
            <div class="city-health">
                <div class="city-health-bar" style="width: ${city.health}%"></div>
            </div>
        `;
    }

    updateCity(city) {
        const card = document.getElementById(`city-${this.sanitizeId(city.name)}`);
        if (!card) return;

        card.innerHTML = this.renderCityCard(city);

        // Re-add hover events
        card.addEventListener('mouseenter', (e) => this.showCityTooltip(e, city.name));
        card.addEventListener('mouseleave', () => this.hideTooltip());

        const healthBar = card.querySelector('.city-health-bar');
        if (healthBar) {
            healthBar.className = 'city-health-bar';
            if (city.health < 50) healthBar.classList.add('warning');
            if (city.health < 25) healthBar.classList.add('critical');
        }

        if (city.health < city.maxHealth) {
            card.classList.add('under-attack');
            setTimeout(() => card.classList.remove('under-attack'), 1000);
        }
    }

    // Refresh all city cards from game state
    refreshAllCities(game) {
        if (!game || !game.cities) return;

        for (const city of game.cities) {
            if (city.company && this.cities.has(city.name)) {
                // Update our local reference
                this.cities.set(city.name, city);
                // Re-render the card
                this.updateCity(city);
            }
        }
    }

    showCityTooltip(event, cityName) {
        const cm = this.companyMetrics.get(cityName) || {};
        const city = this.cities.get(cityName);
        const rect = event.target.getBoundingClientRect();

        // Build tools breakdown
        const toolsBreakdown = Object.entries(cm.toolCounts || {})
            .sort((a, b) => b[1] - a[1])
            .map(([tool, count]) => `${this.getToolIcon(tool)} ${tool}: ${count}`)
            .join('<br>') || 'No tools yet';

        // Build files list
        const filesList = Array.from(cm.files || [])
            .slice(0, 10)
            .map(f => `📄 ${f}`)
            .join('<br>') || 'No files yet';

        const moreFiles = (cm.files?.size || 0) > 10
            ? `<br><span style="color:#666">+${cm.files.size - 10} more...</span>`
            : '';

        // Recent activity
        const recentActivity = (cm.recentEvents || [])
            .slice(0, 5)
            .map(e => {
                const statusIcon = e.status === 'intercepted' ? '💥' : e.status === 'impact' ? '🔥' : '🚀';
                return `${statusIcon} ${e.task?.tool || 'Unknown'} - ${e.task?.details || ''}`;
            })
            .join('<br>') || 'No recent activity';

        // Get prompts for this repository
        const repoPrompts = this.getPromptsForProject(cityName);
        const promptsList = repoPrompts
            .slice(0, 3)
            .map(p => `💬 "${p.text.substring(0, 60)}${p.text.length > 60 ? '...' : ''}"`)
            .join('<br>') || 'No prompts yet';

        const content = `
            <div class="tooltip-header" style="color: ${city?.color || '#fff'}">
                <span class="tooltip-icon">📂</span>
                <span class="tooltip-title">${cityName}</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">CODEBASE STATS</div>
                <div class="tooltip-value">
                    Intercepted: <span style="color:#00ff88">${cm.intercepted || 0}</span> |
                    Impacts: <span style="color:#ff0066">${cm.impacts || 0}</span><br>
                    Lines: <span style="color:#00ff88">+${cm.linesAdded || 0}</span> /
                    <span style="color:#ff6666">-${cm.linesRemoved || 0}</span>
                </div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">FILES TOUCHED (${cm.files?.size || 0})</div>
                <div class="tooltip-value" style="font-size:9px">${filesList}${moreFiles}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">TOOLS USED</div>
                <div class="tooltip-value">${toolsBreakdown}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">RECENT AGENT ACTIVITY</div>
                <div class="tooltip-value" style="font-size:9px">${recentActivity}</div>
            </div>
            ${repoPrompts.length > 0 ? `
            <div class="tooltip-section">
                <div class="tooltip-label">USER PROMPTS (${repoPrompts.length})</div>
                <div class="tooltip-value" style="font-size:9px">${promptsList}</div>
            </div>
            ` : ''}
        `;

        this.showTooltip(content, rect);
    }

    getPromptsForProject(projectName) {
        // Find prompts for sessions associated with this project
        const allPrompts = [];
        for (const [sessionId, prompts] of this.prompts) {
            // Check if this session belongs to the project
            const session = Array.from(this.cities.values())
                .find(c => c.name === projectName);
            if (session) {
                allPrompts.push(...prompts);
            }
        }
        // Also try direct match from companyMetrics
        const cm = this.companyMetrics.get(projectName);
        if (cm?.recentEvents?.[0]?.task?.session) {
            const sessionPrompts = this.prompts.get(cm.recentEvents[0].task.session);
            if (sessionPrompts) {
                return sessionPrompts;
            }
        }
        return allPrompts;
    }

    cityDestroyed(city) {
        const card = document.getElementById(`city-${this.sanitizeId(city.name)}`);
        if (card) {
            card.classList.add('destroyed');
            card.classList.remove('under-attack');
        }
        this.showNotification(`${city.name} DESTROYED!`, 'error');
    }

    logIntel(task, status) {
        // Track the event with full metrics from the task
        const metrics = task?.metrics || {};
        const fileInfo = task?.fileInfo || {};

        // Update token metrics if available
        if (task?.sessionMetrics) {
            this.updateSessionMetrics(task.sessionMetrics, task.globalMetrics);

            // Update token dashboard
            if (this.tokenDashboard) {
                this.tokenDashboard.update({
                    inputTokens: task.sessionMetrics.inputTokens || 0,
                    outputTokens: task.sessionMetrics.outputTokens || 0,
                    cacheReadTokens: task.sessionMetrics.cacheReadTokens || 0,
                    totalTokens: task.sessionMetrics.totalTokens || 0,
                    estimatedCostUsd: task.sessionMetrics.estimatedCostUsd || 0,
                    durationMs: task.sessionMetrics.durationMs || 0
                });
            }
        }

        // Add to timeline
        if (this.timeline) {
            this.timeline.addEvent({
                tool: task?.tool,
                task: task,
                status: status,
                timestamp: Date.now()
            });
        }

        // Track the event with full metrics
        this.trackEvent({ task, metrics, fileInfo, tool_input: task?.tool_input, tool_response: task?.tool_response }, status);

        // Refresh gamification periodically (every 10 events)
        if (this.intelHistory.length % 10 === 0) {
            this.fetchGameState();
        }

        const entry = document.createElement('div');
        entry.className = `intel-entry ${status}`;
        entry.dataset.taskId = task?.id || Date.now();

        const icon = this.getStatusIcon(status);
        const toolIcon = this.getToolIcon(task?.tool);
        const name = task?.name || task?.tool || 'Unknown';
        const project = task?.project || 'Unknown';
        const details = task?.details || '';
        const time = new Date().toLocaleTimeString();

        let statusText = status === 'intercepted' ? 'INTERCEPTED'
            : status === 'impact' ? 'IMPACT!'
            : 'INCOMING';

        entry.innerHTML = `
            <div>
                <span class="intel-icon">${icon}</span>
                <span class="intel-icon">${toolIcon}</span>
                ${name}
            </div>
            ${details ? `<div class="intel-details">${details}</div>` : ''}
            <div class="intel-meta">
                [${project}] - ${statusText}
            </div>
            <div class="intel-time">${time}</div>
        `;

        // Add hover/click events
        entry.addEventListener('mouseenter', (e) => this.showIntelTooltip(e, task, status));
        entry.addEventListener('mouseleave', () => this.hideTooltip());
        entry.addEventListener('click', () => this.showIntelDetail(task, status));

        this.intelLog.insertBefore(entry, this.intelLog.firstChild);

        while (this.intelLog.children.length > this.maxLogEntries) {
            this.intelLog.removeChild(this.intelLog.lastChild);
        }
    }

    showIntelTooltip(event, task, status) {
        const rect = event.target.getBoundingClientRect();
        const fileInfo = task?.fileInfo || {};
        const metrics = task?.metrics || {};

        let inputPreview = '';
        if (task?.tool_input) {
            const input = task.tool_input;
            if (input.file_path) inputPreview = `File: ${input.file_path}`;
            else if (input.pattern) inputPreview = `Pattern: ${input.pattern}`;
            else if (input.command) inputPreview = `Command: ${input.command}`;
            else if (input.content) inputPreview = `Content: ${input.content.substring(0, 100)}...`;
        }

        const content = `
            <div class="tooltip-header">
                <span class="tooltip-icon">${this.getToolIcon(task?.tool)}</span>
                <span class="tooltip-title">${task?.name || task?.tool || 'Unknown'}</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">PROJECT</div>
                <div class="tooltip-value">${task?.project || 'Unknown'}</div>
            </div>
            ${fileInfo.fileName ? `
            <div class="tooltip-section">
                <div class="tooltip-label">FILE</div>
                <div class="tooltip-value" style="font-size:9px">${fileInfo.filePath || fileInfo.fileName}</div>
            </div>
            ` : ''}
            ${inputPreview ? `
            <div class="tooltip-section">
                <div class="tooltip-label">INPUT</div>
                <div class="tooltip-code">${inputPreview}</div>
            </div>
            ` : ''}
            ${(metrics.linesAdded || metrics.linesRemoved) ? `
            <div class="tooltip-section">
                <div class="tooltip-label">CHANGES</div>
                <div class="tooltip-value">
                    <span style="color:#00ff88">+${metrics.linesAdded || 0} lines</span> /
                    <span style="color:#ff6666">-${metrics.linesRemoved || 0} lines</span>
                </div>
            </div>
            ` : ''}
            <div class="tooltip-section">
                <div class="tooltip-label">STATUS</div>
                <div class="tooltip-value" style="color:${status === 'intercepted' ? '#00ff88' : status === 'impact' ? '#ff0066' : '#ffff00'}">
                    ${status.toUpperCase()}
                </div>
            </div>
        `;

        this.showTooltip(content, rect);
    }

    showIntelDetail(task, status) {
        // Create modal with full details
        const modal = document.createElement('div');
        modal.className = 'intel-modal';
        modal.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: linear-gradient(180deg, rgba(15, 5, 25, 0.98) 0%, rgba(10, 0, 20, 0.98) 100%);
            border: 3px solid #ff0066;
            border-radius: 15px;
            padding: 25px;
            max-width: 600px;
            max-height: 80vh;
            overflow-y: auto;
            z-index: 4000;
            font-family: 'JetBrains Mono', monospace;
            color: #fff;
            box-shadow: 0 0 60px rgba(255, 0, 102, 0.6);
        `;

        const inputJson = task?.tool_input ? JSON.stringify(task.tool_input, null, 2) : 'N/A';
        const outputJson = task?.tool_response ? JSON.stringify(task.tool_response, null, 2) : 'N/A';

        modal.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
                <h3 style="font-family:'Press Start 2P',monospace;font-size:12px;color:#ff0066">
                    ${this.getToolIcon(task?.tool)} ${task?.name || task?.tool || 'Unknown'}
                </h3>
                <button class="close-modal" style="background:none;border:2px solid #666;color:#fff;padding:5px 10px;cursor:pointer;border-radius:5px">
                    CLOSE
                </button>
            </div>
            <div style="margin-bottom:15px">
                <div style="color:#888;font-size:10px;margin-bottom:5px">PROJECT</div>
                <div style="color:#00ddff">${task?.project || 'Unknown'}</div>
            </div>
            <div style="margin-bottom:15px">
                <div style="color:#888;font-size:10px;margin-bottom:5px">INPUT</div>
                <pre style="background:#000;padding:10px;border-radius:5px;font-size:9px;overflow-x:auto;max-height:200px;color:#00ff88">${inputJson}</pre>
            </div>
            <div style="margin-bottom:15px">
                <div style="color:#888;font-size:10px;margin-bottom:5px">OUTPUT</div>
                <pre style="background:#000;padding:10px;border-radius:5px;font-size:9px;overflow-x:auto;max-height:200px;color:#ffff00">${outputJson}</pre>
            </div>
        `;

        // Backdrop
        const backdrop = document.createElement('div');
        backdrop.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.7);
            z-index: 3999;
        `;

        backdrop.addEventListener('click', () => {
            backdrop.remove();
            modal.remove();
        });

        modal.querySelector('.close-modal').addEventListener('click', () => {
            backdrop.remove();
            modal.remove();
        });

        document.body.appendChild(backdrop);
        document.body.appendChild(modal);
    }

    showTooltip(content, rect) {
        this.tooltip.innerHTML = content;
        this.tooltip.style.display = 'block';

        const tooltipRect = this.tooltip.getBoundingClientRect();
        let left = rect.right + 15;
        let top = rect.top;

        if (left + tooltipRect.width > window.innerWidth) {
            left = rect.left - tooltipRect.width - 15;
        }
        if (top + tooltipRect.height > window.innerHeight) {
            top = window.innerHeight - tooltipRect.height - 15;
        }

        this.tooltip.style.left = `${left}px`;
        this.tooltip.style.top = `${Math.max(10, top)}px`;
    }

    hideTooltip() {
        this.tooltip.style.display = 'none';
    }

    getStatusIcon(status) {
        return { intercepted: '💥', impact: '🔥', incoming: '🚀' }[status] || '📋';
    }

    getToolIcon(tool) {
        const icons = {
            'Read': '📄', 'Write': '✍️', 'Edit': '✏️', 'Grep': '🔍', 'Glob': '📁',
            'Bash': '💻', 'Task': '🤖', 'WebFetch': '🌐', 'WebSearch': '🔎',
            'TodoWrite': '📋', 'AskUserQuestion': '❓', 'NotebookEdit': '📓', 'LS': '📂'
        };
        return icons[tool] || '📋';
    }

    showMessage(message, duration = 3000) {
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.95); padding: 25px 50px;
            border: 3px solid #ff0066; border-radius: 10px;
            font-family: 'Press Start 2P', monospace; font-size: 14px;
            color: #fff; z-index: 1000; text-align: center;
            box-shadow: 0 0 40px rgba(255, 0, 102, 0.5);
        `;
        overlay.textContent = message;
        document.body.appendChild(overlay);
        setTimeout(() => {
            overlay.style.opacity = '0';
            overlay.style.transition = 'opacity 0.3s';
            setTimeout(() => overlay.remove(), 300);
        }, duration);
    }

    showNotification(text, type = 'info') {
        const colors = { info: '#00ddff', success: '#00ff88', warning: '#ffff00', error: '#ff0066' };
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed; top: 20px; right: 300px;
            background: rgba(0, 0, 0, 0.9); padding: 12px 20px;
            border-left: 4px solid ${colors[type]};
            font-family: 'JetBrains Mono', monospace; font-size: 11px;
            color: ${colors[type]}; z-index: 1001;
            animation: slideIn 0.3s ease; max-width: 300px;
        `;
        notification.textContent = text;
        document.body.appendChild(notification);
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transition = 'opacity 0.3s';
            setTimeout(() => notification.remove(), 300);
        }, 2500);
    }

    sanitizeId(name) {
        return name.replace(/[^a-zA-Z0-9]/g, '-');
    }
}

// Add styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }

    .city-metrics {
        display: flex;
        gap: 10px;
        font-size: 8px;
        color: #888;
        margin: 6px 0;
    }

    .intel-details {
        font-size: 8px;
        color: #666;
        margin-top: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .intel-meta {
        font-size: 8px;
        color: #666;
        margin-top: 3px;
    }

    .intel-entry {
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .intel-entry:hover {
        background: rgba(255, 255, 255, 0.1) !important;
        transform: translateX(4px);
    }

    .tooltip-header {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 14px;
        padding-bottom: 10px;
        border-bottom: 2px solid #ff0066;
    }

    .tooltip-icon { font-size: 20px; }
    .tooltip-title { font-size: 13px; font-weight: 700; color: #ff0066; }

    .tooltip-section { margin-bottom: 12px; }

    .tooltip-label {
        color: #888;
        font-size: 9px;
        margin-bottom: 4px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .tooltip-value { color: #fff; font-size: 10px; }

    .tooltip-code {
        background: rgba(0, 0, 0, 0.5);
        padding: 8px;
        border-radius: 5px;
        font-size: 9px;
        color: #00ff88;
        max-height: 100px;
        overflow-y: auto;
        word-break: break-all;
    }

    /* Global stats panel */
    .missile-stats-panel {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: linear-gradient(180deg, rgba(15, 5, 25, 0.95) 0%, rgba(10, 0, 20, 0.95) 100%);
        border: 2px solid #ff0066;
        border-radius: 12px;
        padding: 16px;
        min-width: 280px;
        z-index: 1000;
        box-shadow: 0 0 30px rgba(255, 0, 102, 0.5);
        font-family: 'JetBrains Mono', 'Consolas', monospace;
    }

    .missile-stats-panel .stats-header {
        font-size: 12px;
        font-weight: 700;
        color: #ff0066;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 1px solid #660033;
    }

    .missile-stats-panel .stats-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
    }

    .missile-stats-panel .stat-box {
        background: rgba(0, 0, 0, 0.4);
        border-radius: 8px;
        padding: 10px;
        text-align: center;
    }

    .missile-stats-panel .stat-box.highlight {
        background: rgba(255, 0, 102, 0.15);
        border: 1px solid rgba(255, 0, 102, 0.3);
    }

    .missile-stats-panel .stat-box.cost {
        background: rgba(255, 221, 0, 0.15);
        border: 1px solid rgba(255, 221, 0, 0.3);
    }

    .missile-stats-panel .stat-box .stat-value {
        font-size: 14px;
        font-weight: 700;
        color: #fff;
        margin-bottom: 4px;
    }

    .missile-stats-panel .stat-box .stat-label {
        font-size: 8px;
        color: #888;
        text-transform: uppercase;
    }

    .missile-stats-panel .stat-box.highlight .stat-value {
        color: #ff0066;
    }

    .missile-stats-panel .stat-box.cost .stat-value {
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
        border-color: #ff0066;
        color: #ff0066;
    }

    .missile-stats-panel {
        position: relative;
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
document.head.appendChild(style);
