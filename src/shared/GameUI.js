// GameUI - Shared UI manager base class for all Agent Arcade games
// Provides consistent telemetry display, repository tracking, and tooltips

import { TokenDashboard } from '../ui/components/TokenDashboard.js';
import { GamificationPanel } from '../ui/components/GamificationPanel.js';
import { Timeline } from '../ui/components/Timeline.js';

export class GameUI {
    constructor(game, options = {}) {
        this.game = game;
        this.options = {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'default', // 'default', 'scifi', 'retro', 'neon'
            ...options
        };

        // Repository/project tracking
        this.repositories = new Map();
        this.repositoryMetrics = new Map();

        // Global metrics
        this.globalMetrics = {
            totalFiles: new Set(),
            linesAdded: 0,
            linesRemoved: 0,
            toolCounts: {},
            errorCount: 0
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

        // Event history
        this.eventHistory = [];
        this.maxHistory = 200;

        // Prompts tracking
        this.prompts = new Map();
        this.promptFetchInterval = null;

        // UI state
        this.metricsVisible = false;

        // Components
        this.tokenDashboard = null;
        this.gamificationPanel = null;
        this.timeline = null;
        this.tooltip = null;

        // Theme colors
        this.themeColors = this.getThemeColors(this.options.theme);

        this.init();
    }

    getThemeColors(theme) {
        const themes = {
            default: {
                primary: '#00ffff',
                secondary: '#ff0066',
                accent: '#00ff88',
                warning: '#ffff00',
                error: '#ff4444',
                background: 'rgba(0, 0, 0, 0.9)',
                border: '#00ffff'
            },
            scifi: {
                primary: '#00ddff',
                secondary: '#ff6600',
                accent: '#00ff88',
                warning: '#ffaa00',
                error: '#ff0044',
                background: 'rgba(0, 10, 20, 0.95)',
                border: '#0088ff'
            },
            retro: {
                primary: '#00ff00',
                secondary: '#ff00ff',
                accent: '#ffff00',
                warning: '#ff8800',
                error: '#ff0000',
                background: 'rgba(0, 0, 0, 0.95)',
                border: '#00ff00'
            },
            neon: {
                primary: '#ff00ff',
                secondary: '#00ffff',
                accent: '#ffff00',
                warning: '#ff8800',
                error: '#ff0044',
                background: 'rgba(10, 0, 20, 0.95)',
                border: '#ff00ff'
            }
        };
        return themes[theme] || themes.default;
    }

    init() {
        this.injectStyles();
        this.createTooltip();
        this.initComponents();
        this.setupEventListeners();
        this.startPromptFetching();
        this.fetchGameState();
    }

    injectStyles() {
        if (document.getElementById('game-ui-styles')) return;

        const styleEl = document.createElement('style');
        styleEl.id = 'game-ui-styles';
        styleEl.textContent = `
            ${TokenDashboard.getStyles()}
            ${GamificationPanel.getStyles()}
            ${Timeline.getStyles()}

            .game-ui-metrics-row {
                display: flex;
                gap: 15px;
                padding: 15px;
                background: ${this.themeColors.background};
                margin: 10px 0;
                border: 1px solid ${this.themeColors.border}33;
                border-radius: 8px;
            }

            .game-ui-metrics-row.hidden {
                display: none;
            }

            .game-ui-token-container {
                flex: 1;
                max-width: 350px;
            }

            .game-ui-timeline-container {
                flex: 2;
            }

            .game-ui-gamification-container {
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #333;
            }

            .game-ui-gamification-container.hidden {
                display: none;
            }

            /* Repository cards */
            .repo-card {
                background: rgba(0, 0, 0, 0.6);
                border-left: 3px solid ${this.themeColors.primary};
                padding: 12px;
                margin-bottom: 8px;
                border-radius: 0 8px 8px 0;
                transition: all 0.2s ease;
                cursor: pointer;
            }

            .repo-card:hover {
                background: rgba(255, 255, 255, 0.1);
                transform: translateX(4px);
            }

            .repo-card.warning {
                border-left-color: ${this.themeColors.warning};
            }

            .repo-card.critical {
                border-left-color: ${this.themeColors.error};
            }

            .repo-name {
                font-size: 11px;
                font-weight: bold;
                margin-bottom: 6px;
            }

            .repo-metrics {
                display: flex;
                gap: 10px;
                font-size: 9px;
                color: #888;
            }

            .repo-health-bar {
                height: 3px;
                background: #333;
                border-radius: 2px;
                margin-top: 8px;
                overflow: hidden;
            }

            .repo-health-fill {
                height: 100%;
                background: ${this.themeColors.accent};
                transition: width 0.3s ease;
            }

            .repo-health-fill.warning {
                background: ${this.themeColors.warning};
            }

            .repo-health-fill.critical {
                background: ${this.themeColors.error};
            }

            /* Tooltip styles */
            .game-ui-tooltip {
                position: fixed;
                display: none;
                background: linear-gradient(180deg, rgba(15, 5, 25, 0.98) 0%, rgba(10, 0, 20, 0.98) 100%);
                border: 3px solid ${this.themeColors.secondary};
                border-radius: 12px;
                padding: 18px;
                max-width: 450px;
                z-index: 3000;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 11px;
                color: #fff;
                box-shadow: 0 0 40px ${this.themeColors.secondary}80, 0 10px 30px rgba(0, 0, 0, 0.5);
                pointer-events: none;
            }

            .tooltip-header {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 14px;
                padding-bottom: 10px;
                border-bottom: 2px solid ${this.themeColors.secondary};
            }

            .tooltip-icon { font-size: 20px; }
            .tooltip-title { font-size: 13px; font-weight: 700; color: ${this.themeColors.secondary}; }

            .tooltip-section { margin-bottom: 12px; }

            .tooltip-label {
                color: #888;
                font-size: 9px;
                margin-bottom: 4px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }

            .tooltip-value { color: #fff; font-size: 10px; line-height: 1.5; }

            .tooltip-code {
                background: rgba(0, 0, 0, 0.5);
                padding: 8px;
                border-radius: 5px;
                font-size: 9px;
                color: ${this.themeColors.accent};
                max-height: 100px;
                overflow-y: auto;
                word-break: break-all;
            }

            /* Event log styles */
            .event-entry {
                padding: 8px 12px;
                border-left: 3px solid ${this.themeColors.primary};
                margin-bottom: 4px;
                background: rgba(0, 0, 0, 0.4);
                cursor: pointer;
                transition: all 0.2s ease;
                font-size: 10px;
            }

            .event-entry:hover {
                background: rgba(255, 255, 255, 0.1);
                transform: translateX(4px);
            }

            .event-entry.success {
                border-left-color: ${this.themeColors.accent};
            }

            .event-entry.error {
                border-left-color: ${this.themeColors.error};
            }

            .event-entry.warning {
                border-left-color: ${this.themeColors.warning};
            }

            .event-meta {
                font-size: 8px;
                color: #666;
                margin-top: 4px;
            }

            /* Notification styles */
            .game-ui-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: ${this.themeColors.background};
                padding: 12px 20px;
                border-left: 4px solid ${this.themeColors.primary};
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: ${this.themeColors.primary};
                z-index: 1001;
                animation: slideIn 0.3s ease;
                max-width: 300px;
            }

            @keyframes slideIn {
                from { transform: translateX(100px); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }

            /* Stats panel */
            .game-ui-stats-panel {
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: ${this.themeColors.background};
                border: 2px solid ${this.themeColors.secondary};
                border-radius: 12px;
                padding: 16px;
                min-width: 280px;
                z-index: 1000;
                box-shadow: 0 0 30px ${this.themeColors.secondary}80;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
            }

            .stats-header {
                font-size: 12px;
                font-weight: 700;
                color: ${this.themeColors.secondary};
                margin-bottom: 12px;
                padding-bottom: 8px;
                border-bottom: 1px solid ${this.themeColors.secondary}33;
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
                background: ${this.themeColors.secondary}20;
                border: 1px solid ${this.themeColors.secondary}40;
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
                color: ${this.themeColors.secondary};
            }
        `;
        document.head.appendChild(styleEl);
    }

    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'game-ui-tooltip';
        document.body.appendChild(this.tooltip);
    }

