// ReportExporter - Export reports to various formats

export class ReportExporter {
    constructor() {
        this.templates = {
            session: this.getSessionTemplate(),
            daily: this.getDailyTemplate(),
            weekly: this.getWeeklyTemplate(),
            project: this.getProjectTemplate()
        };
    }

    // Export to JSON
    toJSON(report, pretty = true) {
        return pretty ? JSON.stringify(report, null, 2) : JSON.stringify(report);
    }

    // Export to CSV
    toCSV(report) {
        const rows = [];

        switch (report.type) {
            case 'session_summary':
                rows.push(['Metric', 'Value']);
                rows.push(['Session ID', report.session.id]);
                rows.push(['Start Time', report.session.startTime]);
                rows.push(['End Time', report.session.endTime]);
                rows.push(['Duration', report.session.duration]);
                rows.push(['Total Events', report.metrics.totalEvents]);
                rows.push(['Total Tokens', report.metrics.totalTokens]);
                rows.push(['Estimated Cost', report.metrics.estimatedCost]);
                rows.push([]);
                rows.push(['Tool', 'Count']);
                Object.entries(report.tools.breakdown).forEach(([tool, count]) => {
                    rows.push([tool, count]);
                });
                break;

            case 'daily_report':
                rows.push(['Daily Report', report.date]);
                rows.push(['Metric', 'Value']);
                rows.push(['Total Sessions', report.summary.totalSessions]);
                rows.push(['Total Duration', report.summary.totalDuration]);
                rows.push(['Total Events', report.summary.totalEvents]);
                rows.push(['Total Tokens', report.summary.totalTokens]);
                rows.push(['Total Cost', report.summary.totalCost]);
                rows.push([]);
                rows.push(['Hour', 'Activity']);
                report.hourlyActivity.forEach((count, hour) => {
                    rows.push([`${hour}:00`, count]);
                });
                break;

            case 'weekly_report':
                rows.push(['Weekly Report', `${report.weekStart} to ${report.weekEnd}`]);
                rows.push(['Metric', 'Value']);
                rows.push(['Total Sessions', report.summary.totalSessions]);
                rows.push(['Total Events', report.summary.totalEvents]);
                rows.push(['Total Cost', report.summary.totalCost]);
                rows.push([]);
                rows.push(['Day', 'Sessions', 'Events']);
                report.dailyBreakdown.forEach(day => {
                    rows.push([day.dayName, day.sessions, day.events]);
                });
                break;

            case 'project_report':
                rows.push(['Project Report', report.project]);
                rows.push(['Metric', 'Value']);
                rows.push(['Total Sessions', report.summary.totalSessions]);
                rows.push(['Total Events', report.summary.totalEvents]);
                rows.push(['Total Cost', report.summary.totalCost]);
                rows.push([]);
                rows.push(['Tool', 'Count']);
                Object.entries(report.tools).forEach(([tool, count]) => {
                    rows.push([tool, count]);
                });
                break;
        }

        return rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    }

    // Export to Markdown
    toMarkdown(report) {
        let md = '';

        switch (report.type) {
            case 'session_summary':
                md = this.sessionToMarkdown(report);
                break;
            case 'daily_report':
                md = this.dailyToMarkdown(report);
                break;
            case 'weekly_report':
                md = this.weeklyToMarkdown(report);
                break;
            case 'project_report':
                md = this.projectToMarkdown(report);
                break;
            default:
                md = `# Report\n\n\`\`\`json\n${JSON.stringify(report, null, 2)}\n\`\`\``;
        }

        return md;
    }

    sessionToMarkdown(report) {
        return `# Session Summary

**Session ID:** ${report.session.id}
**Duration:** ${report.session.duration}
**Generated:** ${new Date(report.generatedAt).toLocaleString()}

## Metrics

| Metric | Value |
|--------|-------|
| Total Events | ${report.metrics.totalEvents} |
| Total Tokens | ${report.metrics.totalTokens.toLocaleString()} |
| Input Tokens | ${report.metrics.inputTokens.toLocaleString()} |
| Output Tokens | ${report.metrics.outputTokens.toLocaleString()} |
| Estimated Cost | ${report.metrics.estimatedCost} |
| Events/Minute | ${report.metrics.eventsPerMinute} |

## Tool Usage

| Tool | Count |
|------|-------|
${report.tools.mostUsed.map(t => `| ${t.name} | ${t.count} |`).join('\n')}

## Files

- **Total Files Touched:** ${report.files.totalTouched}
- **Lines Added:** +${report.files.linesChanged.added}
- **Lines Removed:** -${report.files.linesChanged.removed}
- **Net Change:** ${report.files.linesChanged.net > 0 ? '+' : ''}${report.files.linesChanged.net}

### Most Accessed Files

${report.files.mostAccessed.slice(0, 5).map((f, i) => `${i + 1}. \`${f.path}\` (${f.count} accesses)`).join('\n')}

