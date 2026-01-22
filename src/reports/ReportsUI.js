// ReportsUI - User interface for generating and viewing reports

import { ReportGenerator } from './ReportGenerator.js';
import { ReportExporter } from './ReportExporter.js';

export class ReportsUI {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            serverUrl: 'http://localhost:3001',
            ...options
        };

        this.generator = new ReportGenerator();
        this.exporter = new ReportExporter();

        this.currentReport = null;
        this.sessions = [];

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.setupEventListeners();
        this.fetchSessions();
    }

    createHTML() {
        return `
            <div class="reports-ui">
                <div class="reports-header">
                    <span class="reports-title">REPORTS</span>
                    <button class="refresh-btn">Refresh Data</button>
                </div>

                <div class="reports-content">
                    <div class="reports-sidebar">
                        <div class="report-types">
                            <h4>Generate Report</h4>
                            <button class="report-type-btn" data-type="session">
                                📊 Session Summary
                            </button>
                            <button class="report-type-btn" data-type="daily">
                                📅 Daily Report
                            </button>
                            <button class="report-type-btn" data-type="weekly">
                                📆 Weekly Report
                            </button>
                            <button class="report-type-btn" data-type="project">
                                📂 Project Report
                            </button>
                        </div>

                        <div class="report-options">
                            <h4>Options</h4>
                            <div class="option-group">
                                <label>Date Range</label>
                                <select class="date-range-select">
                                    <option value="today">Today</option>
                                    <option value="yesterday">Yesterday</option>
                                    <option value="week">This Week</option>
                                    <option value="month">This Month</option>
                                    <option value="custom">Custom...</option>
                                </select>
                            </div>
                            <div class="option-group">
                                <label>Project</label>
                                <select class="project-select">
                                    <option value="">All Projects</option>
                                </select>
                            </div>
                            <div class="option-group custom-range hidden">
                                <label>Start Date</label>
                                <input type="date" class="start-date">
                                <label>End Date</label>
                                <input type="date" class="end-date">
                            </div>
                        </div>

                        <div class="export-options">
                            <h4>Export</h4>
                            <div class="export-buttons">
                                <button class="export-btn" data-format="json">JSON</button>
                                <button class="export-btn" data-format="csv">CSV</button>
                                <button class="export-btn" data-format="md">Markdown</button>
                                <button class="export-btn" data-format="html">HTML</button>
                            </div>
                        </div>
                    </div>

                    <div class="reports-main">
                        <div class="report-preview" id="reportPreview">
                            <div class="no-report">
                                <div class="no-report-icon">📋</div>
                                <div class="no-report-text">Select a report type to generate</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="reports-footer">
                    <span class="session-count">0 sessions loaded</span>
                    <span class="last-refresh">Last refresh: --</span>
                </div>
            </div>
        `;
    }

    setupEventListeners() {
        // Report type buttons
        this.container.querySelectorAll('.report-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.container.querySelectorAll('.report-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.generateReport(btn.dataset.type);
            });
        });

        // Date range select
        this.container.querySelector('.date-range-select').addEventListener('change', (e) => {
            const customRange = this.container.querySelector('.custom-range');
            customRange.classList.toggle('hidden', e.target.value !== 'custom');
        });

        // Export buttons
        this.container.querySelectorAll('.export-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.currentReport) {
                    this.exporter.exportAndDownload(this.currentReport, btn.dataset.format);
                }
            });
        });

        // Refresh button
        this.container.querySelector('.refresh-btn').addEventListener('click', () => {
            this.fetchSessions();
        });
    }

    async fetchSessions() {
        try {
            const response = await fetch(`${this.options.serverUrl}/sessions`);
            if (response.ok) {
                const data = await response.json();
                this.sessions = data.sessions || [];
                this.updateProjectSelect();
                this.updateFooter();
            }
        } catch (e) {
            console.error('Failed to fetch sessions:', e);
        }
    }

    updateProjectSelect() {
        const select = this.container.querySelector('.project-select');
        const projects = new Set();

        this.sessions.forEach(s => {
            (s.events || []).forEach(e => {
                const project = e.project || e.task?.project;
                if (project) projects.add(project);
            });
        });

        select.innerHTML = '<option value="">All Projects</option>' +
            Array.from(projects).map(p => `<option value="${p}">${p}</option>`).join('');
    }

    updateFooter() {
        this.container.querySelector('.session-count').textContent = `${this.sessions.length} sessions loaded`;
        this.container.querySelector('.last-refresh').textContent = `Last refresh: ${new Date().toLocaleTimeString()}`;
    }

    getDateRange() {
        const rangeSelect = this.container.querySelector('.date-range-select').value;
        const now = new Date();
        let start, end;

        switch (rangeSelect) {
            case 'today':
                start = new Date(now);
                start.setHours(0, 0, 0, 0);
                end = new Date(now);
                end.setHours(23, 59, 59, 999);
                break;
            case 'yesterday':
                start = new Date(now);
                start.setDate(start.getDate() - 1);
                start.setHours(0, 0, 0, 0);
                end = new Date(start);
                end.setHours(23, 59, 59, 999);
                break;
            case 'week':
                start = new Date(now);
                start.setDate(start.getDate() - 7);
                end = now;
                break;
            case 'month':
                start = new Date(now);
                start.setMonth(start.getMonth() - 1);
                end = now;
                break;
            case 'custom':
                start = new Date(this.container.querySelector('.start-date').value);
                end = new Date(this.container.querySelector('.end-date').value);
                break;
            default:
                start = new Date(0);
                end = now;
        }

        return { start, end };
    }

    generateReport(type) {
        const { start, end } = this.getDateRange();
        const project = this.container.querySelector('.project-select').value;

        // Filter sessions by date range
        let filteredSessions = this.sessions.filter(s => {
            const sessionDate = new Date(s.startTime);
            return sessionDate >= start && sessionDate <= end;
        });

        // Filter by project if specified
        if (project) {
            filteredSessions = filteredSessions.filter(s =>
                (s.events || []).some(e => e.project === project || e.task?.project === project)
            );
        }

        let report;
        switch (type) {
            case 'session':
                // Use most recent session or aggregate
                if (filteredSessions.length > 0) {
                    const latestSession = filteredSessions[filteredSessions.length - 1];
                    report = this.generator.generateSessionSummary(latestSession);
                } else {
                    this.showNoData();
                    return;
                }
                break;
            case 'daily':
                report = this.generator.generateDailyReport(filteredSessions, start);
                break;
            case 'weekly':
                const weekStart = new Date(start);
                weekStart.setDate(weekStart.getDate() - weekStart.getDay());
                report = this.generator.generateWeeklyReport(filteredSessions, weekStart);
                break;
            case 'project':
                if (!project) {
                    this.showMessage('Please select a project');
                    return;
                }
                report = this.generator.generateProjectReport(filteredSessions, project);
                break;
        }

        this.currentReport = report;
        this.displayReport(report);
    }

    displayReport(report) {
        const preview = this.container.querySelector('#reportPreview');
        const markdown = this.exporter.toMarkdown(report);

        // Convert markdown to HTML for display
        const html = this.exporter.markdownToHTML(markdown);

        preview.innerHTML = `
            <div class="report-content">
                ${html}
            </div>
        `;
    }

    showNoData() {
        const preview = this.container.querySelector('#reportPreview');
        preview.innerHTML = `
            <div class="no-report">
                <div class="no-report-icon">📭</div>
                <div class="no-report-text">No data available for the selected range</div>
            </div>
        `;
    }

    showMessage(message) {
        const preview = this.container.querySelector('#reportPreview');
        preview.innerHTML = `
            <div class="no-report">
                <div class="no-report-icon">💡</div>
                <div class="no-report-text">${message}</div>
            </div>
        `;
    }

    static getStyles() {
        return `
            .reports-ui {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #ff8844;
                border-radius: 8px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 10px;
                color: #fff;
                height: 100%;
                display: flex;
                flex-direction: column;
            }

            .reports-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px 15px;
                border-bottom: 1px solid #333;
            }

            .reports-title {
                color: #ff8844;
                font-size: 12px;
                font-weight: bold;
            }

            .refresh-btn {
                background: #333;
                border: 1px solid #555;
                color: #aaa;
                padding: 6px 12px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 9px;
            }

            .refresh-btn:hover {
                background: #444;
                color: #fff;
            }

            .reports-content {
                display: flex;
                flex: 1;
                overflow: hidden;
            }

            .reports-sidebar {
                width: 220px;
                border-right: 1px solid #333;
                padding: 15px;
                overflow-y: auto;
            }

            .reports-sidebar h4 {
                color: #888;
                font-size: 9px;
                text-transform: uppercase;
                margin-bottom: 10px;
                padding-bottom: 5px;
                border-bottom: 1px solid #333;
            }

            .report-types,
            .report-options,
            .export-options {
                margin-bottom: 20px;
            }

            .report-type-btn {
                display: block;
                width: 100%;
                padding: 10px;
                margin-bottom: 6px;
                background: #1a1a2e;
                border: 1px solid #333;
                color: #aaa;
                text-align: left;
                border-radius: 6px;
                cursor: pointer;
                transition: all 0.2s;
            }

            .report-type-btn:hover {
                background: #2a2a4e;
                color: #fff;
                border-color: #555;
            }

            .report-type-btn.active {
                background: rgba(255, 136, 68, 0.1);
                border-color: #ff8844;
                color: #ff8844;
            }

            .option-group {
                margin-bottom: 12px;
            }

            .option-group label {
                display: block;
                color: #666;
                font-size: 8px;
                margin-bottom: 4px;
                text-transform: uppercase;
            }

            .option-group select,
            .option-group input {
                width: 100%;
                padding: 6px 8px;
                background: #222;
                border: 1px solid #444;
                color: #fff;
                border-radius: 4px;
                font-size: 9px;
            }

            .option-group.hidden {
                display: none;
            }

            .export-buttons {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 6px;
            }

            .export-btn {
                padding: 8px;
                background: #222;
                border: 1px solid #444;
                color: #888;
                border-radius: 4px;
                cursor: pointer;
                font-size: 9px;
                transition: all 0.2s;
            }

            .export-btn:hover {
                background: #333;
                color: #fff;
                border-color: #666;
            }

            .reports-main {
                flex: 1;
                overflow: hidden;
                display: flex;
                flex-direction: column;
            }

            #reportPreview {
                flex: 1;
                overflow-y: auto;
                padding: 20px;
            }

            .report-content {
                line-height: 1.6;
            }

            .report-content h1 {
                color: #ff8844;
                font-size: 16px;
                margin-bottom: 15px;
            }

            .report-content h2 {
                color: #00ffff;
                font-size: 12px;
                margin: 20px 0 10px;
                padding-bottom: 5px;
                border-bottom: 1px solid #333;
            }

            .report-content h3 {
                color: #888;
                font-size: 10px;
                margin: 15px 0 8px;
            }

            .report-content table {
                width: 100%;
                border-collapse: collapse;
                margin: 10px 0;
            }

            .report-content th,
            .report-content td {
                border: 1px solid #333;
                padding: 8px;
                text-align: left;
            }

            .report-content th {
                background: rgba(0, 255, 255, 0.1);
                color: #00ffff;
            }

            .report-content code {
                background: #333;
                padding: 2px 6px;
                border-radius: 3px;
                font-size: 9px;
            }

            .report-content pre {
                background: #0a0a14;
                padding: 12px;
                border-radius: 6px;
                overflow-x: auto;
                font-family: monospace;
            }

            .report-content ul {
                margin: 10px 0;
                padding-left: 20px;
            }

            .report-content li {
                margin: 5px 0;
            }

            .report-content hr {
                border: none;
                border-top: 1px solid #333;
                margin: 20px 0;
            }

            .report-content em {
                color: #888;
            }

            .report-content strong {
                color: #fff;
            }

            .no-report {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 100%;
                color: #666;
                text-align: center;
            }

            .no-report-icon {
                font-size: 48px;
                margin-bottom: 15px;
            }

            .no-report-text {
                font-size: 12px;
            }

            .reports-footer {
                display: flex;
                justify-content: space-between;
                padding: 10px 15px;
                border-top: 1px solid #333;
                font-size: 8px;
                color: #555;
            }
        `;
    }
}
