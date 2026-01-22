// ReportGenerator - Generate various reports from session data

export class ReportGenerator {
    constructor(options = {}) {
        this.options = {
            dateFormat: 'en-US',
            currency: 'USD',
            ...options
        };
    }

    // Generate a session summary report
    generateSessionSummary(sessionData) {
        const {
            sessionId,
            startTime,
            endTime,
            events = [],
            metrics = {},
            achievements = [],
            challenges = []
        } = sessionData;

        const duration = endTime - startTime;
        const toolCounts = this.countTools(events);
        const fileStats = this.analyzeFiles(events);
        const timelineData = this.buildTimeline(events);

        return {
            type: 'session_summary',
            generatedAt: Date.now(),
            session: {
                id: sessionId,
                startTime: new Date(startTime).toISOString(),
                endTime: new Date(endTime).toISOString(),
                duration: this.formatDuration(duration)
            },
            metrics: {
                totalEvents: events.length,
                totalTokens: metrics.totalTokens || 0,
                inputTokens: metrics.inputTokens || 0,
                outputTokens: metrics.outputTokens || 0,
                cacheReadTokens: metrics.cacheReadTokens || 0,
                estimatedCost: this.formatCurrency(metrics.estimatedCostUsd || 0),
                eventsPerMinute: (events.length / (duration / 60000)).toFixed(2)
            },
            tools: {
                breakdown: toolCounts,
                mostUsed: this.getTopItems(toolCounts, 5),
                leastUsed: this.getBottomItems(toolCounts, 3)
            },
            files: {
                totalTouched: fileStats.totalFiles,
                byExtension: fileStats.byExtension,
                mostAccessed: fileStats.mostAccessed,
                linesChanged: {
                    added: fileStats.linesAdded,
                    removed: fileStats.linesRemoved,
                    net: fileStats.linesAdded - fileStats.linesRemoved
                }
            },
            timeline: timelineData,
            achievements: achievements.map(a => ({
                name: a.name,
                unlockedAt: a.unlockedAt
            })),
            challenges: challenges.map(c => ({
                name: c.name,
                completed: c.completed,
                progress: c.progress
            }))
        };
    }

    // Generate a daily report
    generateDailyReport(sessions, date = new Date()) {
        const dayStart = new Date(date);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(date);
        dayEnd.setHours(23, 59, 59, 999);

        const daySessions = sessions.filter(s => {
            const sessionDate = new Date(s.startTime);
            return sessionDate >= dayStart && sessionDate <= dayEnd;
        });

        const allEvents = daySessions.flatMap(s => s.events || []);
        const totalMetrics = this.aggregateMetrics(daySessions);

        return {
            type: 'daily_report',
            generatedAt: Date.now(),
            date: date.toISOString().split('T')[0],
            summary: {
                totalSessions: daySessions.length,
                totalDuration: this.formatDuration(totalMetrics.totalDuration),
                totalEvents: allEvents.length,
                totalTokens: totalMetrics.totalTokens,
                totalCost: this.formatCurrency(totalMetrics.totalCost)
            },
            hourlyActivity: this.buildHourlyActivity(allEvents),
            toolBreakdown: this.countTools(allEvents),
            projectBreakdown: this.countProjects(allEvents),
            highlights: this.generateHighlights(daySessions, allEvents),
            sessions: daySessions.map(s => ({
                id: s.sessionId,
                startTime: s.startTime,
                duration: s.endTime - s.startTime,
                eventCount: (s.events || []).length
            }))
        };
    }

    // Generate a weekly report
    generateWeeklyReport(sessions, weekStart = new Date()) {
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);

        const weekSessions = sessions.filter(s => {
            const sessionDate = new Date(s.startTime);
            return sessionDate >= weekStart && sessionDate < weekEnd;
        });

        const dailyBreakdown = [];
        for (let i = 0; i < 7; i++) {
            const day = new Date(weekStart);
            day.setDate(day.getDate() + i);
            const dayReport = this.generateDailyReport(weekSessions, day);
            dailyBreakdown.push({
                date: day.toISOString().split('T')[0],
                dayName: day.toLocaleDateString('en-US', { weekday: 'short' }),
                sessions: dayReport.summary.totalSessions,
                events: dayReport.summary.totalEvents,
                tokens: dayReport.toolBreakdown ? Object.values(dayReport.toolBreakdown).reduce((a, b) => a + b, 0) : 0
            });
        }

