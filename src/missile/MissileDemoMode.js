// Agent Command - Demo Mode
// Simulates incoming missiles for demonstration

export class MissileDemoMode {
    constructor(game) {
        this.game = game;
        this.isRunning = false;
        this.spawnInterval = null;
        this.waveNumber = 0;

        // Demo companies
        this.demoCompanies = [
            { name: 'Tapper', color: '#00ffff' },
            { name: 'WebApp', color: '#ff00ff' },
            { name: 'Backend', color: '#00ff88' },
            { name: 'Mobile', color: '#ffff00' },
            { name: 'DevOps', color: '#ff6600' },
            { name: 'Analytics', color: '#6699ff' }
        ];

        // Demo tasks
        this.demoTools = [
            { tool: 'Read', name: 'Read file', icon: '📄' },
            { tool: 'Write', name: 'Write file', icon: '✍️' },
            { tool: 'Edit', name: 'Edit code', icon: '✏️' },
            { tool: 'Grep', name: 'Search code', icon: '🔍' },
            { tool: 'Bash', name: 'Run command', icon: '💻' },
            { tool: 'Task', name: 'Sub-agent', icon: '🤖' },
            { tool: 'WebFetch', name: 'Fetch URL', icon: '🌐' },
            { tool: 'TodoWrite', name: 'Update todos', icon: '📋' }
        ];

        // Git commands for shield effects
        this.gitCommands = [
            { command: 'git status', type: 'git', name: 'Git status' },
            { command: 'git add .', type: 'git', name: 'Git add' },
            { command: 'git commit -m "Update feature"', type: 'commit', name: 'Git commit' },
            { command: 'git push origin main', type: 'push', name: 'Git push' },
            { command: 'git pull origin main', type: 'pull', name: 'Git pull' },
            { command: 'git merge feature-branch', type: 'merge', name: 'Git merge' },
            { command: 'git checkout -b new-feature', type: 'git', name: 'Git checkout' },
            { command: 'git diff HEAD~1', type: 'git', name: 'Git diff' }
        ];
    }

    start() {
        this.isRunning = true;
        this.waveNumber = 0;

        // Register demo companies
        this.demoCompanies.forEach(company => {
            this.game.registerCompany(company.name, company.color);
        });

        // Start spawning waves
        this.startWave();
    }

    stop() {
        this.isRunning = false;
        if (this.spawnInterval) {
            clearInterval(this.spawnInterval);
            this.spawnInterval = null;
        }
    }

    startWave() {
        if (!this.isRunning) return;

        this.waveNumber++;

        // Wave difficulty increases
        const missileCount = Math.min(3 + this.waveNumber, 10);
        const spawnDelay = Math.max(2000 - this.waveNumber * 100, 500);

        let spawned = 0;

        this.spawnInterval = setInterval(() => {
            if (!this.isRunning) {
                clearInterval(this.spawnInterval);
                return;
            }

            this.spawnDemoMissile();
            spawned++;

            if (spawned >= missileCount) {
                clearInterval(this.spawnInterval);
                // Start next wave after a delay
                setTimeout(() => this.startWave(), 3000);
            }
        }, spawnDelay);
    }

    spawnDemoMissile() {
        const company = this.demoCompanies[Math.floor(Math.random() * this.demoCompanies.length)];

        // 20% chance to spawn a git command (which triggers shield)
        const isGitCommand = Math.random() < 0.20;

        let task;

        if (isGitCommand) {
            const gitCmd = this.gitCommands[Math.floor(Math.random() * this.gitCommands.length)];
            task = {
                id: `demo-${Date.now()}-${Math.random()}`,
                name: gitCmd.name,
                tool: 'Bash',
                icon: '💻',
                project: company.name,
                session: `demo-session-${company.name}`,
                priority: 'normal',
                tool_input: { command: gitCmd.command }
            };

            // Trigger shield effect for this city
            this.game.triggerShield(company.name, gitCmd.type);
        } else {
            const tool = this.demoTools[Math.floor(Math.random() * this.demoTools.length)];
            task = {
                id: `demo-${Date.now()}-${Math.random()}`,
                name: tool.name,
                tool: tool.tool,
                icon: tool.icon,
                project: company.name,
                session: `demo-session-${company.name}`,
                priority: Math.random() > 0.7 ? 'high' : 'normal'
            };
        }

        this.game.queueTask(task);
    }
}
