// HelpSystem - Reusable help overlay component for Agent Arcade games
// Provides full help panel with controls, metrics explanation, and tips

export class HelpSystem {
    constructor(options = {}) {
        this.title = options.title || 'Help';
        this.theme = options.theme || 'default';
        this.sections = options.sections || [];
        this.isVisible = false;
        this.container = null;

        // Theme colors
        this.themes = {
            default: {
                bg: 'rgba(10, 10, 30, 0.95)',
                border: '#6b4c9a',
                title: '#ffd700',
                text: '#fff',
                accent: '#00ffff',
                highlight: '#ff66ff'
            },
            retro: {
                bg: 'rgba(0, 0, 0, 0.95)',
                border: '#00ff00',
                title: '#00ff00',
                text: '#00ff00',
                accent: '#00ff00',
                highlight: '#ffffff'
            },
            scifi: {
                bg: 'rgba(0, 20, 40, 0.95)',
                border: '#00ddff',
                title: '#00ddff',
                text: '#ffffff',
                accent: '#ff6600',
                highlight: '#00ff88'
            },
            gameboy: {
                bg: 'rgba(15, 56, 15, 0.95)',
                border: '#9bbc0f',
                title: '#9bbc0f',
                text: '#9bbc0f',
                accent: '#8bac0f',
                highlight: '#ffffff'
            },
            nasa: {
                bg: 'rgba(10, 10, 20, 0.95)',
                border: '#ffffff',
                title: '#ffffff',
                text: '#aaaaaa',
                accent: '#00ff88',
                highlight: '#ff4444'
            },
            aqua: {
                bg: 'rgba(0, 30, 60, 0.95)',
                border: '#00aaff',
                title: '#00ffff',
                text: '#ffffff',
                accent: '#00ff88',
                highlight: '#ffaa00'
            },
            pixel: {
                bg: 'rgba(20, 20, 40, 0.95)',
                border: '#ffaa00',
                title: '#ffaa00',
                text: '#ffffff',
                accent: '#ff6688',
                highlight: '#00ffaa'
            },
            military: {
                bg: 'rgba(0, 20, 0, 0.95)',
                border: '#00ff00',
                title: '#00ffff',
                text: '#00cc00',
                accent: '#00ff00',
                highlight: '#ffff00'
            }
        };
    }

    setContent(sections) {
        this.sections = sections;
        if (this.container) {
            this.render();
        }
    }

