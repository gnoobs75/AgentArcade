// Agent Tapper - Demo Mode
// Simulates agent activity for demonstration and testing

export class DemoMode {
    constructor(game) {
        this.game = game;
        this.isRunning = false;
        this.simulationInterval = null;

        // Demo scenarios
        this.scenarios = [
            this.codeReviewScenario,
            this.bugFixScenario,
            this.featureDevScenario,
            this.refactoringScenario,
            this.testingScenario
        ];

        this.currentScenario = null;
        this.scenarioStep = 0;

        // Simulated task types with realistic sequences
        this.taskSequences = {
            codeReview: [
                { name: 'Read file', icon: '📄', delay: 800 },
                { name: 'Analyze', icon: '🔬', delay: 1500 },
                { name: 'Search code', icon: '🔍', delay: 600 },
                { name: 'Read file', icon: '📄', delay: 800 },
                { name: 'Edit code', icon: '✏️', delay: 1200 }
            ],
            bugFix: [
                { name: 'Search code', icon: '🔍', delay: 500 },
                { name: 'Read file', icon: '📄', delay: 700 },
                { name: 'Analyze', icon: '🔬', delay: 1000 },
                { name: 'Edit code', icon: '✏️', delay: 1500 },
                { name: 'Run tests', icon: '🧪', delay: 2000 }
            ],
            featureDev: [
                { name: 'Read file', icon: '📄', delay: 600 },
                { name: 'Search code', icon: '🔍', delay: 800 },
                { name: 'Edit code', icon: '✏️', delay: 1200 },
                { name: 'Edit code', icon: '✏️', delay: 1000 },
                { name: 'Run tests', icon: '🧪', delay: 1500 },
                { name: 'Build project', icon: '🔨', delay: 2000 }
            ],
            refactoring: [
                { name: 'Search code', icon: '🔍', delay: 400 },
                { name: 'Read file', icon: '📄', delay: 600 },
                { name: 'Read file', icon: '📄', delay: 600 },
                { name: 'Edit code', icon: '✏️', delay: 1000 },
                { name: 'Edit code', icon: '✏️', delay: 1000 },
                { name: 'Run tests', icon: '🧪', delay: 1800 }
            ],
            testing: [
                { name: 'Read file', icon: '📄', delay: 500 },
                { name: 'Run tests', icon: '🧪', delay: 2500 },
                { name: 'Analyze', icon: '🔬', delay: 800 },
                { name: 'Edit code', icon: '✏️', delay: 1200 },
                { name: 'Run tests', icon: '🧪', delay: 2000 }
            ]
        };

        // Current active sequence
        this.activeSequence = null;
        this.sequenceIndex = 0;
    }

    start() {
        this.isRunning = true;
        this.startRandomSimulation();
    }

    stop() {
        this.isRunning = false;
        if (this.simulationInterval) {
            clearTimeout(this.simulationInterval);
            this.simulationInterval = null;
        }
    }

    startRandomSimulation() {
        if (!this.isRunning) return;

        // Pick a random sequence
        const sequences = Object.keys(this.taskSequences);
        const sequenceKey = sequences[Math.floor(Math.random() * sequences.length)];
        this.activeSequence = [...this.taskSequences[sequenceKey]];
        this.sequenceIndex = 0;

        this.runNextTask();
    }

    runNextTask() {
        if (!this.isRunning) return;

        if (this.sequenceIndex < this.activeSequence.length) {
            const task = this.activeSequence[this.sequenceIndex];

            // Queue the task
            this.game.queueTask({
                id: Date.now() + Math.random(),
                name: task.name,
                icon: task.icon,
                priority: Math.random() > 0.8 ? 'high' : 'normal'
            });

            this.sequenceIndex++;

            // Schedule next task
            const delay = task.delay + (Math.random() * 500 - 250); // Add some variance
            this.simulationInterval = setTimeout(() => this.runNextTask(), delay);
        } else {
            // Sequence complete, start a new one after a pause
            const pauseDuration = 1000 + Math.random() * 2000;
            this.simulationInterval = setTimeout(() => this.startRandomSimulation(), pauseDuration);
        }
    }

    // Scenario methods for more complex simulations

    codeReviewScenario() {
        return [
            { type: 'message', text: 'Starting code review...' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/main.js' },
            { type: 'task', name: 'Analyze', icon: '🔬', details: 'Checking patterns' },
            { type: 'task', name: 'Search code', icon: '🔍', query: 'TODO|FIXME' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/utils.js' },
            { type: 'task', name: 'Edit code', icon: '✏️', details: 'Fix lint issues' },
            { type: 'message', text: 'Code review complete!' }
        ];
    }

    bugFixScenario() {
        return [
            { type: 'message', text: 'Investigating bug...' },
            { type: 'task', name: 'Search code', icon: '🔍', query: 'error handling' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/api.js' },
            { type: 'task', name: 'Analyze', icon: '🔬', details: 'Root cause analysis' },
            { type: 'task', name: 'Edit code', icon: '✏️', details: 'Apply fix' },
            { type: 'task', name: 'Run tests', icon: '🧪', details: 'Verify fix' },
            { type: 'message', text: 'Bug fixed!' }
        ];
    }

    featureDevScenario() {
        return [
            { type: 'message', text: 'Implementing new feature...' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/index.js' },
            { type: 'task', name: 'Search code', icon: '🔍', query: 'existing patterns' },
            { type: 'task', name: 'Edit code', icon: '✏️', file: 'src/feature.js' },
            { type: 'task', name: 'Edit code', icon: '✏️', file: 'src/index.js' },
            { type: 'task', name: 'Run tests', icon: '🧪' },
            { type: 'task', name: 'Build project', icon: '🔨' },
            { type: 'message', text: 'Feature complete!' }
        ];
    }

    refactoringScenario() {
        return [
            { type: 'message', text: 'Refactoring codebase...' },
            { type: 'task', name: 'Search code', icon: '🔍', query: 'deprecated patterns' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/old.js' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'src/new.js' },
            { type: 'task', name: 'Edit code', icon: '✏️', details: 'Update imports' },
            { type: 'task', name: 'Edit code', icon: '✏️', details: 'Modernize syntax' },
            { type: 'task', name: 'Run tests', icon: '🧪', details: 'Ensure compatibility' },
            { type: 'message', text: 'Refactoring complete!' }
        ];
    }

    testingScenario() {
        return [
            { type: 'message', text: 'Running test suite...' },
            { type: 'task', name: 'Read file', icon: '📄', file: 'tests/setup.js' },
            { type: 'task', name: 'Run tests', icon: '🧪', details: 'Unit tests' },
            { type: 'task', name: 'Analyze', icon: '🔬', details: 'Coverage report' },
            { type: 'task', name: 'Edit code', icon: '✏️', details: 'Add missing tests' },
            { type: 'task', name: 'Run tests', icon: '🧪', details: 'Full suite' },
            { type: 'message', text: 'All tests passing!' }
        ];
    }

    // Inject custom task for external integration testing
    injectCustomTask(taskData) {
        if (this.isRunning) {
            this.game.queueTask({
                id: Date.now() + Math.random(),
                ...taskData
            });
        }
    }
}
