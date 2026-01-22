// TeamDashboard - Team stats, leaderboards, and comparison views

export class TeamDashboard {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            maxLeaderboardEntries: 10,
            refreshInterval: 30000, // 30 seconds
            ...options
        };

        // Team members: Map<userId, UserStats>
        this.members = new Map();

        // Teams: Map<teamId, TeamInfo>
        this.teams = new Map();

        this.currentView = 'leaderboard'; // 'leaderboard', 'team', 'comparison'
        this.selectedMetric = 'score'; // 'score', 'tasks', 'efficiency', 'streak'

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.setupEventListeners();
        this.render();
    }

    createHTML() {
        return `
            <div class="team-dashboard">
                <div class="team-header">
                    <span class="team-title">TEAM DASHBOARD</span>
                    <div class="team-controls">
                        <select class="view-select">
                            <option value="leaderboard">Leaderboard</option>
                            <option value="team">Team Stats</option>
                            <option value="comparison">Comparison</option>
                        </select>
                        <select class="metric-select">
                            <option value="score">Score</option>
                            <option value="tasks">Tasks</option>
                            <option value="efficiency">Efficiency</option>
                            <option value="streak">Streak</option>
                        </select>
                    </div>
                </div>

                <div class="team-stats-bar">
                    <div class="stat-item">
                        <span class="stat-value" id="total-members">0</span>
                        <span class="stat-label">Members</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-value" id="total-team-score">0</span>
                        <span class="stat-label">Team Score</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-value" id="total-team-tasks">0</span>
                        <span class="stat-label">Tasks</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-value" id="avg-efficiency">0%</span>
                        <span class="stat-label">Avg Efficiency</span>
                    </div>
                </div>

                <div class="team-content">
                    <div class="leaderboard-view"></div>
                    <div class="team-view hidden"></div>
                    <div class="comparison-view hidden"></div>
                </div>

                <div class="team-footer">
                    <span class="last-updated">Last updated: --</span>
                    <button class="refresh-btn">Refresh</button>
                </div>
            </div>
        `;
    }

    setupEventListeners() {
        // View select
        this.container.querySelector('.view-select').addEventListener('change', (e) => {
            this.currentView = e.target.value;
            this.render();
        });

        // Metric select
        this.container.querySelector('.metric-select').addEventListener('change', (e) => {
            this.selectedMetric = e.target.value;
            this.render();
        });

        // Refresh button
        this.container.querySelector('.refresh-btn').addEventListener('click', () => {
            this.refresh();
        });
    }

    // Add or update a team member
    addMember(userId, stats) {
        const existing = this.members.get(userId) || {
            userId,
            name: stats.name || userId,
            avatar: stats.avatar || this.generateAvatar(userId),
            score: 0,
            tasks: 0,
            efficiency: 0,
            streak: 0,
            achievements: [],
            lastActive: Date.now(),
            history: []
        };

        this.members.set(userId, {
            ...existing,
            ...stats,
            lastActive: Date.now()
        });

        this.render();
    }

    // Update member score
    updateMemberScore(userId, scoreDelta, taskData = {}) {
        const member = this.members.get(userId);
        if (!member) return;

        member.score += scoreDelta;
        member.tasks++;
        member.lastActive = Date.now();

        // Track history for trend calculation
        member.history.push({
            timestamp: Date.now(),
            score: scoreDelta,
            task: taskData
        });

        // Keep last 100 entries
        if (member.history.length > 100) {
            member.history.shift();
        }

        // Calculate efficiency (tasks per minute over last hour)
        const hourAgo = Date.now() - 3600000;
        const recentTasks = member.history.filter(h => h.timestamp > hourAgo).length;
        member.efficiency = Math.round((recentTasks / 60) * 100);

        this.render();
    }

    // Set team info
    setTeam(teamId, teamInfo) {
        this.teams.set(teamId, {
            id: teamId,
            name: teamInfo.name,
            members: teamInfo.members || [],
            color: teamInfo.color || '#00ffff',
            ...teamInfo
        });
        this.render();
    }

    // Get leaderboard data
    getLeaderboard(metric = this.selectedMetric, limit = this.options.maxLeaderboardEntries) {
        return Array.from(this.members.values())
            .sort((a, b) => b[metric] - a[metric])
            .slice(0, limit);
    }

    render() {
        this.updateStatsBar();

        const leaderboardView = this.container.querySelector('.leaderboard-view');
        const teamView = this.container.querySelector('.team-view');
        const comparisonView = this.container.querySelector('.comparison-view');

        leaderboardView.classList.toggle('hidden', this.currentView !== 'leaderboard');
        teamView.classList.toggle('hidden', this.currentView !== 'team');
        comparisonView.classList.toggle('hidden', this.currentView !== 'comparison');

        switch (this.currentView) {
            case 'leaderboard':
                this.renderLeaderboard(leaderboardView);
                break;
            case 'team':
                this.renderTeamView(teamView);
                break;
            case 'comparison':
                this.renderComparison(comparisonView);
                break;
        }

        this.updateLastUpdated();
    }

    updateStatsBar() {
        const members = Array.from(this.members.values());

        document.getElementById('total-members').textContent = members.length;
        document.getElementById('total-team-score').textContent =
            this.formatNumber(members.reduce((sum, m) => sum + m.score, 0));
        document.getElementById('total-team-tasks').textContent =
            this.formatNumber(members.reduce((sum, m) => sum + m.tasks, 0));

        const avgEfficiency = members.length > 0
            ? Math.round(members.reduce((sum, m) => sum + m.efficiency, 0) / members.length)
            : 0;
        document.getElementById('avg-efficiency').textContent = `${avgEfficiency}%`;
    }

    renderLeaderboard(container) {
        const leaderboard = this.getLeaderboard();

        if (leaderboard.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">👥</div>
                    <div class="empty-text">No team members yet</div>
                    <div class="empty-hint">Members appear as they use Claude Code</div>
                </div>
            `;
            return;
        }

        const metricLabels = {
            score: 'Score',
            tasks: 'Tasks',
            efficiency: 'Efficiency',
            streak: 'Streak'
        };

        container.innerHTML = `
            <div class="leaderboard">
                <div class="leaderboard-header">
                    <span class="rank-col">#</span>
                    <span class="member-col">Member</span>
                    <span class="score-col">${metricLabels[this.selectedMetric]}</span>
                    <span class="trend-col">Trend</span>
                </div>
                ${leaderboard.map((member, index) => this.renderLeaderboardEntry(member, index + 1)).join('')}
            </div>
        `;
    }

    renderLeaderboardEntry(member, rank) {
        const metricValue = member[this.selectedMetric];
        const displayValue = this.selectedMetric === 'efficiency'
            ? `${metricValue}%`
            : this.formatNumber(metricValue);

        const rankClass = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
        const rankIcon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;

        const trend = this.calculateTrend(member);
        const trendIcon = trend > 0 ? '📈' : trend < 0 ? '📉' : '➡️';
        const trendClass = trend > 0 ? 'up' : trend < 0 ? 'down' : 'neutral';

        const isActive = Date.now() - member.lastActive < 300000; // 5 minutes

        return `
            <div class="leaderboard-entry ${rankClass}">
                <span class="rank-col">${rankIcon}</span>
                <span class="member-col">
                    <span class="member-avatar">${member.avatar}</span>
                    <span class="member-name">${member.name}</span>
                    ${isActive ? '<span class="active-indicator">●</span>' : ''}
                </span>
                <span class="score-col">${displayValue}</span>
                <span class="trend-col ${trendClass}">${trendIcon}</span>
            </div>
        `;
    }

    renderTeamView(container) {
        const teams = Array.from(this.teams.values());

        if (teams.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🏢</div>
                    <div class="empty-text">No teams configured</div>
                    <div class="empty-hint">Teams can be set up for multi-user environments</div>
                </div>
            `;
            return;
        }

        container.innerHTML = teams.map(team => `
            <div class="team-card" style="border-color: ${team.color}">
                <div class="team-card-header">
                    <span class="team-name" style="color: ${team.color}">${team.name}</span>
                    <span class="team-member-count">${team.members.length} members</span>
                </div>
                <div class="team-card-stats">
                    <div class="team-stat">
                        <span class="stat-value">${this.getTeamScore(team)}</span>
                        <span class="stat-label">Score</span>
                    </div>
                    <div class="team-stat">
                        <span class="stat-value">${this.getTeamTasks(team)}</span>
                        <span class="stat-label">Tasks</span>
                    </div>
                </div>
                <div class="team-members-preview">
                    ${team.members.slice(0, 5).map(m => {
                        const member = this.members.get(m);
                        return member ? `<span class="member-avatar small">${member.avatar}</span>` : '';
                    }).join('')}
                    ${team.members.length > 5 ? `<span class="more-members">+${team.members.length - 5}</span>` : ''}
                </div>
            </div>
        `).join('');
    }

    renderComparison(container) {
        const topMembers = this.getLeaderboard('score', 5);

        if (topMembers.length < 2) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📊</div>
                    <div class="empty-text">Need more members for comparison</div>
                </div>
            `;
            return;
        }

        const maxScore = Math.max(...topMembers.map(m => m.score));
        const maxTasks = Math.max(...topMembers.map(m => m.tasks));

        container.innerHTML = `
            <div class="comparison-chart">
                <div class="chart-title">Top 5 Comparison</div>
                <div class="bar-chart">
                    ${topMembers.map(member => `
                        <div class="bar-group">
                            <div class="bar-label">${member.avatar} ${member.name}</div>
                            <div class="bars">
                                <div class="bar score-bar"
                                    style="width: ${(member.score / maxScore) * 100}%"
                                    title="Score: ${member.score}">
                                </div>
                                <div class="bar tasks-bar"
                                    style="width: ${(member.tasks / maxTasks) * 100}%"
                                    title="Tasks: ${member.tasks}">
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="chart-legend">
                    <span class="legend-item"><span class="legend-color score"></span> Score</span>
                    <span class="legend-item"><span class="legend-color tasks"></span> Tasks</span>
                </div>
            </div>
        `;
    }

    calculateTrend(member) {
        if (!member.history || member.history.length < 2) return 0;

        const recent = member.history.slice(-10);
        const older = member.history.slice(-20, -10);

        const recentAvg = recent.reduce((sum, h) => sum + h.score, 0) / recent.length;
        const olderAvg = older.length > 0
            ? older.reduce((sum, h) => sum + h.score, 0) / older.length
            : recentAvg;

        return recentAvg - olderAvg;
    }

    getTeamScore(team) {
        return team.members.reduce((sum, memberId) => {
            const member = this.members.get(memberId);
            return sum + (member?.score || 0);
        }, 0);
    }

    getTeamTasks(team) {
        return team.members.reduce((sum, memberId) => {
            const member = this.members.get(memberId);
            return sum + (member?.tasks || 0);
        }, 0);
    }

    generateAvatar(userId) {
        const avatars = ['👨‍💻', '👩‍💻', '🧑‍💻', '👨‍🔬', '👩‍🔬', '🤖', '👾', '🦊', '🐱', '🐰'];
        const hash = userId.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
        return avatars[hash % avatars.length];
    }

    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    updateLastUpdated() {
        const el = this.container.querySelector('.last-updated');
        el.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
    }

    async refresh() {
        // Fetch latest data from server
        try {
            const response = await fetch('http://localhost:3001/team');
            if (response.ok) {
                const data = await response.json();
                if (data.members) {
                    for (const [id, stats] of Object.entries(data.members)) {
                        this.addMember(id, stats);
                    }
                }
                if (data.teams) {
                    for (const [id, info] of Object.entries(data.teams)) {
                        this.setTeam(id, info);
                    }
                }
            }
        } catch (e) {
            // Server not available
        }
        this.render();
    }

    static getStyles() {
        return `
            .team-dashboard {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #44ff88;
                border-radius: 8px;
                padding: 12px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 10px;
                color: #fff;
            }

            .team-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 12px;
            }

            .team-title {
                color: #44ff88;
                font-size: 11px;
                font-weight: bold;
            }

            .team-controls {
                display: flex;
                gap: 8px;
            }

            .team-controls select {
                background: #222;
                border: 1px solid #444;
                color: #fff;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 9px;
            }

            .team-stats-bar {
                display: flex;
                justify-content: space-around;
                padding: 10px;
                background: rgba(68, 255, 136, 0.1);
                border-radius: 6px;
                margin-bottom: 12px;
            }

            .stat-item {
                text-align: center;
            }

            .stat-item .stat-value {
                display: block;
                font-size: 16px;
                font-weight: bold;
                color: #44ff88;
            }

            .stat-item .stat-label {
                font-size: 8px;
                color: #888;
                text-transform: uppercase;
            }

            .team-content {
                min-height: 200px;
            }

            .leaderboard {
                background: rgba(0, 0, 0, 0.4);
                border-radius: 6px;
                overflow: hidden;
            }

            .leaderboard-header {
                display: flex;
                padding: 8px 12px;
                background: rgba(68, 255, 136, 0.1);
                border-bottom: 1px solid #333;
                font-size: 8px;
                text-transform: uppercase;
                color: #888;
            }

            .leaderboard-entry {
                display: flex;
                padding: 10px 12px;
                border-bottom: 1px solid #222;
                align-items: center;
                transition: background 0.2s;
            }

            .leaderboard-entry:hover {
                background: rgba(255, 255, 255, 0.05);
            }

            .leaderboard-entry.gold {
                background: rgba(255, 215, 0, 0.1);
            }

            .leaderboard-entry.silver {
                background: rgba(192, 192, 192, 0.1);
            }

            .leaderboard-entry.bronze {
                background: rgba(205, 127, 50, 0.1);
            }

            .rank-col { width: 40px; text-align: center; }
            .member-col { flex: 1; display: flex; align-items: center; gap: 8px; }
            .score-col { width: 80px; text-align: right; font-weight: bold; }
            .trend-col { width: 40px; text-align: center; }

            .member-avatar {
                font-size: 16px;
            }

            .member-avatar.small {
                font-size: 12px;
            }

            .member-name {
                color: #fff;
            }

            .active-indicator {
                color: #44ff88;
                font-size: 8px;
            }

            .trend-col.up { color: #44ff88; }
            .trend-col.down { color: #ff4444; }
            .trend-col.neutral { color: #888; }

            .empty-state {
                text-align: center;
                padding: 40px;
            }

            .empty-icon {
                font-size: 40px;
                margin-bottom: 10px;
            }

            .empty-text {
                color: #888;
                margin-bottom: 5px;
            }

            .empty-hint {
                color: #555;
                font-size: 9px;
            }

            .team-card {
                background: rgba(0, 0, 0, 0.4);
                border: 2px solid;
                border-radius: 8px;
                padding: 12px;
                margin-bottom: 10px;
            }

            .team-card-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
            }

            .team-name {
                font-size: 12px;
                font-weight: bold;
            }

            .team-member-count {
                color: #888;
                font-size: 9px;
            }

            .team-card-stats {
                display: flex;
                gap: 20px;
                margin-bottom: 10px;
            }

            .team-stat .stat-value {
                font-size: 14px;
                font-weight: bold;
            }

            .team-stat .stat-label {
                font-size: 8px;
                color: #888;
            }

            .team-members-preview {
                display: flex;
                gap: 4px;
                align-items: center;
            }

            .more-members {
                background: #333;
                padding: 2px 6px;
                border-radius: 10px;
                font-size: 8px;
                color: #888;
            }

            .comparison-chart {
                background: rgba(0, 0, 0, 0.4);
                border-radius: 8px;
                padding: 15px;
            }

            .chart-title {
                color: #888;
                font-size: 10px;
                margin-bottom: 15px;
                text-transform: uppercase;
            }

            .bar-group {
                margin-bottom: 12px;
            }

            .bar-label {
                font-size: 9px;
                margin-bottom: 4px;
            }

            .bars {
                display: flex;
                flex-direction: column;
                gap: 2px;
            }

            .bar {
                height: 12px;
                border-radius: 2px;
                transition: width 0.5s ease;
            }

            .score-bar {
                background: linear-gradient(90deg, #44ff88, #88ff44);
            }

            .tasks-bar {
                background: linear-gradient(90deg, #4488ff, #44ffff);
            }

            .chart-legend {
                display: flex;
                gap: 20px;
                margin-top: 15px;
                padding-top: 10px;
                border-top: 1px solid #333;
            }

            .legend-item {
                display: flex;
                align-items: center;
                gap: 6px;
                color: #888;
                font-size: 9px;
            }

            .legend-color {
                width: 12px;
                height: 12px;
                border-radius: 2px;
            }

            .legend-color.score {
                background: linear-gradient(90deg, #44ff88, #88ff44);
            }

            .legend-color.tasks {
                background: linear-gradient(90deg, #4488ff, #44ffff);
            }

            .team-footer {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-top: 12px;
                padding-top: 10px;
                border-top: 1px solid #333;
            }

            .last-updated {
                color: #555;
                font-size: 8px;
            }

            .refresh-btn {
                background: #333;
                border: 1px solid #555;
                color: #aaa;
                padding: 4px 12px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 8px;
            }

            .refresh-btn:hover {
                background: #444;
                color: #fff;
            }

            .hidden {
                display: none;
            }
        `;
    }
}