## Achievements

${report.achievements.length > 0
    ? report.achievements.map(a => `- **${a.name}** - Unlocked at ${new Date(a.unlockedAt).toLocaleTimeString()}`).join('\n')
    : '_No achievements unlocked_'}

---
*Report generated by Agent Arcade*
`;
    }

    dailyToMarkdown(report) {
        const peakHour = report.hourlyActivity.indexOf(Math.max(...report.hourlyActivity));

        return `# Daily Report - ${report.date}

**Generated:** ${new Date(report.generatedAt).toLocaleString()}

## Summary

| Metric | Value |
|--------|-------|
| Total Sessions | ${report.summary.totalSessions} |
| Total Duration | ${report.summary.totalDuration} |
| Total Events | ${report.summary.totalEvents} |
| Total Tokens | ${report.summary.totalTokens.toLocaleString()} |
| Total Cost | ${report.summary.totalCost} |

## Hourly Activity

Peak activity: **${peakHour}:00 - ${peakHour + 1}:00** (${report.hourlyActivity[peakHour]} events)

\`\`\`
${this.generateActivityGraph(report.hourlyActivity)}
\`\`\`

## Tool Breakdown

| Tool | Count |
|------|-------|
${Object.entries(report.toolBreakdown)
    .sort((a, b) => b[1] - a[1])
    .map(([tool, count]) => `| ${tool} | ${count} |`)
    .join('\n')}

## Projects

${Object.entries(report.projectBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([project, count]) => `- **${project}**: ${count} events`)
    .join('\n')}

## Highlights

${report.highlights.map(h => `- ${h.message}`).join('\n')}

---
*Report generated by Agent Arcade*
`;
    }

    weeklyToMarkdown(report) {
        return `# Weekly Report

**Week of:** ${report.weekStart} to ${report.weekEnd}
**Generated:** ${new Date(report.generatedAt).toLocaleString()}

## Summary

| Metric | Value |
|--------|-------|
| Total Sessions | ${report.summary.totalSessions} |
| Total Duration | ${report.summary.totalDuration} |
| Total Events | ${report.summary.totalEvents} |
| Total Tokens | ${report.summary.totalTokens.toLocaleString()} |
| Total Cost | ${report.summary.totalCost} |
| Avg Sessions/Day | ${report.summary.averageSessionsPerDay} |
| Avg Events/Day | ${report.summary.averageEventsPerDay} |

## Daily Breakdown

| Day | Sessions | Events |
|-----|----------|--------|
${report.dailyBreakdown.map(d => `| ${d.dayName} (${d.date}) | ${d.sessions} | ${d.events} |`).join('\n')}

## Tool Trends

| Tool | First Half | Second Half | Trend |
|------|------------|-------------|-------|
${Object.entries(report.toolTrends)
    .map(([tool, data]) => `| ${tool} | ${data.first} | ${data.second} | ${data.trend === 'up' ? '📈' : data.trend === 'down' ? '📉' : '➡️'} |`)
    .join('\n')}

## Top Projects

${report.topProjects.map((p, i) => `${i + 1}. **${p.name}** - ${p.count} events`).join('\n')}

## Achievements Unlocked

${report.achievements.length > 0
    ? report.achievements.map(a => `- **${a.name}**: ${a.desc || ''}`).join('\n')
    : '_No new achievements this week_'}

---
*Report generated by Agent Arcade*
`;
    }

    projectToMarkdown(report) {
        return `# Project Report: ${report.project}

**Generated:** ${new Date(report.generatedAt).toLocaleString()}

## Summary

| Metric | Value |
|--------|-------|
| Total Sessions | ${report.summary.totalSessions} |
| Total Events | ${report.summary.totalEvents} |
| Total Tokens | ${report.summary.totalTokens.toLocaleString()} |
| Total Cost | ${report.summary.totalCost} |
| First Activity | ${report.summary.firstActivity ? new Date(report.summary.firstActivity).toLocaleString() : 'N/A'} |
| Last Activity | ${report.summary.lastActivity ? new Date(report.summary.lastActivity).toLocaleString() : 'N/A'} |

## Tool Usage

| Tool | Count |
|------|-------|
${Object.entries(report.tools)
    .sort((a, b) => b[1] - a[1])
    .map(([tool, count]) => `| ${tool} | ${count} |`)
    .join('\n')}

## Files

- **Total Files:** ${report.files.total}
- **Lines Added:** +${report.codeChanges.linesAdded}
- **Lines Removed:** -${report.codeChanges.linesRemoved}
- **Files Modified:** ${report.codeChanges.filesModified}

### Files by Extension

${Object.entries(report.files.byExtension)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([ext, count]) => `- \`.${ext}\`: ${count}`)
    .join('\n')}

