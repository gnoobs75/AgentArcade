// DemoMode - Shared demo mode class for all Agent Arcade games
// Provides rich simulated events for demonstration when server is not available

export class DemoMode {
    constructor(game, options = {}) {
        this.game = game;
        this.options = {
            waveEnabled: true,
            projectCount: 6,
            gitCommandFrequency: 0.2,  // 20% chance for git commands
            errorFrequency: 0.05,       // 5% chance for errors
            baseSpawnDelay: 2000,       // ms between spawns
            minSpawnDelay: 500,         // minimum spawn delay
            ...options
        };

        this.isRunning = false;
        this.spawnInterval = null;
        this.waveNumber = 0;
        this.tasksSpawned = 0;

        // Demo projects - each represents a repository/codebase
        this.demoProjects = [
            { name: 'AgentArcade', color: '#00ffff', language: 'javascript' },
            { name: 'WebApp', color: '#ff00ff', language: 'typescript' },
            { name: 'Backend', color: '#00ff88', language: 'python' },
            { name: 'MobileApp', color: '#ffff00', language: 'swift' },
            { name: 'DevOps', color: '#ff6600', language: 'shell' },
            { name: 'Analytics', color: '#6699ff', language: 'python' },
            { name: 'DataPipeline', color: '#ff66cc', language: 'go' },
            { name: 'APIGateway', color: '#66ffcc', language: 'rust' }
        ].slice(0, this.options.projectCount);

        // Demo tools with realistic file patterns
        this.demoTools = [
            {
                tool: 'Read',
                name: 'Read file',
                icon: '📄',
                filePatterns: ['main.js', 'index.ts', 'app.py', 'config.json', 'README.md', 'package.json']
            },
            {
                tool: 'Write',
                name: 'Write file',
                icon: '✍️',
                filePatterns: ['output.log', 'report.json', 'generated.ts', 'new-component.jsx']
            },
            {
                tool: 'Edit',
                name: 'Edit code',
                icon: '✏️',
                filePatterns: ['components/Button.tsx', 'utils/helpers.js', 'services/api.py', 'lib/core.go']
            },
            {
                tool: 'Grep',
                name: 'Search code',
                icon: '🔍',
                patterns: ['TODO', 'FIXME', 'console.log', 'import', 'function', 'class']
            },
            {
                tool: 'Glob',
                name: 'Find files',
                icon: '📁',
                patterns: ['**/*.js', '**/*.ts', 'src/**/*.py', '*.json']
            },
            {
                tool: 'Bash',
                name: 'Run command',
                icon: '💻',
                commands: ['npm test', 'npm run build', 'pytest', 'go build', 'cargo test', 'docker ps']
            },
            {
                tool: 'Task',
                name: 'Sub-agent',
                icon: '🤖',
                taskTypes: ['explore codebase', 'review changes', 'run tests', 'analyze performance']
            },
            {
                tool: 'WebFetch',
                name: 'Fetch URL',
                icon: '🌐',
                urls: ['https://api.github.com', 'https://docs.anthropic.com', 'https://npmjs.com']
            },
            {
                tool: 'TodoWrite',
                name: 'Update todos',
                icon: '📋',
                actions: ['add task', 'complete task', 'update status']
            }
        ];

        // Git commands for special effects (shields, celebrations)
        this.gitCommands = [
            { command: 'git status', type: 'git', name: 'Git status' },
            { command: 'git add .', type: 'git', name: 'Git add' },
            { command: 'git commit -m "Update feature"', type: 'commit', name: 'Git commit' },
            { command: 'git push origin main', type: 'push', name: 'Git push' },
            { command: 'git pull origin main', type: 'pull', name: 'Git pull' },
            { command: 'git merge feature-branch', type: 'merge', name: 'Git merge' },
            { command: 'git checkout -b new-feature', type: 'git', name: 'Git checkout' },
            { command: 'git diff HEAD~1', type: 'git', name: 'Git diff' },
            { command: 'git log --oneline -5', type: 'git', name: 'Git log' },
            { command: 'git stash', type: 'git', name: 'Git stash' }
        ];

        // Simulated session metrics
        this.sessionMetrics = {
            totalInputTokens: 0,
            totalOutputTokens: 0,
            totalCacheReadTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
            durationMs: 0,
            errorCount: 0
        };
    }