        const allEvents = weekSessions.flatMap(s => s.events || []);
        const totalMetrics = this.aggregateMetrics(weekSessions);

        return {
            type: 'weekly_report',
            generatedAt: Date.now(),
            weekStart: weekStart.toISOString().split('T')[0],
            weekEnd: weekEnd.toISOString().split('T')[0],
            summary: {
                totalSessions: weekSessions.length,
                totalDuration: this.formatDuration(totalMetrics.totalDuration),
                totalEvents: allEvents.length,
                totalTokens: totalMetrics.totalTokens,
                totalCost: this.formatCurrency(totalMetrics.totalCost),
                averageSessionsPerDay: (weekSessions.length / 7).toFixed(1),
                averageEventsPerDay: (allEvents.length / 7).toFixed(0)
            },
            dailyBreakdown,
            toolTrends: this.analyzeTrends(weekSessions),
            topProjects: this.getTopProjects(allEvents, 5),
            achievements: this.aggregateAchievements(weekSessions)
        };
    }

    // Generate a project-specific report
    generateProjectReport(sessions, projectName) {
        const projectSessions = sessions.filter(s =>
            (s.events || []).some(e => e.project === projectName || e.task?.project === projectName)
        );

        const projectEvents = projectSessions.flatMap(s =>
            (s.events || []).filter(e => e.project === projectName || e.task?.project === projectName)
        );

        const fileStats = this.analyzeFiles(projectEvents);
        const totalMetrics = this.aggregateMetrics(projectSessions);

        return {
            type: 'project_report',
            generatedAt: Date.now(),
            project: projectName,
            summary: {
                totalSessions: projectSessions.length,
                totalEvents: projectEvents.length,
                totalTokens: totalMetrics.totalTokens,
                totalCost: this.formatCurrency(totalMetrics.totalCost),
                firstActivity: projectEvents[0]?.timestamp,
                lastActivity: projectEvents[projectEvents.length - 1]?.timestamp
            },
            tools: this.countTools(projectEvents),
            files: {
                total: fileStats.totalFiles,
                byExtension: fileStats.byExtension,
                mostAccessed: fileStats.mostAccessed
            },
            activityTimeline: this.buildTimeline(projectEvents),
            codeChanges: {
                linesAdded: fileStats.linesAdded,
                linesRemoved: fileStats.linesRemoved,
                filesModified: fileStats.filesModified
            }
        };
    }

    // Helper methods
    countTools(events) {
        const counts = {};
        events.forEach(e => {
            const tool = e.tool || e.task?.tool || 'Unknown';
            counts[tool] = (counts[tool] || 0) + 1;
        });
        return counts;
    }

    countProjects(events) {
        const counts = {};
        events.forEach(e => {
            const project = e.project || e.task?.project || 'Unknown';
            counts[project] = (counts[project] || 0) + 1;
        });
        return counts;
    }

    analyzeFiles(events) {
        const files = new Map();
        let linesAdded = 0;
        let linesRemoved = 0;
        const extensions = {};
        const filesModified = new Set();

        events.forEach(e => {
            const filePath = e.fileInfo?.filePath || e.tool_input?.file_path;
            if (filePath) {
                const current = files.get(filePath) || { count: 0 };
                current.count++;
                files.set(filePath, current);
                filesModified.add(filePath);

                // Track extension
                const ext = filePath.split('.').pop().toLowerCase();
                extensions[ext] = (extensions[ext] || 0) + 1;
            }

            // Track line changes
            if (e.metrics) {
                linesAdded += e.metrics.linesAdded || 0;
                linesRemoved += e.metrics.linesRemoved || 0;
            }
        });

        const sortedFiles = Array.from(files.entries())
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 10)
            .map(([path, data]) => ({ path, count: data.count }));

        return {
            totalFiles: files.size,
            byExtension: extensions,
            mostAccessed: sortedFiles,
            linesAdded,
            linesRemoved,
            filesModified: filesModified.size
        };
    }

    buildTimeline(events) {
        const buckets = {};
        events.forEach(e => {
            const timestamp = e.timestamp || Date.now();
            const bucket = Math.floor(timestamp / 60000) * 60000; // 1-minute buckets
            if (!buckets[bucket]) {
                buckets[bucket] = { count: 0, tools: {} };
            }
            buckets[bucket].count++;
            const tool = e.tool || e.task?.tool || 'Unknown';
            buckets[bucket].tools[tool] = (buckets[bucket].tools[tool] || 0) + 1;
        });

        return Object.entries(buckets)
            .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            .map(([time, data]) => ({
                time: parseInt(time),
                ...data
            }));
    }

    buildHourlyActivity(events) {
        const hours = Array(24).fill(0);
        events.forEach(e => {
            const hour = new Date(e.timestamp || Date.now()).getHours();
            hours[hour]++;
        });
        return hours;
    }

    aggregateMetrics(sessions) {
        return sessions.reduce((acc, s) => {
            acc.totalDuration += (s.endTime || Date.now()) - (s.startTime || Date.now());
            acc.totalTokens += s.metrics?.totalTokens || 0;
            acc.totalCost += s.metrics?.estimatedCostUsd || 0;
            return acc;
        }, { totalDuration: 0, totalTokens: 0, totalCost: 0 });
    }

    aggregateAchievements(sessions) {
        const achievements = new Map();
        sessions.forEach(s => {
            (s.achievements || []).forEach(a => {
                if (!achievements.has(a.id)) {
                    achievements.set(a.id, a);
                }
            });
        });
        return Array.from(achievements.values());
    }

    analyzeTrends(sessions) {
        // Compare first half vs second half of period
        const mid = Math.floor(sessions.length / 2);
        const firstHalf = sessions.slice(0, mid);
        const secondHalf = sessions.slice(mid);

        const firstTools = this.countTools(firstHalf.flatMap(s => s.events || []));
        const secondTools = this.countTools(secondHalf.flatMap(s => s.events || []));

        const trends = {};
        const allTools = new Set([...Object.keys(firstTools), ...Object.keys(secondTools)]);

        allTools.forEach(tool => {
            const first = firstTools[tool] || 0;
            const second = secondTools[tool] || 0;
            trends[tool] = {
                first,
                second,
                change: second - first,
                trend: second > first ? 'up' : second < first ? 'down' : 'stable'
            };
        });

        return trends;
    }

    getTopProjects(events, limit = 5) {
        const counts = this.countProjects(events);
        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit)
            .map(([name, count]) => ({ name, count }));
    }

    generateHighlights(sessions, events) {
        const highlights = [];

        // Most productive hour
        const hourly = this.buildHourlyActivity(events);
        const peakHour = hourly.indexOf(Math.max(...hourly));
        if (hourly[peakHour] > 0) {
            highlights.push({
                type: 'peak_hour',
                message: `Most productive hour: ${peakHour}:00 - ${peakHour + 1}:00`,
                value: hourly[peakHour]
            });
        }

        // Most used tool
        const tools = this.countTools(events);
        const topTool = Object.entries(tools).sort((a, b) => b[1] - a[1])[0];
        if (topTool) {
            highlights.push({
                type: 'top_tool',
                message: `Most used tool: ${topTool[0]}`,
                value: topTool[1]
            });
        }

        // Longest session
        const longestSession = sessions.reduce((max, s) => {
            const duration = (s.endTime || Date.now()) - (s.startTime || Date.now());
            return duration > max.duration ? { session: s, duration } : max;
        }, { session: null, duration: 0 });

        if (longestSession.session) {
            highlights.push({
                type: 'longest_session',
                message: `Longest session: ${this.formatDuration(longestSession.duration)}`,
                value: longestSession.duration
            });
        }

        return highlights;
    }

    getTopItems(obj, limit) {
        return Object.entries(obj)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit)
            .map(([name, count]) => ({ name, count }));
    }

    getBottomItems(obj, limit) {
        return Object.entries(obj)
            .sort((a, b) => a[1] - b[1])
            .slice(0, limit)
            .map(([name, count]) => ({ name, count }));
    }

    formatDuration(ms) {
        if (ms < 1000) return `${ms}ms`;
        if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
        if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
        const hours = Math.floor(ms / 3600000);
        const mins = Math.floor((ms % 3600000) / 60000);
        return `${hours}h ${mins}m`;
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat(this.options.dateFormat, {
            style: 'currency',
            currency: this.options.currency
        }).format(amount);
    }
}