    initComponents() {
        // Initialize TokenDashboard if container exists
        const tokenContainer = document.getElementById('token-dashboard-container') ||
                              document.getElementById('game-ui-token-container');
        if (tokenContainer && this.options.showTokenDashboard) {
            this.tokenDashboard = new TokenDashboard(tokenContainer);
        }

        // Initialize Timeline if container exists
        const timelineContainer = document.getElementById('timeline-container') ||
                                  document.getElementById('game-ui-timeline-container');
        if (timelineContainer && this.options.showTimeline) {
            this.timeline = new Timeline(timelineContainer);
        }

        // Initialize GamificationPanel if container exists
        const gamificationContainer = document.getElementById('gamification-panel') ||
                                      document.getElementById('game-ui-gamification-container');
        if (gamificationContainer && this.options.showGamification) {
            this.gamificationPanel = new GamificationPanel(gamificationContainer);
        }
    }

    setupEventListeners() {
        // Listen to game events
        if (this.game) {
            this.game.on('taskQueued', (task) => this.onTaskQueued(task));
            this.game.on('companyRegistered', (data) => this.addRepository(data));
            this.game.on('celebration', (data) => this.onCelebration(data));
            this.game.on('newError', (count) => this.onNewError(count));
        }

        // Setup metrics toggle button if exists
        const metricsBtn = document.getElementById('metricsBtn');
        if (metricsBtn) {
            metricsBtn.addEventListener('click', () => this.toggleMetrics());
        }
    }