### Most Accessed Files

${report.files.mostAccessed.slice(0, 10).map((f, i) => `${i + 1}. \`${f.path}\` (${f.count} accesses)`).join('\n')}

---
*Report generated by Agent Arcade*
`;
    }

    generateActivityGraph(hourlyData) {
        const max = Math.max(...hourlyData);
        const height = 8;
        const lines = [];

        for (let row = height; row >= 0; row--) {
            let line = '';
            for (let hour = 0; hour < 24; hour++) {
                const normalized = hourlyData[hour] / max;
                const barHeight = Math.round(normalized * height);
                line += barHeight >= row ? '█' : ' ';
            }
            lines.push(line);
        }
        lines.push('0   4   8  12  16  20  24');

        return lines.join('\n');
    }

    // Export to HTML
    toHTML(report) {
        const markdown = this.toMarkdown(report);
        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Agent Arcade Report</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            background: #1a1a2e;
            color: #fff;
        }
        h1 { color: #00ffff; }
        h2 { color: #ff8800; border-bottom: 1px solid #333; padding-bottom: 10px; }
        table { border-collapse: collapse; width: 100%; margin: 15px 0; }
        th, td { border: 1px solid #333; padding: 8px; text-align: left; }
        th { background: rgba(0, 255, 255, 0.1); color: #00ffff; }
        code { background: #333; padding: 2px 6px; border-radius: 3px; }
        pre { background: #0a0a14; padding: 15px; border-radius: 8px; overflow-x: auto; }
        hr { border: none; border-top: 1px solid #333; margin: 30px 0; }
        em { color: #888; }
    </style>
</head>
<body>
${this.markdownToHTML(markdown)}
</body>
</html>`;
    }

    markdownToHTML(md) {
        // Simple markdown to HTML conversion
        return md
            .replace(/^### (.+)$/gm, '<h3>$1</h3>')
            .replace(/^## (.+)$/gm, '<h2>$1</h2>')
            .replace(/^# (.+)$/gm, '<h1>$1</h1>')
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/```\n?([\s\S]+?)```/g, '<pre>$1</pre>')
            .replace(/^\|(.+)\|$/gm, (match, content) => {
                const cells = content.split('|').map(c => c.trim());
                const isHeader = cells.every(c => c.match(/^-+$/));
                if (isHeader) return '';
                const tag = match.includes('---') ? 'th' : 'td';
                return '<tr>' + cells.map(c => `<${tag}>${c}</${tag}>`).join('') + '</tr>';
            })
            .replace(/(<tr>[\s\S]+?<\/tr>)+/g, '<table>$&</table>')
            .replace(/^- (.+)$/gm, '<li>$1</li>')
            .replace(/(<li>[\s\S]+?<\/li>)+/g, '<ul>$&</ul>')
            .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
            .replace(/^---$/gm, '<hr>')
            .replace(/\n\n/g, '</p><p>')
            .replace(/^(.+)$/gm, (match) => {
                if (match.startsWith('<')) return match;
                return `<p>${match}</p>`;
            });
    }

    // Download file helper
    downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Export and download
    exportAndDownload(report, format = 'json') {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const baseName = `agent-arcade-${report.type}-${timestamp}`;

        switch (format) {
            case 'json':
                this.downloadFile(this.toJSON(report), `${baseName}.json`, 'application/json');
                break;
            case 'csv':
                this.downloadFile(this.toCSV(report), `${baseName}.csv`, 'text/csv');
                break;
            case 'md':
            case 'markdown':
                this.downloadFile(this.toMarkdown(report), `${baseName}.md`, 'text/markdown');
                break;
            case 'html':
                this.downloadFile(this.toHTML(report), `${baseName}.html`, 'text/html');
                break;
        }
    }

    getSessionTemplate() { return 'session'; }
    getDailyTemplate() { return 'daily'; }
    getWeeklyTemplate() { return 'weekly'; }
    getProjectTemplate() { return 'project'; }
}