    create(parentElement) {
        const colors = this.themes[this.theme] || this.themes.default;

        // Create overlay
        this.container = document.createElement('div');
        this.container.className = 'help-overlay';
        this.container.innerHTML = `
            <div class="help-panel">
                <div class="help-header">
                    <h2>${this.title}</h2>
                    <button class="help-close">&times;</button>
                </div>
                <div class="help-content">
                    ${this.renderSections()}
                </div>
                <div class="help-footer">
                    <span>Press <kbd>H</kbd> or <kbd>?</kbd> to toggle help</span>
                </div>
            </div>
        `;

        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .help-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.7);
                display: none;
                justify-content: center;
                align-items: center;
                z-index: 10000;
                opacity: 0;
                transition: opacity 0.3s ease;
            }

            .help-overlay.visible {
                display: flex;
                opacity: 1;
            }

            .help-panel {
                background: ${colors.bg};
                border: 3px solid ${colors.border};
                border-radius: 15px;
                width: 90%;
                max-width: 700px;
                max-height: 85vh;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                box-shadow: 0 0 40px ${colors.border}44, 0 0 80px ${colors.border}22;
            }

            .help-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 20px 25px;
                border-bottom: 2px solid ${colors.border}66;
                background: ${colors.border}11;
            }

            .help-header h2 {
                font-family: 'Press Start 2P', monospace;
                font-size: 18px;
                color: ${colors.title};
                text-shadow: 0 0 10px ${colors.title};
                margin: 0;
            }

            .help-close {
                background: none;
                border: 2px solid ${colors.border};
                color: ${colors.text};
                font-size: 24px;
                width: 40px;
                height: 40px;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.2s;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .help-close:hover {
                background: ${colors.border}33;
                color: ${colors.title};
                transform: scale(1.1);
            }

            .help-content {
                flex: 1;
                overflow-y: auto;
                padding: 20px 25px;
            }

            .help-section {
                margin-bottom: 25px;
            }

            .help-section:last-child {
                margin-bottom: 0;
            }

            .help-section h3 {
                font-family: 'Press Start 2P', monospace;
                font-size: 12px;
                color: ${colors.accent};
                margin-bottom: 15px;
                padding-bottom: 8px;
                border-bottom: 1px solid ${colors.border}44;
            }

            .help-section p {
                font-family: 'JetBrains Mono', monospace;
                font-size: 13px;
                color: ${colors.text};
                line-height: 1.7;
                margin-bottom: 10px;
            }

            .help-section ul {
                list-style: none;
                padding: 0;
                margin: 0;
            }

            .help-section li {
                font-family: 'JetBrains Mono', monospace;
                font-size: 12px;
                color: ${colors.text};
                padding: 8px 0;
                padding-left: 20px;
                position: relative;
                border-bottom: 1px solid ${colors.border}22;
            }

            .help-section li:before {
                content: '>';
                position: absolute;
                left: 0;
                color: ${colors.accent};
            }

            .help-section li:last-child {
                border-bottom: none;
            }

            .help-key {
                display: inline-block;
                background: ${colors.border}33;
                border: 1px solid ${colors.border};
                border-radius: 4px;
                padding: 2px 8px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: ${colors.highlight};
                margin: 0 3px;
            }

            .help-metric {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 10px 0;
                border-bottom: 1px solid ${colors.border}22;
            }

            .help-metric:last-child {
                border-bottom: none;
            }

            .help-metric-name {
                font-family: 'JetBrains Mono', monospace;
                font-size: 12px;
                color: ${colors.accent};
            }

            .help-metric-desc {
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: ${colors.text}aa;
                text-align: right;
                max-width: 60%;
            }

            .help-tip {
                background: ${colors.highlight}11;
                border-left: 3px solid ${colors.highlight};
                padding: 12px 15px;
                margin: 10px 0;
                font-family: 'JetBrains Mono', monospace;
                font-size: 12px;
                color: ${colors.text};
            }

            .help-tip:before {
                content: '💡 TIP: ';
                color: ${colors.highlight};
                font-weight: bold;
            }

            .help-footer {
                padding: 15px 25px;
                border-top: 2px solid ${colors.border}66;
                text-align: center;
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: ${colors.text}88;
            }

            .help-footer kbd {
                background: ${colors.border}33;
                border: 1px solid ${colors.border};
                border-radius: 3px;
                padding: 2px 6px;
                color: ${colors.highlight};
            }

            /* Scrollbar styling */
            .help-content::-webkit-scrollbar {
                width: 8px;
            }

            .help-content::-webkit-scrollbar-track {
                background: ${colors.bg};
            }

            .help-content::-webkit-scrollbar-thumb {
                background: ${colors.border}66;
                border-radius: 4px;
            }

            .help-content::-webkit-scrollbar-thumb:hover {
                background: ${colors.border};
            }

            /* Tool colors grid */
            .tool-colors-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
                gap: 8px;
                margin-top: 10px;
            }

            .tool-color-item {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 6px 10px;
                background: ${colors.border}11;
                border-radius: 4px;
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: ${colors.text};
            }

            .tool-color-dot {
                width: 12px;
                height: 12px;
                border-radius: 50%;
                flex-shrink: 0;
            }
        `;

        parentElement.appendChild(style);
        parentElement.appendChild(this.container);

        // Add event listeners
        this.container.querySelector('.help-close').addEventListener('click', () => this.hide());
        this.container.addEventListener('click', (e) => {
            if (e.target === this.container) this.hide();
        });

        return this;
    }

    renderSections() {
        return this.sections.map(section => {
            let content = '';

            switch (section.type) {
                case 'text':
                    content = `<p>${section.content}</p>`;
                    break;

                case 'list':
                    content = `<ul>${section.items.map(item => `<li>${item}</li>`).join('')}</ul>`;
                    break;

                case 'controls':
                    content = `<ul>${section.controls.map(ctrl =>
                        `<li><span class="help-key">${ctrl.key}</span> ${ctrl.action}</li>`
                    ).join('')}</ul>`;
                    break;

                case 'metrics':
                    content = section.metrics.map(m =>
                        `<div class="help-metric">
                            <span class="help-metric-name">${m.name}</span>
                            <span class="help-metric-desc">${m.description}</span>
                        </div>`
                    ).join('');
                    break;

                case 'tip':
                    content = `<div class="help-tip">${section.content}</div>`;
                    break;

                case 'toolColors':
                    const toolColors = {
                        'Read': '#4488ff',
                        'Write': '#ff8844',
                        'Edit': '#44ff88',
                        'Grep': '#ff44ff',
                        'Glob': '#ffff44',
                        'Bash': '#ff4444',
                        'Task': '#44ffff',
                        'WebFetch': '#8844ff',
                        'WebSearch': '#ff8888'
                    };
                    content = `<div class="tool-colors-grid">
                        ${Object.entries(toolColors).map(([tool, color]) =>
                            `<div class="tool-color-item">
                                <span class="tool-color-dot" style="background: ${color}"></span>
                                ${tool}
                            </div>`
                        ).join('')}
                    </div>`;
                    break;

                default:
                    content = section.content || '';
            }

            return `
                <div class="help-section">
                    ${section.title ? `<h3>${section.title}</h3>` : ''}
                    ${content}
                </div>
            `;
        }).join('');
    }

    render() {
        if (this.container) {
            this.container.querySelector('.help-content').innerHTML = this.renderSections();
        }
    }

    show() {
        if (this.container) {
            this.isVisible = true;
            this.container.classList.add('visible');
        }
    }

    hide() {
        if (this.container) {
            this.isVisible = false;
            this.container.classList.remove('visible');
        }
    }

    toggle() {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }

    // Static method to create common help content for games
    static createGameHelp(gameName, description, additionalSections = []) {
        return [
            {
                title: 'About',
                type: 'text',
                content: description
            },
            {
                title: 'How It Works',
                type: 'list',
                items: [
                    'This visualization is powered by Claude Code hooks',
                    'Every tool invocation (Read, Write, Edit, etc.) triggers an event',
                    'Events flow in real-time to create the visual experience',
                    'Metrics like tokens, costs, and tool usage are tracked automatically'
                ]
            },
            {
                title: 'Controls',
                type: 'controls',
                controls: [
                    { key: 'H / ?', action: 'Toggle this help panel' },
                    { key: 'M', action: 'Toggle sound on/off' },
                    { key: 'Space', action: 'Pause/Resume' },
                    { key: 'Esc', action: 'Return to arcade hub' }
                ]
            },
            {
                title: 'Tool Colors',
                type: 'toolColors'
            },
            ...additionalSections,
            {
                type: 'tip',
                content: 'Start a Claude Code session in another terminal to see live events!'
            }
        ];
    }

    // Static method to create common help content for dashboards
    static createDashboardHelp(dashboardName, description, additionalSections = []) {
        return [
            {
                title: 'About',
                type: 'text',
                content: description
            },
            {
                title: 'Data Sources',
                type: 'list',
                items: [
                    'Token usage: Input, output, and cache tokens from Claude API',
                    'Cost tracking: Real-time estimated cost based on Opus 4.5 pricing',
                    'Tool metrics: Count and distribution of tool invocations',
                    'Session data: Active Claude Code sessions and their projects',
                    'Git activity: Commits, pushes, and other git operations'
                ]
            },
            {
                title: 'Controls',
                type: 'controls',
                controls: [
                    { key: 'H / ?', action: 'Toggle this help panel' },
                    { key: 'M', action: 'Toggle sound on/off' },
                    { key: 'Esc', action: 'Return to arcade hub' }
                ]
            },
            ...additionalSections,
            {
                type: 'tip',
                content: 'The dashboard updates in real-time as Claude Code works!'
            }
        ];
    }
}