    start() {
        this.isRunning = true;
        this.waveNumber = 0;
        this.tasksSpawned = 0;

        // Register demo projects
        this.demoProjects.forEach(project => {
            if (this.game.registerCompany) {
                this.game.registerCompany(project.name, project.color);
            }
        });

        // Start spawning
        if (this.options.waveEnabled) {
            this.startWave();
        } else {
            this.startContinuousSpawning();
        }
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
        const taskCount = Math.min(3 + this.waveNumber * 2, 15);
        const spawnDelay = Math.max(
            this.options.baseSpawnDelay - this.waveNumber * 100,
            this.options.minSpawnDelay
        );

        let spawned = 0;

        this.spawnInterval = setInterval(() => {
            if (!this.isRunning) {
                clearInterval(this.spawnInterval);
                return;
            }

            this.spawnDemoTask();
            spawned++;

            if (spawned >= taskCount) {
                clearInterval(this.spawnInterval);
                // Start next wave after a delay
                setTimeout(() => this.startWave(), 3000 + Math.random() * 2000);
            }
        }, spawnDelay);
    }

    startContinuousSpawning() {
        if (!this.isRunning) return;

        const spawn = () => {
            if (!this.isRunning) return;

            this.spawnDemoTask();

            // Random delay for next spawn
            const delay = this.options.minSpawnDelay +
                         Math.random() * (this.options.baseSpawnDelay - this.options.minSpawnDelay);
            setTimeout(spawn, delay);
        };

        spawn();
    }

    spawnDemoTask() {
        const project = this.demoProjects[Math.floor(Math.random() * this.demoProjects.length)];

        // Check if this should be a git command
        const isGitCommand = Math.random() < this.options.gitCommandFrequency;

        // Check if this should trigger an error
        const isError = Math.random() < this.options.errorFrequency;

        let task;

        if (isGitCommand) {
            task = this.createGitTask(project);
        } else {
            task = this.createToolTask(project, isError);
        }

        // Update simulated session metrics
        this.updateSessionMetrics(task);

        // Queue the task
        this.game.queueTask(task);
        this.tasksSpawned++;

        // Trigger git shield if applicable
        if (isGitCommand && this.game.triggerShield) {
            const gitCmd = this.gitCommands.find(g => task.tool_input?.command?.includes(g.command));
            if (gitCmd) {
                this.game.triggerShield(project.name, gitCmd.type);
            }
        }
    }

    createGitTask(project) {
        const gitCmd = this.gitCommands[Math.floor(Math.random() * this.gitCommands.length)];

        return {
            id: `demo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: gitCmd.name,
            tool: 'Bash',
            icon: '💻',
            project: project.name,
            session: `demo-session-${project.name.toLowerCase()}`,
            priority: 'high',
            tool_input: { command: gitCmd.command },
            eventData: {
                tool_input: { command: gitCmd.command },
                metrics: {},
                sessionMetrics: { ...this.sessionMetrics }
            }
        };
    }

    createToolTask(project, isError) {
        const toolDef = this.demoTools[Math.floor(Math.random() * this.demoTools.length)];

        // Generate realistic tool input based on tool type
        const toolInput = this.generateToolInput(toolDef, project);

        // Generate metrics
        const metrics = this.generateMetrics(toolDef, isError);

        // Create error info if this is an error task
        const errorInfo = isError ? {
            errorCount: 1,
            errors: [{
                message: this.generateErrorMessage(toolDef),
                timestamp: Date.now()
            }]
        } : {};

        if (isError) {
            this.sessionMetrics.errorCount++;
        }

        return {
            id: `demo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: toolDef.name,
            tool: toolDef.tool,
            icon: toolDef.icon,
            project: project.name,
            session: `demo-session-${project.name.toLowerCase()}`,
            priority: isError ? 'high' : (Math.random() > 0.7 ? 'high' : 'normal'),
            details: this.getTaskDetails(toolDef, toolInput),
            tool_input: toolInput,
            isError: isError,
            eventData: {
                tool_input: toolInput,
                metrics: metrics,
                fileInfo: this.getFileInfo(toolDef, toolInput),
                sessionMetrics: { ...this.sessionMetrics, ...errorInfo }
            }
        };
    }

    generateToolInput(toolDef, project) {
        const langExt = this.getLanguageExtension(project.language);

        switch (toolDef.tool) {
            case 'Read':
            case 'Write':
            case 'Edit':
                const patterns = toolDef.filePatterns || ['file' + langExt];
                const file = patterns[Math.floor(Math.random() * patterns.length)];
                return { file_path: `src/${file}` };

            case 'Grep':
                const searchPatterns = toolDef.patterns || ['TODO'];
                return { pattern: searchPatterns[Math.floor(Math.random() * searchPatterns.length)] };

            case 'Glob':
                const globPatterns = toolDef.patterns || ['**/*' + langExt];
                return { pattern: globPatterns[Math.floor(Math.random() * globPatterns.length)] };

            case 'Bash':
                const commands = toolDef.commands || ['echo "test"'];
                return { command: commands[Math.floor(Math.random() * commands.length)] };

            case 'Task':
                const taskTypes = toolDef.taskTypes || ['analyze code'];
                return { description: taskTypes[Math.floor(Math.random() * taskTypes.length)] };

            case 'WebFetch':
                const urls = toolDef.urls || ['https://example.com'];
                return { url: urls[Math.floor(Math.random() * urls.length)] };

            case 'TodoWrite':
                return { action: 'update', content: 'Working on feature implementation' };

            default:
                return {};
        }
    }