    startPromptFetching() {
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
            }
        } catch (err) {
            // Server not available
        }
    }

    async fetchGameState() {
        try {
            const response = await fetch('http://localhost:3001/gamestate');
            if (response.ok) {
                const state = await response.json();

                // Update gamification panel
                if (this.gamificationPanel && state.scoring) {
                    this.gamificationPanel.update({
                        score: state.scoring.score || 0,
                        highScore: state.scoring.highScore || 0,
                        combo: state.scoring.combo || 0,
                        multiplier: state.scoring.multiplier || 1,
                        streak: state.scoring.streak || 0,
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

    // Handle incoming task
    onTaskQueued(task) {
        const project = task.project || 'Unknown';
        const tool = task.tool || 'Unknown';

        // Update repository metrics
        this.updateRepositoryMetrics(project, task);

        // Update global metrics
        this.globalMetrics.toolCounts[tool] = (this.globalMetrics.toolCounts[tool] || 0) + 1;

        // Add to timeline
        if (this.timeline) {
            this.timeline.addEvent({
                tool: tool,
                task: task,
                status: 'incoming',
                timestamp: Date.now()
            });
        }

        // Store in history
        this.eventHistory.unshift({
            task,
            status: 'incoming',
            timestamp: Date.now()
        });
        if (this.eventHistory.length > this.maxHistory) {
            this.eventHistory.pop();
        }
    }

    updateRepositoryMetrics(project, task) {
        if (!this.repositoryMetrics.has(project)) {
            this.repositoryMetrics.set(project, {
                files: new Set(),
                linesAdded: 0,
                linesRemoved: 0,
                toolCounts: {},
                taskCount: 0,
                errorCount: 0,
                recentEvents: []
            });
        }

        const rm = this.repositoryMetrics.get(project);
        rm.taskCount++;

        const tool = task.tool || 'Unknown';
        rm.toolCounts[tool] = (rm.toolCounts[tool] || 0) + 1;

        // Track file if available
        const filePath = task.eventData?.tool_input?.file_path ||
                        task.eventData?.tool_input?.path;
        if (filePath) {
            const fileName = filePath.split(/[/\\]/).pop();
            rm.files.add(fileName);
            this.globalMetrics.totalFiles.add(filePath);
        }

        // Track metrics if available
        const metrics = task.eventData?.metrics || {};
        if (metrics.linesAdded) {
            rm.linesAdded += metrics.linesAdded;
            this.globalMetrics.linesAdded += metrics.linesAdded;
        }
        if (metrics.linesRemoved) {
            rm.linesRemoved += metrics.linesRemoved;
            this.globalMetrics.linesRemoved += metrics.linesRemoved;
        }

        // Store recent event
        rm.recentEvents.unshift({
            tool,
            timestamp: Date.now(),
            task
        });
        if (rm.recentEvents.length > 20) rm.recentEvents.pop();

        // Update repository card if displayed
        this.updateRepositoryCard(project);
    }

    addRepository(data) {
        const { name, color } = data.city || data;
        this.repositories.set(name, { name, color, health: 100 });
        this.createRepositoryCard(name, color);
    }

    createRepositoryCard(name, color) {
        const container = document.getElementById('company-list') ||
                         document.getElementById('repository-list');
        if (!container) return;

        // Remove "no repos" message if exists
        const noMsg = container.querySelector('.no-repos, .no-cities');
        if (noMsg) noMsg.remove();

        const card = document.createElement('div');
        card.className = 'repo-card';
        card.id = `repo-${this.sanitizeId(name)}`;
        card.style.borderLeftColor = color;
        card.innerHTML = this.renderRepositoryCard(name, color);

        card.addEventListener('mouseenter', (e) => this.showRepositoryTooltip(e, name));
        card.addEventListener('mouseleave', () => this.hideTooltip());

        container.appendChild(card);
    }

    renderRepositoryCard(name, color) {
        const rm = this.repositoryMetrics.get(name) || {};
        const repo = this.repositories.get(name) || { health: 100 };
        const health = repo.health || 100;

        const healthClass = health < 25 ? 'critical' : health < 50 ? 'warning' : '';

        return `
            <div class="repo-name" style="color: ${color}">
                <span style="margin-right: 8px">📂</span>${name}
            </div>
            <div class="repo-metrics">
                <span>📄 ${rm.files?.size || 0}</span>
                <span>🔧 ${rm.taskCount || 0}</span>
                <span style="color:${this.themeColors.accent}">+${rm.linesAdded || 0}</span>/<span style="color:${this.themeColors.error}">-${rm.linesRemoved || 0}</span>
            </div>
            <div class="repo-health-bar">
                <div class="repo-health-fill ${healthClass}" style="width: ${health}%"></div>
            </div>
        `;
    }

    updateRepositoryCard(name) {
        const card = document.getElementById(`repo-${this.sanitizeId(name)}`);
        if (!card) return;

        const repo = this.repositories.get(name);
        const color = repo?.color || this.themeColors.primary;
        card.innerHTML = this.renderRepositoryCard(name, color);
    }

    showRepositoryTooltip(event, repoName) {
        const rm = this.repositoryMetrics.get(repoName) || {};
        const repo = this.repositories.get(repoName) || {};
        const rect = event.target.getBoundingClientRect();

        // Build tools breakdown
        const toolsBreakdown = Object.entries(rm.toolCounts || {})
            .sort((a, b) => b[1] - a[1])
            .map(([tool, count]) => `${this.getToolIcon(tool)} ${tool}: ${count}`)
            .join('<br>') || 'No tools yet';

        // Build files list
        const filesList = Array.from(rm.files || [])
            .slice(0, 10)
            .map(f => `📄 ${f}`)
            .join('<br>') || 'No files yet';

        const moreFiles = (rm.files?.size || 0) > 10
            ? `<br><span style="color:#666">+${rm.files.size - 10} more...</span>`
            : '';

        // Recent activity
        const recentActivity = (rm.recentEvents || [])
            .slice(0, 5)
            .map(e => `${this.getToolIcon(e.tool)} ${e.tool}`)
            .join('<br>') || 'No recent activity';

        const content = `
            <div class="tooltip-header" style="color: ${repo.color || '#fff'}">
                <span class="tooltip-icon">📂</span>
                <span class="tooltip-title">${repoName}</span>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">REPOSITORY STATS</div>
                <div class="tooltip-value">
                    Tasks: <span style="color:${this.themeColors.primary}">${rm.taskCount || 0}</span><br>
                    Lines: <span style="color:${this.themeColors.accent}">+${rm.linesAdded || 0}</span> /
                    <span style="color:${this.themeColors.error}">-${rm.linesRemoved || 0}</span>
                </div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">FILES TOUCHED (${rm.files?.size || 0})</div>
                <div class="tooltip-value" style="font-size:9px">${filesList}${moreFiles}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">TOOLS USED</div>
                <div class="tooltip-value">${toolsBreakdown}</div>
            </div>
            <div class="tooltip-section">
                <div class="tooltip-label">RECENT ACTIVITY</div>
                <div class="tooltip-value" style="font-size:9px">${recentActivity}</div>
            </div>
        `;

        this.showTooltip(content, rect);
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

    // Update session metrics from server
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

            // Update token dashboard
            if (this.tokenDashboard) {
                this.tokenDashboard.update({
                    inputTokens: this.tokenMetrics.totalInputTokens,
                    outputTokens: this.tokenMetrics.totalOutputTokens,
                    cacheReadTokens: this.tokenMetrics.totalCacheReadTokens,
                    totalTokens: this.tokenMetrics.totalTokens,
                    estimatedCostUsd: this.tokenMetrics.totalCostUsd,
                    durationMs: this.tokenMetrics.totalDurationMs
                });
            }
        }
    }

    // Log an event
    logEvent(task, status) {
        this.trackEvent(task, status);

        if (this.timeline) {
            this.timeline.addEvent({
                tool: task?.tool,
                task: task,
                status: status,
                timestamp: Date.now()
            });
        }

        // Refresh gamification periodically
        if (this.eventHistory.length % 10 === 0) {
            this.fetchGameState();
        }
    }

    trackEvent(task, status) {
        const project = task?.project || 'Unknown';
        const metrics = task?.metrics || {};

        // Update repository metrics
        if (!this.repositoryMetrics.has(project)) {
            this.repositoryMetrics.set(project, {
                files: new Set(),
                linesAdded: 0,
                linesRemoved: 0,
                toolCounts: {},
                taskCount: 0,
                completed: 0,
                failed: 0
            });
        }

        const rm = this.repositoryMetrics.get(project);

        if (status === 'completed' || status === 'intercepted' || status === 'success') {
            rm.completed = (rm.completed || 0) + 1;
        } else if (status === 'failed' || status === 'impact' || status === 'error') {
            rm.failed = (rm.failed || 0) + 1;
        }

        // Store in history
        this.eventHistory.unshift({
            task,
            status,
            timestamp: Date.now()
        });
        if (this.eventHistory.length > this.maxHistory) {
            this.eventHistory.pop();
        }
    }

    onCelebration(data) {
        if (this.gamificationPanel && data.type === 'achievement') {
            this.gamificationPanel.showNotification('achievement', data.data);
        } else if (this.gamificationPanel && data.type === 'challenge') {
            this.gamificationPanel.showNotification('challenge', data.data);
        }
    }

    onNewError(count) {
        this.globalMetrics.errorCount += count;
        this.showNotification(`${count} new error${count > 1 ? 's' : ''} detected`, 'error');
    }

    toggleMetrics() {
        this.metricsVisible = !this.metricsVisible;

        const metricsRow = document.getElementById('metrics-row') ||
                          document.getElementById('game-ui-metrics-row');
        if (metricsRow) {
            metricsRow.classList.toggle('hidden', !this.metricsVisible);
        }

        const gamificationContainer = document.getElementById('gamification-container') ||
                                      document.getElementById('game-ui-gamification-container');
        if (gamificationContainer) {
            gamificationContainer.classList.toggle('hidden', !this.metricsVisible);
        }

        if (this.metricsVisible) {
            this.fetchGameState();
        }

        const btn = document.getElementById('metricsBtn');
        if (btn) {
            btn.textContent = this.metricsVisible ? '📊 HIDE' : '📊 METRICS';
        }
    }

    // Show notification
    showNotification(text, type = 'info') {
        const colors = {
            info: this.themeColors.primary,
            success: this.themeColors.accent,
            warning: this.themeColors.warning,
            error: this.themeColors.error
        };

        const notification = document.createElement('div');
        notification.className = 'game-ui-notification';
        notification.style.borderLeftColor = colors[type];
        notification.style.color = colors[type];
        notification.textContent = text;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transition = 'opacity 0.3s';
            setTimeout(() => notification.remove(), 300);
        }, 2500);
    }

    // Utility methods
    getToolIcon(tool) {
        const icons = {
            'Read': '📄', 'Write': '✍️', 'Edit': '✏️', 'Grep': '🔍', 'Glob': '📁',
            'Bash': '💻', 'Task': '🤖', 'WebFetch': '🌐', 'WebSearch': '🔎',
            'TodoWrite': '📋', 'AskUserQuestion': '❓', 'NotebookEdit': '📓', 'LS': '📂'
        };
        return icons[tool] || '📋';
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

    sanitizeId(name) {
        return name.replace(/[^a-zA-Z0-9]/g, '-');
    }

    destroy() {
        if (this.promptFetchInterval) {
            clearInterval(this.promptFetchInterval);
        }
        if (this.tooltip) {
            this.tooltip.remove();
        }
    }
}
