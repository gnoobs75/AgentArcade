// TokenDashboard - Real-time token economy visualization
// Shows fuel gauge, burn rate, efficiency, and cost projections

export class TokenDashboard {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            maxContextTokens: 200000,  // Claude's context window
            refreshInterval: 1000,
            showBurnRate: true,
            showEfficiency: true,
            showProjection: true,
            ...options
        };

        this.metrics = {
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 0,
            thinkingTokens: 0,
            estimatedCostUsd: 0,
            durationMs: 0
        };

        this.history = [];  // For burn rate calculation
        this.maxHistory = 60;  // 60 data points for graph

        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.elements = {
            fuelGauge: this.container.querySelector('.fuel-gauge-fill'),
            fuelPercent: this.container.querySelector('.fuel-percent'),
            tokenCount: this.container.querySelector('.token-count'),
            burnRate: this.container.querySelector('.burn-rate'),
            efficiency: this.container.querySelector('.efficiency'),
            projection: this.container.querySelector('.projection'),
            costDisplay: this.container.querySelector('.cost-display'),
            burnGraph: this.container.querySelector('.burn-graph'),
            inputBar: this.container.querySelector('.input-bar'),
            outputBar: this.container.querySelector('.output-bar'),
            cacheBar: this.container.querySelector('.cache-bar')
        };
    }

    createHTML() {
        return `
            <div class="token-dashboard">
                <div class="dashboard-header">
                    <span class="dashboard-title">TOKEN ECONOMY</span>
                    <span class="cost-display">$0.00</span>
                </div>

                <div class="fuel-section">
                    <div class="fuel-gauge">
                        <div class="fuel-gauge-bg"></div>
                        <div class="fuel-gauge-fill"></div>
                        <div class="fuel-gauge-markers">
                            <span>0</span>
                            <span>50K</span>
                            <span>100K</span>
                            <span>150K</span>
                            <span>200K</span>
                        </div>
                    </div>
                    <div class="fuel-stats">
                        <span class="fuel-percent">0%</span>
                        <span class="token-count">0 tokens</span>
                    </div>
                </div>

                <div class="token-breakdown">
                    <div class="breakdown-row">
                        <span class="breakdown-label">Input</span>
                        <div class="breakdown-bar-container">
                            <div class="breakdown-bar input-bar"></div>
                        </div>
                        <span class="breakdown-value input-value">0</span>
                    </div>
                    <div class="breakdown-row">
                        <span class="breakdown-label">Output</span>
                        <div class="breakdown-bar-container">
                            <div class="breakdown-bar output-bar"></div>
                        </div>
                        <span class="breakdown-value output-value">0</span>
                    </div>
                    <div class="breakdown-row">
                        <span class="breakdown-label">Cache</span>
                        <div class="breakdown-bar-container">
                            <div class="breakdown-bar cache-bar"></div>
                        </div>
                        <span class="breakdown-value cache-value">0</span>
                    </div>
                </div>

                <div class="metrics-grid">
                    <div class="metric-box">
                        <span class="metric-label">BURN RATE</span>
                        <span class="metric-value burn-rate">0/min</span>
                    </div>
                    <div class="metric-box">
                        <span class="metric-label">EFFICIENCY</span>
                        <span class="metric-value efficiency">0%</span>
                    </div>
                    <div class="metric-box">
                        <span class="metric-label">PROJECTION</span>
                        <span class="metric-value projection">--</span>
                    </div>
                </div>

                <div class="burn-graph-container">
                    <canvas class="burn-graph" width="300" height="60"></canvas>
                </div>
            </div>
        `;
    }

    update(metrics) {
        this.metrics = { ...this.metrics, ...metrics };

        // Add to history for burn rate calculation
        this.history.push({
            timestamp: Date.now(),
            tokens: this.metrics.totalTokens
        });
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        }

        this.render();
    }

    render() {
        const { totalTokens, inputTokens, outputTokens, cacheReadTokens, estimatedCostUsd, durationMs } = this.metrics;
        const maxTokens = this.options.maxContextTokens;

        // Fuel gauge
        const percent = Math.min((totalTokens / maxTokens) * 100, 100);
        this.elements.fuelGauge.style.width = `${percent}%`;
        this.elements.fuelGauge.style.background = this.getGaugeColor(percent);
        this.elements.fuelPercent.textContent = `${percent.toFixed(1)}%`;
        this.elements.tokenCount.textContent = `${this.formatNumber(totalTokens)} tokens`;

        // Cost
        this.elements.costDisplay.textContent = `$${estimatedCostUsd.toFixed(4)}`;

        // Token breakdown bars
        const maxBar = Math.max(inputTokens, outputTokens, cacheReadTokens, 1);
        this.elements.inputBar.style.width = `${(inputTokens / maxBar) * 100}%`;
        this.elements.outputBar.style.width = `${(outputTokens / maxBar) * 100}%`;
        this.elements.cacheBar.style.width = `${(cacheReadTokens / maxBar) * 100}%`;

        // Update breakdown values
        this.container.querySelector('.input-value').textContent = this.formatNumber(inputTokens);
        this.container.querySelector('.output-value').textContent = this.formatNumber(outputTokens);
        this.container.querySelector('.cache-value').textContent = this.formatNumber(cacheReadTokens);

        // Burn rate calculation
        const burnRate = this.calculateBurnRate();
        this.elements.burnRate.textContent = `${this.formatNumber(burnRate)}/min`;

        // Efficiency (output / total)
        const efficiency = totalTokens > 0 ? (outputTokens / totalTokens) * 100 : 0;
        this.elements.efficiency.textContent = `${efficiency.toFixed(1)}%`;
        this.elements.efficiency.style.color = efficiency > 20 ? '#00ff88' : efficiency > 10 ? '#ffdd00' : '#ff4444';

        // Projection (time until context reset)
        if (burnRate > 0) {
            const tokensRemaining = maxTokens - totalTokens;
            const minutesRemaining = tokensRemaining / burnRate;
            if (minutesRemaining < 60) {
                this.elements.projection.textContent = `${minutesRemaining.toFixed(0)}m`;
            } else {
                this.elements.projection.textContent = `${(minutesRemaining / 60).toFixed(1)}h`;
            }
            this.elements.projection.style.color = minutesRemaining < 10 ? '#ff4444' : minutesRemaining < 30 ? '#ffdd00' : '#00ff88';
        } else {
            this.elements.projection.textContent = '--';
        }

        // Draw burn rate graph
        this.drawBurnGraph();
    }

    calculateBurnRate() {
        if (this.history.length < 2) return 0;

        const recent = this.history.slice(-10);  // Last 10 data points
        const oldest = recent[0];
        const newest = recent[recent.length - 1];

        const timeDiffMs = newest.timestamp - oldest.timestamp;
        const tokenDiff = newest.tokens - oldest.tokens;

        if (timeDiffMs <= 0) return 0;

        // Tokens per minute
        return (tokenDiff / timeDiffMs) * 60000;
    }

    drawBurnGraph() {
        const canvas = this.elements.burnGraph;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        // Clear
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(0, 0, width, height);

        if (this.history.length < 2) return;

        // Calculate burn rates for each point
        const rates = [];
        for (let i = 1; i < this.history.length; i++) {
            const timeDiff = this.history[i].timestamp - this.history[i - 1].timestamp;
            const tokenDiff = this.history[i].tokens - this.history[i - 1].tokens;
            rates.push(timeDiff > 0 ? (tokenDiff / timeDiff) * 60000 : 0);
        }

        const maxRate = Math.max(...rates, 1);
        const pointWidth = width / this.maxHistory;

        // Draw gradient fill
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, 'rgba(0, 255, 136, 0.5)');
        gradient.addColorStop(1, 'rgba(0, 255, 136, 0.1)');

        ctx.beginPath();
        ctx.moveTo(0, height);

        rates.forEach((rate, i) => {
            const x = (i + 1) * pointWidth;
            const y = height - (rate / maxRate) * (height - 5);
            ctx.lineTo(x, y);
        });

        ctx.lineTo(rates.length * pointWidth, height);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        // Draw line
        ctx.beginPath();
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;

        rates.forEach((rate, i) => {
            const x = (i + 1) * pointWidth;
            const y = height - (rate / maxRate) * (height - 5);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });

        ctx.stroke();
    }

    getGaugeColor(percent) {
        if (percent < 50) {
            return `linear-gradient(90deg, #00ff88, #00dd66)`;
        } else if (percent < 75) {
            return `linear-gradient(90deg, #00dd66, #ffdd00)`;
        } else if (percent < 90) {
            return `linear-gradient(90deg, #ffdd00, #ff8800)`;
        } else {
            return `linear-gradient(90deg, #ff8800, #ff4444)`;
        }
    }

    formatNumber(num) {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return Math.round(num).toString();
    }

    // Static CSS styles
    static getStyles() {
        return `
            .token-dashboard {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #00ffff;
                border-radius: 8px;
                padding: 12px;
                font-family: 'Press Start 2P', monospace;
                font-size: 8px;
                color: #fff;
            }

            .dashboard-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
                padding-bottom: 8px;
                border-bottom: 1px solid #333;
            }

            .dashboard-title {
                color: #00ffff;
                font-size: 10px;
            }

            .cost-display {
                color: #00ff88;
                font-size: 12px;
            }

            .fuel-section {
                margin-bottom: 10px;
            }

            .fuel-gauge {
                position: relative;
                height: 20px;
                background: #111;
                border: 1px solid #333;
                border-radius: 4px;
                overflow: hidden;
            }

            .fuel-gauge-fill {
                position: absolute;
                height: 100%;
                background: linear-gradient(90deg, #00ff88, #00dd66);
                transition: width 0.3s ease, background 0.3s ease;
            }

            .fuel-gauge-markers {
                position: absolute;
                width: 100%;
                height: 100%;
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 0 5px;
                pointer-events: none;
            }

            .fuel-gauge-markers span {
                font-size: 6px;
                color: #666;
                text-shadow: 1px 1px 0 #000;
            }

            .fuel-stats {
                display: flex;
                justify-content: space-between;
                margin-top: 4px;
            }

            .fuel-percent {
                color: #fff;
            }

            .token-count {
                color: #888;
            }

            .token-breakdown {
                margin-bottom: 10px;
            }

            .breakdown-row {
                display: flex;
                align-items: center;
                margin-bottom: 4px;
            }

            .breakdown-label {
                width: 50px;
                color: #888;
            }

            .breakdown-bar-container {
                flex: 1;
                height: 8px;
                background: #222;
                border-radius: 2px;
                overflow: hidden;
                margin: 0 8px;
            }

            .breakdown-bar {
                height: 100%;
                transition: width 0.3s ease;
            }

            .input-bar { background: #4488ff; }
            .output-bar { background: #ff8844; }
            .cache-bar { background: #44ff88; }

            .breakdown-value {
                width: 45px;
                text-align: right;
                color: #666;
            }

            .metrics-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 8px;
                margin-bottom: 10px;
            }

            .metric-box {
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid #333;
                border-radius: 4px;
                padding: 6px;
                text-align: center;
            }

            .metric-label {
                display: block;
                color: #666;
                font-size: 6px;
                margin-bottom: 4px;
            }

            .metric-value {
                color: #00ff88;
                font-size: 10px;
            }

            .burn-graph-container {
                border: 1px solid #333;
                border-radius: 4px;
                overflow: hidden;
            }

            .burn-graph {
                display: block;
                width: 100%;
                height: 60px;
            }
        `;
    }
}