    generateMetrics(toolDef, isError) {
        const metrics = {};

        if (['Write', 'Edit'].includes(toolDef.tool)) {
            metrics.linesAdded = Math.floor(Math.random() * 50) + 1;
            metrics.linesRemoved = Math.floor(Math.random() * 20);
        }

        if (['Grep', 'Glob'].includes(toolDef.tool)) {
            metrics.matchCount = Math.floor(Math.random() * 20) + 1;
        }

        if (toolDef.tool === 'Read') {
            metrics.linesRead = Math.floor(Math.random() * 200) + 10;
        }

        return metrics;
    }

    generateErrorMessage(toolDef) {
        const errorMessages = {
            'Read': 'File not found or permission denied',
            'Write': 'Disk full or write permission denied',
            'Edit': 'Merge conflict detected in file',
            'Bash': 'Command failed with exit code 1',
            'Grep': 'Invalid regex pattern',
            'Task': 'Sub-agent task timeout',
            'WebFetch': 'Network request failed: Connection timeout'
        };
        return errorMessages[toolDef.tool] || 'Unknown error occurred';
    }

    getTaskDetails(toolDef, toolInput) {
        switch (toolDef.tool) {
            case 'Read':
            case 'Write':
            case 'Edit':
                return toolInput.file_path;
            case 'Grep':
            case 'Glob':
                return toolInput.pattern;
            case 'Bash':
                return toolInput.command;
            case 'Task':
                return toolInput.description;
            case 'WebFetch':
                return toolInput.url;
            default:
                return '';
        }
    }

    getFileInfo(toolDef, toolInput) {
        if (!['Read', 'Write', 'Edit'].includes(toolDef.tool)) {
            return {};
        }

        const filePath = toolInput.file_path || '';
        const fileName = filePath.split('/').pop();
        const ext = fileName.split('.').pop();

        return {
            filePath,
            fileName,
            extension: ext,
            language: this.getLanguageFromExtension(ext)
        };
    }

    getLanguageExtension(language) {
        const extensions = {
            'javascript': '.js',
            'typescript': '.ts',
            'python': '.py',
            'go': '.go',
            'rust': '.rs',
            'swift': '.swift',
            'shell': '.sh',
            'ruby': '.rb',
            'java': '.java'
        };
        return extensions[language] || '.js';
    }

    getLanguageFromExtension(ext) {
        const languages = {
            'js': 'javascript',
            'ts': 'typescript',
            'py': 'python',
            'go': 'go',
            'rs': 'rust',
            'swift': 'swift',
            'sh': 'shell',
            'rb': 'ruby',
            'java': 'java',
            'jsx': 'javascript',
            'tsx': 'typescript',
            'json': 'json',
            'md': 'markdown'
        };
        return languages[ext] || 'unknown';
    }

    updateSessionMetrics(task) {
        // Simulate token usage
        const inputTokens = 100 + Math.floor(Math.random() * 500);
        const outputTokens = 50 + Math.floor(Math.random() * 300);
        const cacheTokens = Math.floor(inputTokens * 0.3);

        this.sessionMetrics.totalInputTokens += inputTokens;
        this.sessionMetrics.totalOutputTokens += outputTokens;
        this.sessionMetrics.totalCacheReadTokens += cacheTokens;
        this.sessionMetrics.totalTokens =
            this.sessionMetrics.totalInputTokens +
            this.sessionMetrics.totalOutputTokens;

        // Calculate cost (Claude Opus 4.5 pricing)
        const inputCost = (inputTokens / 1000000) * 15;
        const outputCost = (outputTokens / 1000000) * 75;
        const cacheCost = (cacheTokens / 1000000) * 1.5;
        this.sessionMetrics.estimatedCostUsd += inputCost + outputCost + cacheCost;

        // Update duration
        this.sessionMetrics.durationMs = Date.now() - (this.startTime || Date.now());
        if (!this.startTime) this.startTime = Date.now();
    }

    // Get current session metrics for display
    getSessionMetrics() {
        return { ...this.sessionMetrics };
    }

    // Get statistics about the demo run
    getStats() {
        return {
            waveNumber: this.waveNumber,
            tasksSpawned: this.tasksSpawned,
            isRunning: this.isRunning,
            sessionMetrics: this.sessionMetrics
        };
    }
}
