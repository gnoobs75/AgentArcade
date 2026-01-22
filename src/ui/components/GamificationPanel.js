// GamificationPanel - Displays scoring, achievements, and daily challenges

export class GamificationPanel {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            showAchievements: true,
            showChallenges: true,
            maxAchievements: 6,
            ...options
        };

        this.state = {
            score: 0,
            highScore: 0,
            combo: 0,
            multiplier: 1,
            streak: 0,
            achievements: [],
            challenges: []
        };

        this.recentUnlocks = [];
        this.init();
    }

    init() {
        this.container.innerHTML = this.createHTML();
        this.elements = {
            score: this.container.querySelector('.score-value'),
            highScore: this.container.querySelector('.high-score-value'),
            combo: this.container.querySelector('.combo-display'),
            multiplier: this.container.querySelector('.multiplier'),
            streak: this.container.querySelector('.streak-value'),
            achievementsList: this.container.querySelector('.achievements-list'),
            achievementCount: this.container.querySelector('.achievement-count'),
            challengesList: this.container.querySelector('.challenges-list'),
            notification: this.container.querySelector('.notification-popup')
        };
    }

    createHTML() {
        return `
            <div class="gamification-panel">
                <div class="score-section">
                    <div class="score-display">
                        <span class="score-label">SCORE</span>
                        <span class="score-value">0</span>
                    </div>
                    <div class="combo-display">
                        <span class="combo-label">COMBO</span>
                        <span class="combo-count">0</span>
                        <span class="multiplier">x1</span>
                    </div>
                </div>

                <div class="stats-row">
                    <div class="stat-item">
                        <span class="stat-label">HIGH</span>
                        <span class="high-score-value">0</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">STREAK</span>
                        <span class="streak-value">0</span>
                    </div>
                </div>

                <div class="achievements-section">
                    <div class="section-header">
                        <span>ACHIEVEMENTS</span>
                        <span class="achievement-count">0/0</span>
                    </div>
                    <div class="achievements-list"></div>
                </div>

                <div class="challenges-section">
                    <div class="section-header">
                        <span>DAILY CHALLENGES</span>
                    </div>
                    <div class="challenges-list"></div>
                </div>

                <div class="notification-popup hidden">
                    <span class="notification-icon"></span>
                    <span class="notification-text"></span>
                </div>
            </div>
        `;
    }

    update(state) {
        this.state = { ...this.state, ...state };
        this.render();
    }

    render() {
        const { score, highScore, combo, multiplier, streak, achievements, challenges } = this.state;

        // Score
        this.elements.score.textContent = this.formatNumber(score);
        this.elements.score.classList.toggle('pulsing', score > 0);

        // High score
        this.elements.highScore.textContent = this.formatNumber(highScore);

        // Combo
        this.elements.combo.querySelector('.combo-count').textContent = combo;
        this.elements.multiplier.textContent = `x${multiplier}`;
        this.elements.multiplier.className = `multiplier multiplier-${Math.min(multiplier, 5)}`;

        // Streak
        this.elements.streak.textContent = streak;

        // Achievements
        this.renderAchievements(achievements);

        // Challenges
        this.renderChallenges(challenges);
    }

    renderAchievements(achievements) {
        if (!achievements || !achievements.all) return;

        const unlocked = achievements.unlocked || [];
        const all = achievements.all || [];

        this.elements.achievementCount.textContent = `${unlocked.length}/${all.length}`;

        // Show recent unlocks first, then others
        const sorted = [...all].sort((a, b) => {
            const aUnlocked = unlocked.includes(a.id) ? 1 : 0;
            const bUnlocked = unlocked.includes(b.id) ? 1 : 0;
            return bUnlocked - aUnlocked;
        });

        const display = sorted.slice(0, this.options.maxAchievements);

        this.elements.achievementsList.innerHTML = display.map(ach => {
            const isUnlocked = unlocked.includes(ach.id);
            return `
                <div class="achievement-item ${isUnlocked ? 'unlocked' : 'locked'}" title="${ach.description}">
                    <span class="achievement-icon">${ach.icon}</span>
                    <span class="achievement-name">${ach.name}</span>
                </div>
            `;
        }).join('');
    }

    renderChallenges(challenges) {
        if (!challenges || !challenges.challenges) return;

        this.elements.challengesList.innerHTML = challenges.challenges.map(challenge => {
            const progress = challenge.progress || 0;
            const target = challenge.target || 1;
            const percent = Math.min((progress / target) * 100, 100);
            const isComplete = challenge.completed;

            return `
                <div class="challenge-item ${isComplete ? 'completed' : ''}">
                    <div class="challenge-header">
                        <span class="challenge-name">${challenge.name}</span>
                        <span class="challenge-progress">${progress}/${target}</span>
                    </div>
                    <div class="challenge-desc">${challenge.desc}</div>
                    <div class="challenge-bar-bg">
                        <div class="challenge-bar-fill" style="width: ${percent}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    showNotification(type, data) {
        const popup = this.elements.notification;

        if (type === 'achievement') {
            popup.querySelector('.notification-icon').textContent = data.icon || '🏆';
            popup.querySelector('.notification-text').textContent = `UNLOCKED: ${data.name}`;
            popup.className = 'notification-popup achievement-unlock';
        } else if (type === 'challenge') {
            popup.querySelector('.notification-icon').textContent = '🎯';
            popup.querySelector('.notification-text').textContent = `COMPLETE: ${data.name}`;
            popup.className = 'notification-popup challenge-complete';
        } else if (type === 'combo') {
            popup.querySelector('.notification-icon').textContent = '🔥';
            popup.querySelector('.notification-text').textContent = `${data.multiplier}x COMBO!`;
            popup.className = 'notification-popup combo-bonus';
        }

        popup.classList.remove('hidden');

        setTimeout(() => {
            popup.classList.add('hidden');
        }, 3000);
    }

    formatNumber(num) {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toString();
    }

    static getStyles() {
        return `
            .gamification-panel {
                background: rgba(0, 0, 0, 0.8);
                border: 2px solid #ff00ff;
                border-radius: 8px;
                padding: 12px;
                font-family: 'Press Start 2P', monospace;
                font-size: 8px;
                color: #fff;
                position: relative;
            }

            .score-section {
                display: flex;
                justify-content: space-between;
                margin-bottom: 10px;
                padding-bottom: 10px;
                border-bottom: 1px solid #333;
            }

            .score-display {
                text-align: left;
            }

            .score-label {
                display: block;
                color: #888;
                font-size: 6px;
                margin-bottom: 4px;
            }

            .score-value {
                font-size: 16px;
                color: #ffdd00;
                text-shadow: 0 0 10px #ffdd00;
            }

            .score-value.pulsing {
                animation: scorePulse 0.5s ease-out;
            }

            @keyframes scorePulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.1); }
                100% { transform: scale(1); }
            }

            .combo-display {
                text-align: right;
            }

            .combo-label {
                display: block;
                color: #888;
                font-size: 6px;
                margin-bottom: 4px;
            }

            .combo-count {
                font-size: 14px;
                color: #fff;
            }

            .multiplier {
                display: inline-block;
                padding: 2px 6px;
                border-radius: 4px;
                margin-left: 4px;
                font-size: 10px;
            }

            .multiplier-1 { background: #333; color: #888; }
            .multiplier-2 { background: #00aa00; color: #fff; }
            .multiplier-3 { background: #aaaa00; color: #000; }
            .multiplier-4 { background: #ff8800; color: #fff; }
            .multiplier-5 { background: #ff0000; color: #fff; animation: multiplierGlow 0.5s infinite; }

            @keyframes multiplierGlow {
                0%, 100% { box-shadow: 0 0 10px #ff0000; }
                50% { box-shadow: 0 0 20px #ff0000; }
            }

            .stats-row {
                display: flex;
                justify-content: space-around;
                margin-bottom: 10px;
                padding-bottom: 10px;
                border-bottom: 1px solid #333;
            }

            .stat-item {
                text-align: center;
            }

            .stat-label {
                display: block;
                color: #666;
                font-size: 6px;
                margin-bottom: 2px;
            }

            .high-score-value {
                color: #00ffff;
                font-size: 10px;
            }

            .streak-value {
                color: #00ff88;
                font-size: 10px;
            }

            .section-header {
                display: flex;
                justify-content: space-between;
                color: #888;
                font-size: 7px;
                margin-bottom: 8px;
            }

            .achievements-section {
                margin-bottom: 10px;
            }

            .achievements-list {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 4px;
            }

            .achievement-item {
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid #333;
                border-radius: 4px;
                padding: 4px;
                text-align: center;
                cursor: pointer;
                transition: all 0.2s;
            }

            .achievement-item.unlocked {
                border-color: #ffdd00;
                background: rgba(255, 221, 0, 0.1);
            }

            .achievement-item.locked {
                opacity: 0.5;
                filter: grayscale(1);
            }

            .achievement-icon {
                display: block;
                font-size: 14px;
                margin-bottom: 2px;
            }

            .achievement-name {
                font-size: 5px;
                color: #888;
            }

            .challenges-section {
                margin-top: 10px;
            }

            .challenges-list {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .challenge-item {
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid #333;
                border-radius: 4px;
                padding: 6px;
            }

            .challenge-item.completed {
                border-color: #00ff88;
                background: rgba(0, 255, 136, 0.1);
            }

            .challenge-header {
                display: flex;
                justify-content: space-between;
                margin-bottom: 2px;
            }

            .challenge-name {
                color: #fff;
            }

            .challenge-progress {
                color: #00ff88;
            }

            .challenge-desc {
                color: #666;
                font-size: 6px;
                margin-bottom: 4px;
            }

            .challenge-bar-bg {
                height: 4px;
                background: #222;
                border-radius: 2px;
                overflow: hidden;
            }

            .challenge-bar-fill {
                height: 100%;
                background: linear-gradient(90deg, #00ff88, #00ffff);
                transition: width 0.3s ease;
            }

            .notification-popup {
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(0, 0, 0, 0.95);
                border: 2px solid #ffdd00;
                border-radius: 8px;
                padding: 15px 20px;
                text-align: center;
                z-index: 100;
                animation: popupSlide 0.3s ease-out;
            }

            .notification-popup.hidden {
                display: none;
            }

            .notification-popup.achievement-unlock {
                border-color: #ffdd00;
                box-shadow: 0 0 30px rgba(255, 221, 0, 0.5);
            }

            .notification-popup.challenge-complete {
                border-color: #00ff88;
                box-shadow: 0 0 30px rgba(0, 255, 136, 0.5);
            }

            .notification-popup.combo-bonus {
                border-color: #ff4444;
                box-shadow: 0 0 30px rgba(255, 68, 68, 0.5);
            }

            @keyframes popupSlide {
                from {
                    opacity: 0;
                    transform: translate(-50%, -50%) scale(0.8);
                }
                to {
                    opacity: 1;
                    transform: translate(-50%, -50%) scale(1);
                }
            }

            .notification-icon {
                display: block;
                font-size: 24px;
                margin-bottom: 8px;
            }

            .notification-text {
                font-size: 10px;
                color: #fff;
            }
        `;
    }
}
