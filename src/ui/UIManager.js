// Agent Tapper - UI Manager

export class UIManager {
    constructor() {
        this.scoreElement = document.getElementById('score');
        this.levelElement = document.getElementById('level');
        this.tasksElement = document.getElementById('tasks');
        this.agentList = document.getElementById('agent-list');
        this.taskLog = document.getElementById('task-log');

        this.maxLogEntries = 50;
        this.sessions = [];
    }

    updateScore(score) {
        this.scoreElement.textContent = `SCORE: ${score.toLocaleString()}`;
        this.scoreElement.classList.add('pulse');
        setTimeout(() => this.scoreElement.classList.remove('pulse'), 200);
    }

    updateLevel(level) {
        this.levelElement.textContent = `LEVEL: ${level}`;
        this.levelElement.classList.add('pulse');
        setTimeout(() => this.levelElement.classList.remove('pulse'), 200);
    }

    updateTaskCount(count) {
        this.tasksElement.textContent = `TASKS: ${count}`;
    }

    updateAgentList(agents) {
        this.agentList.innerHTML = agents.map(agent => `
            <div class="agent-item ${agent.status === 'busy' ? 'active' : ''}">
                <div class="name">${agent.name}</div>
                <div class="status ${agent.status}">${agent.status.toUpperCase()}</div>
                <div class="queue">Queue: ${agent.queueLength}</div>
            </div>
        `).join('');
    }

    updateSessions(sessions) {
        this.sessions = sessions;

        // Update the agent panel to show sessions instead of lanes
        if (sessions.length > 0) {
            this.agentList.innerHTML = `
                <div class="sessions-header">ACTIVE SESSIONS</div>
                ${sessions.map((session, i) => {
                    const colors = ['#00ffff', '#ff00ff', '#00ff00', '#ffff00'];
                    const color = colors[i % colors.length];
                    const timeAgo = this.formatTimeAgo(session.lastSeen);

                    return `
                        <div class="session-item" style="border-left-color: ${color}">
                            <div class="session-project" style="color: ${color}">${session.project}</div>
                            <div class="session-id">${session.id.substring(0, 15)}...</div>
                            <div class="session-time">${timeAgo}</div>
                        </div>
                    `;
                }).join('')}
            `;
        }
    }

    formatTimeAgo(timestamp) {
        const seconds = Math.floor((Date.now() - timestamp) / 1000);
        if (seconds < 5) return 'just now';
        if (seconds < 60) return `${seconds}s ago`;
        const minutes = Math.floor(seconds / 60);
        return `${minutes}m ago`;
    }

    logTask(task, status) {
        const entry = document.createElement('div');
        entry.className = `task-item ${status}`;

        const icon = task?.icon || '📋';
        const name = task?.name || 'Unknown Task';
        const project = task?.project || '';
        const details = task?.details || '';
        const time = new Date().toLocaleTimeString();

        entry.innerHTML = `
            <div class="task-header">
                <span class="task-icon">${icon}</span>
                <span class="task-name">${name}</span>
            </div>
            ${project ? `<div class="task-project">[${project}]</div>` : ''}
            ${details ? `<div class="task-details">${details}</div>` : ''}
            <div class="task-footer">
                <span class="task-status">${status}</span>
                <span class="task-time">${time}</span>
            </div>
        `;

        this.taskLog.insertBefore(entry, this.taskLog.firstChild);

        // Limit log entries
        while (this.taskLog.children.length > this.maxLogEntries) {
            this.taskLog.removeChild(this.taskLog.lastChild);
        }
    }

    showMessage(message, duration = 3000) {
        const overlay = document.createElement('div');
        overlay.className = 'message-overlay';
        overlay.innerHTML = `<div class="message">${message}</div>`;
        overlay.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.9);
            padding: 20px 40px;
            border: 3px solid #ffd700;
            border-radius: 8px;
            font-family: 'Press Start 2P', monospace;
            font-size: 12px;
            color: #fff;
            z-index: 1000;
            text-align: center;
            animation: fadeIn 0.3s ease;
        `;

        document.body.appendChild(overlay);

        setTimeout(() => {
            overlay.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => overlay.remove(), 300);
        }, duration);
    }

    showNotification(text, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;

        const colors = {
            info: '#00ffff',
            success: '#00ff00',
            warning: '#ffff00',
            error: '#ff0000'
        };

        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 420px;
            background: rgba(0, 0, 0, 0.9);
            padding: 10px 20px;
            border-left: 4px solid ${colors[type]};
            font-family: 'Press Start 2P', monospace;
            font-size: 7px;
            color: ${colors[type]};
            z-index: 1001;
            animation: slideInRight 0.3s ease;
            max-width: 300px;
            word-wrap: break-word;
        `;
        notification.textContent = text;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    }

    createScorePopup(x, y, points, canvas) {
        const popup = document.createElement('div');
        popup.className = 'score-popup';
        popup.textContent = `+${points}`;

        const rect = canvas.getBoundingClientRect();
        popup.style.cssText = `
            position: fixed;
            left: ${rect.left + x}px;
            top: ${rect.top + y}px;
            font-family: 'Press Start 2P', monospace;
            font-size: 12px;
            color: #ffd700;
            text-shadow: 2px 2px 0 #000;
            pointer-events: none;
            animation: floatUp 1s ease forwards;
            z-index: 100;
        `;

        document.body.appendChild(popup);
        setTimeout(() => popup.remove(), 1000);
    }
}

// Add required CSS animations and styles
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeIn {
        from { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
        to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }

    @keyframes fadeOut {
        from { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        to { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
    }

    @keyframes slideInRight {
        from { opacity: 0; transform: translateX(100px); }
        to { opacity: 1; transform: translateX(0); }
    }

    @keyframes slideOutRight {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(100px); }
    }

    @keyframes floatUp {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-50px); }
    }

    @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
    }

    .pulse {
        animation: pulse 0.2s ease;
    }

    .sessions-header {
        font-size: 8px;
        color: #ffd700;
        text-align: center;
        padding: 5px;
        border-bottom: 1px solid #4a3a6a;
        margin-bottom: 8px;
    }

    .session-item {
        background: rgba(0, 0, 0, 0.4);
        border-left: 3px solid #00ffff;
        padding: 8px;
        margin-bottom: 6px;
        border-radius: 0 4px 4px 0;
    }

    .session-project {
        font-size: 8px;
        font-weight: bold;
        margin-bottom: 3px;
    }

    .session-id {
        font-size: 6px;
        color: #666;
        margin-bottom: 2px;
    }

    .session-time {
        font-size: 6px;
        color: #888;
    }

    .task-item {
        padding: 8px !important;
    }

    .task-header {
        display: flex;
        align-items: center;
        gap: 5px;
        margin-bottom: 3px;
    }

    .task-project {
        font-size: 6px;
        color: #00ffff;
        margin-bottom: 2px;
    }

    .task-details {
        font-size: 6px;
        color: #888;
        margin-bottom: 3px;
        word-break: break-all;
    }

    .task-footer {
        display: flex;
        justify-content: space-between;
        font-size: 6px;
        color: #666;
    }
`;
document.head.appendChild(style);
