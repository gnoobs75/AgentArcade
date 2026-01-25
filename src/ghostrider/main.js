// GhostRider - AC-130 Gunship Simulator Entry Point
import { GhostRiderGame } from './GhostRiderGame.js';
import { GameConnector } from '../shared/GameConnector.js';
import { DemoMode } from '../shared/DemoMode.js';
import { GameUI } from '../shared/GameUI.js';
import { HelpSystem } from '../shared/HelpSystem.js';

class GhostRiderApp {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.game = null;
        this.connector = null;
        this.demoMode = null;
        this.gameUI = null;
        this.helpSystem = null;
        this.lastTime = 0;
        this.missionStartTime = Date.now();

        // Mode states
        this.mode = 'zen'; // 'live', 'demo', 'zen'
        this.isConnected = false;

        // Meme viewer system
        this.memes = [];
        this.currentMemeIndex = 0;
        this.lastMemeKillCount = 0;
        this.memeKillInterval = 10; // Show meme every 10 kills

        this.init();
    }

    async init() {
        // Initialize the game
        this.game = new GhostRiderGame(this.canvas, this.ctx);

        this.setupHelp();
        this.setupControls();
        this.setupUI();
        this.setupGameUI();
        this.setupMemeViewer();

        // Load saved layout positions
        this.loadSavedLayout();

        // Start in Zen mode by default (AI plays, demo data)
        this.startZenMode();

        // Try to connect to live server in background
        this.checkServerAvailability();

        // Start the game
        this.game.start();
        this.gameLoop();
        this.updateHUD();
    }

    setupHelp() {
        this.helpSystem = new HelpSystem({
            title: 'GHOSTRIDER - AC-130 Operations',
            theme: 'military'
        });

        this.helpSystem.setContent(HelpSystem.createGameHelp(
            'AC-130 Gunship Simulator',
            'Engage ground targets from an orbiting AC-130 Spooky II gunship. Watch as Claude Code activity spawns enemy targets that get eliminated by the AI gunner, or take manual control.',
            [
                {
                    title: 'Weapons',
                    type: 'metrics',
                    metrics: [
                        { name: '25mm GAU-12', description: 'Gatling gun - High ROF, infantry' },
                        { name: '40mm Bofors', description: 'Cannon - Medium ROF, vehicles' },
                        { name: '105mm Howitzer', description: 'Heavy - Slow ROF, bunkers' }
                    ]
                },
                {
                    title: 'Visual Modes (V to cycle)',
                    type: 'metrics',
                    metrics: [
                        { name: 'WHOT', description: 'White Hot thermal' },
                        { name: 'BHOT', description: 'Black Hot thermal' },
                        { name: 'TV', description: 'Daylight camera' },
                        { name: 'IR', description: 'Night vision green' },
                        { name: 'FLIR+', description: 'Enhanced heat gradient' }
                    ]
                },
                {
                    title: 'Game Modes',
                    type: 'list',
                    items: [
                        'ZEN MODE: AI gunner plays automatically, auto-switches modes',
                        'DEMO MODE: Simulated events, you control manually',
                        'LIVE MODE: Real Claude Code events, you control manually'
                    ]
                },
                {
                    title: 'Controls',
                    type: 'list',
                    items: [
                        'Mouse: Aim crosshair (when not in Zen)',
                        'Left Click / Space: Fire weapon',
                        '1/2/3: Select weapon',
                        'V or C: Cycle visual/camera mode',
                        '+/-: Zoom in/out',
                        'M: Toggle sound',
                        'Z: Layout edit mode (drag panels)'
                    ]
                }
            ]
        ));

        this.helpSystem.create(document.body);
    }

    setupControls() {
        // Resume audio on first interaction (browser requirement)
        const resumeAudio = () => {
            this.game.sounds.resume();
            document.removeEventListener('click', resumeAudio);
            document.removeEventListener('keydown', resumeAudio);
        };
        document.addEventListener('click', resumeAudio);
        document.addEventListener('keydown', resumeAudio);

        // Layout edit mode state
        this.layoutEditMode = false;

        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            switch (e.key.toLowerCase()) {
                case 'h':
                case '?':
                    this.helpSystem.toggle();
                    break;
                case 'm':
                    const soundEnabled = this.game.sounds.toggle();
                    this.showNotification(soundEnabled ? 'AUDIO: ENABLED' : 'AUDIO: DISABLED');
                    if (soundEnabled) {
                        this.game.sounds.startAmbient();
                    }
                    break;
                case 'v':
                case 'c':
                    // C key also cycles visual mode (camera) - works in all modes including Zen
                    this.game.cycleVisualMode();
                    this.updateModeIndicator();
                    break;
                case 'z':
                    // Toggle layout edit mode
                    this.toggleLayoutEditMode();
                    break;
                case '+':
                case '=':
                    this.game.zoomIn();
                    this.updateZoomIndicator();
                    break;
                case '-':
                case '_':
                    this.game.zoomOut();
                    this.updateZoomIndicator();
                    break;
                case '1':
                    this.game.selectWeapon(0);
                    this.updateWeaponDisplay();
                    break;
                case '2':
                    this.game.selectWeapon(1);
                    this.updateWeaponDisplay();
                    break;
                case '3':
                    this.game.selectWeapon(2);
                    this.updateWeaponDisplay();
                    break;
                case ' ':
                    if (this.mode !== 'zen') {
                        this.game.toggleFiring();
                    }
                    e.preventDefault();
                    break;
                case 'escape':
                    if (this.layoutEditMode) {
                        this.toggleLayoutEditMode();
                    } else if (this.helpSystem.isVisible) {
                        this.helpSystem.hide();
                    } else {
                        window.location.href = 'index.html';
                    }
                    break;
            }
        });

        // Mouse wheel for zoom
        this.canvas.addEventListener('wheel', (e) => {
            if (e.deltaY < 0) {
                this.game.zoomIn();
            } else {
                this.game.zoomOut();
            }
            this.updateZoomIndicator();
            e.preventDefault();
        });

        // Mouse movement (only in non-zen modes)
        this.canvas.addEventListener('mousemove', (e) => {
            if (this.mode !== 'zen') {
                const rect = this.canvas.getBoundingClientRect();
                this.game.updateCrosshair(
                    e.clientX - rect.left,
                    e.clientY - rect.top
                );
            }
        });

        // Mouse click for firing (only in non-zen modes)
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0 && this.mode !== 'zen') {
                this.game.startFiring();
            }
        });

        this.canvas.addEventListener('mouseup', (e) => {
            if (e.button === 0 && this.mode !== 'zen') {
                this.game.stopFiring();
            }
        });

        this.canvas.addEventListener('mouseleave', () => {
            if (this.mode !== 'zen') {
                this.game.stopFiring();
            }
        });
    }

    setupUI() {
        // Help button
        const helpBtn = document.getElementById('helpBtn');
        if (helpBtn) helpBtn.addEventListener('click', () => this.helpSystem.toggle());

        // Sound button
        const soundBtn = document.getElementById('soundBtn');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const soundOn = this.game.sounds.toggle();
                soundBtn.textContent = soundOn ? '\u{1F50A}' : '\u{1F507}';
                if (soundOn) {
                    this.game.sounds.startAmbient();
                }
            });
        }

        // Demo Mode button
        const demoBtn = document.getElementById('demoBtn');
        if (demoBtn) {
            demoBtn.addEventListener('click', () => this.startDemoMode());
        }

        // Zen Mode button
        const zenBtn = document.getElementById('zenBtn');
        if (zenBtn) {
            zenBtn.addEventListener('click', () => this.startZenMode());
        }

        // Weapon selection clicks
        document.querySelectorAll('.weapon-row').forEach((row, index) => {
            row.addEventListener('click', () => {
                this.game.selectWeapon(index);
                this.updateWeaponDisplay();
            });
        });

        // Mode key clicks
        document.querySelectorAll('.mode-key').forEach((key) => {
            key.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent canvas from getting the click
                const mode = key.dataset.mode;
                if (mode) {
                    this.game.setVisualMode(mode);
                    this.updateModeIndicator();
                }
            });
        });

        // Zoom key clicks
        document.querySelectorAll('.zoom-key').forEach((key) => {
            key.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent canvas from getting the click
                const zoom = parseFloat(key.dataset.zoom);
                this.game.setZoom(zoom);
                this.updateZoomIndicator();
            });
        });
    }

    setupGameUI() {
        // Initialize GameUI for telemetry display
        this.gameUI = new GameUI(this.game, {
            showRepositories: true,
            showTokenDashboard: true,
            showTimeline: true,
            showGamification: true,
            theme: 'military'
        });

        // Connect GameUI to game events
        this.game.on('taskQueued', (task) => {
            this.gameUI.onTaskQueued(task);
            this.updateFactionPanel();
            this.updateToolActivity();
        });

        this.game.on('targetDestroyed', (data) => {
            this.gameUI.logEvent(data.task, 'eliminated');
            this.addKillFeedEntry(data);
            this.updateKillBoard();
            this.updateFactionPanel();

            // Check for meme trigger (every 10 kills)
            this.checkMemeTrigger();
        });

        this.game.on('scoreUpdate', (score) => {
            document.getElementById('totalScore').textContent = this.formatNumber(score);
        });

        this.game.on('killStatsUpdate', (stats) => {
            this.updateKillBreakdown(stats);
        });

        this.game.on('visualModeChanged', (mode) => {
            this.updateModeIndicator();
        });

        this.game.on('weaponChanged', (weapon) => {
            this.updateWeaponDisplay();
        });

        this.game.on('companyRegistered', (data) => {
            this.gameUI.addRepository(data);
            this.updateFactionPanel();
        });

        this.game.on('zenModeChanged', (enabled) => {
            this.showNotification(enabled ? 'ZEN MODE: AI GUNNER ACTIVE' : 'MANUAL CONTROL');
        });

        this.game.on('bunkerDeployed', ({ bunker, faction }) => {
            this.addKillFeedEntry({
                typeName: `${faction.name} BUNKER`,
                points: 'NEW'
            });
        });

        this.game.on('bunkerRespawned', ({ bunker, faction, level }) => {
            this.showNotification(`REINFORCEMENTS: ${faction.name} LVL ${level + 1}`, 'warning');
            this.addKillFeedEntry({
                typeName: `${faction.name} REINFORCED`,
                points: `LVL${level + 1}`
            });
        });

        this.game.on('bunkerDestroyed', ({ bunker, faction }) => {
            this.showNotification(`BUNKER DESTROYED: ${faction.name}`, 'success');
        });
    }

    updateFactionPanel() {
        const factionList = document.getElementById('factionList');
        if (!factionList) return;

        const factions = this.game.targetManager.getFactions();

        if (factions.length === 0) {
            factionList.innerHTML = `
                <div class="no-factions">
                    <div class="no-factions-icon">&#128269;</div>
                    <div>SCANNING FOR HOSTILES</div>
                    <div class="no-factions-hint">Awaiting Claude activity...</div>
                </div>
            `;
            return;
        }

        // Sort by kills (most dangerous first)
        factions.sort((a, b) => b.kills - a.kills);

        factionList.innerHTML = factions.map(faction => {
            const maxKills = Math.max(...factions.map(f => f.kills), 1);
            const barPercent = (faction.kills / maxKills) * 100;

            return `
                <div class="faction-card" style="border-left-color: ${faction.color}">
                    <div class="faction-name">
                        <span class="icon">&#128188;</span>
                        <span>${this.truncateName(faction.name, 18)}</span>
                    </div>
                    <div class="faction-stats">
                        <span class="kills">&#128128; ${faction.kills}</span>
                        <span class="active">&#127919; ${faction.active}</span>
                        <span>Total: ${faction.total}</span>
                    </div>
                    <div class="faction-bar">
                        <div class="faction-bar-fill" style="width: ${barPercent}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    updateKillBoard() {
        const totalKills = document.getElementById('totalKills');
        const totalScore = document.getElementById('totalScore');
        const activeTargets = document.getElementById('activeTargets');

        if (totalKills) totalKills.textContent = this.game.kills;
        if (totalScore) totalScore.textContent = this.formatNumber(this.game.score);
        if (activeTargets) activeTargets.textContent = this.game.targetManager.getTargetCount();
    }

    updateKillBreakdown(stats) {
        const elements = {
            killsInfantry: stats.infantry || 0,
            killsVehicles: stats.vehicles || 0,
            killsArmor: stats.armor || 0,
            killsStructures: stats.structures || 0,
            killsErrors: stats.errors || 0
        };

        for (const [id, value] of Object.entries(elements)) {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        }
    }

    updateToolActivity() {
        const toolActivity = document.getElementById('toolActivity');
        if (!toolActivity) return;

        const toolCounts = this.game.targetManager.getToolCounts();
        const entries = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);

        if (entries.length === 0) {
            toolActivity.innerHTML = '<div class="tool-row"><span class="tool-name">---</span></div>';
            return;
        }

        const maxCount = Math.max(...entries.map(e => e[1]), 1);

        toolActivity.innerHTML = entries.map(([tool, count]) => {
            const percent = (count / maxCount) * 100;
            return `
                <div class="tool-row">
                    <span class="tool-name">${tool}</span>
                    <div class="tool-bar"><div class="tool-fill" style="width: ${percent}%"></div></div>
                    <span class="tool-count">${count}</span>
                </div>
            `;
        }).join('');
    }

    truncateName(name, maxLen) {
        if (name.length <= maxLen) return name;
        return name.substring(0, maxLen - 2) + '..';
    }

    // Check if server is available
    async checkServerAvailability() {
        try {
            await GameConnector.checkServer();
            // Server available - Zen mode can connect to live events
        } catch (e) {
            // Server not available - Zen mode will use demo fallback
        }
    }

    // Start Zen Mode - AI plays, waits for REAL Claude events (or demo fallback)
    async startZenMode() {
        this.stopCurrentMode();
        this.mode = 'zen';
        this.updateModeButtons();

        // Enable AI gunner and auto mode switching
        this.game.setZenMode(true);

        this.updateConnectionStatus('CONNECTING...');

        // Try to connect to live server for real events
        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    this.isConnected = true;
                    this.updateConnectionStatus('ZEN LIVE');
                    this.showNotification('ZEN MODE: AWAITING TARGETS');
                });

                this.connector.onEvent('disconnected', () => {
                    this.isConnected = false;
                    this.updateConnectionStatus('ZEN OFFLINE');
                    this.showNotification('CONNECTION LOST - No new targets');
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    if (event.globalMetrics) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    this.game.triggerCelebration('achievement', event);
                });

                this.connector.onEvent('after_action_report', (event) => {
                    this.displayAfterActionReport(event);
                });

                await this.connector.connect();
                this.showNotification('ZEN MODE: AI GUNNER LIVE');
            } else {
                // No server - fall back to demo for showcase
                this.startZenDemoFallback();
            }
        } catch (e) {
            // Connection failed - fall back to demo
            this.startZenDemoFallback();
        }
    }

    // Fallback to demo mode if no live server (for showcasing)
    startZenDemoFallback() {
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false,
            projectCount: 6,
            gitCommandFrequency: 0.1,
            errorFrequency: 0.02,
            baseSpawnDelay: 4000,      // Slower spawning
            minSpawnDelay: 2000
        });

        this.demoMode.demoProjects.forEach(project => {
            this.gameUI.addRepository({
                name: project.name,
                color: project.color
            });
        });

        this.demoMode.start();
        this.showNotification('ZEN MODE: DEMO (No server)');
        this.updateConnectionStatus('ZEN DEMO');
    }

    // Start Demo Mode - manual control, demo events
    startDemoMode() {
        this.stopCurrentMode();
        this.mode = 'demo';
        this.updateModeButtons();

        // Disable AI gunner
        this.game.setZenMode(false);
        this.game.setAIEnabled(false);

        // Start demo mode for events
        this.demoMode = new DemoMode(this.game, {
            waveEnabled: false,
            projectCount: 6,
            gitCommandFrequency: 0.1,
            errorFrequency: 0.02,
            baseSpawnDelay: 2500,
            minSpawnDelay: 1000
        });

        this.demoMode.demoProjects.forEach(project => {
            this.gameUI.addRepository({
                name: project.name,
                color: project.color
            });
        });

        this.demoMode.start();
        this.showNotification('DEMO MODE: MANUAL CONTROL');
        this.updateConnectionStatus('DEMO');
    }

    // Start Live Mode - manual control, real events
    async startLiveMode() {
        this.stopCurrentMode();
        this.mode = 'live';
        this.updateModeButtons();

        // Disable AI gunner
        this.game.setZenMode(false);
        this.game.setAIEnabled(false);

        this.updateConnectionStatus('CONNECTING...');

        try {
            const serverAvailable = await GameConnector.checkServer();

            if (serverAvailable) {
                this.connector = new GameConnector(this.game);

                this.connector.onEvent('connected', () => {
                    this.isConnected = true;
                    this.updateConnectionStatus('UPLINK');
                    this.showNotification('SATELLITE UPLINK ESTABLISHED');
                });

                this.connector.onEvent('disconnected', () => {
                    this.isConnected = false;
                    this.updateConnectionStatus('NO SIGNAL');
                    this.showNotification('CONNECTION LOST - Switch to Demo or Zen');
                });

                this.connector.onEvent('tool', ({ task, event }) => {
                    if (event.globalMetrics) {
                        this.gameUI.updateSessionMetrics(event.sessionMetrics, event.globalMetrics);
                    }
                });

                this.connector.onEvent('achievement', (event) => {
                    this.game.triggerCelebration('achievement', event);
                    this.gameUI.onCelebration({ type: 'achievement', data: event });
                });

                this.connector.onEvent('after_action_report', (event) => {
                    this.displayAfterActionReport(event);
                });

                await this.connector.connect();
            } else {
                this.showNotification('SERVER UNAVAILABLE - Starting Demo');
                this.startDemoMode();
            }
        } catch (e) {
            this.showNotification('CONNECTION FAILED - Starting Demo');
            this.startDemoMode();
        }
    }

    // Stop current mode
    stopCurrentMode() {
        if (this.demoMode) {
            this.demoMode.stop();
            this.demoMode = null;
        }
        if (this.connector) {
            this.connector.disconnect();
            this.connector = null;
        }
        this.isConnected = false;
    }

    // Update mode button states
    updateModeButtons() {
        const demoBtn = document.getElementById('demoBtn');
        const zenBtn = document.getElementById('zenBtn');

        [demoBtn, zenBtn].forEach(btn => {
            if (btn) btn.classList.remove('active');
        });

        if (this.mode === 'demo' && demoBtn) demoBtn.classList.add('active');
        if (this.mode === 'zen' && zenBtn) zenBtn.classList.add('active');
    }

    updateConnectionStatus(status) {
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            const isConnected = status === 'UPLINK' || status === 'ZEN LIVE' || status.includes('LIVE');
            statusEl.innerHTML = `<span class="status-dot ${isConnected ? 'connected' : 'disconnected'}"></span> ${status}`;
        }
    }

    gameLoop() {
        const now = performance.now();
        const deltaTime = now - this.lastTime;
        this.lastTime = now;

        this.game.update(deltaTime);
        this.game.render();

        requestAnimationFrame(() => this.gameLoop());
    }

    updateHUD() {
        setInterval(() => {
            // Update heading
            const headingEl = document.getElementById('heading');
            if (headingEl) {
                headingEl.textContent = Math.floor(this.game.heading).toString().padStart(3, '0');
            }

            // Update visual mode
            const modeEl = document.getElementById('visualMode');
            if (modeEl) {
                modeEl.textContent = this.game.visualMode;
            }

            // Update zoom level
            const zoomEl = document.getElementById('zoomLevel');
            if (zoomEl) {
                zoomEl.textContent = this.game.zoom;
            }

            // Update mission time
            const timeEl = document.getElementById('missionTime');
            if (timeEl) {
                const elapsed = Date.now() - this.missionStartTime;
                const hours = Math.floor(elapsed / 3600000).toString().padStart(2, '0');
                const minutes = Math.floor((elapsed % 3600000) / 60000).toString().padStart(2, '0');
                const seconds = Math.floor((elapsed % 60000) / 1000).toString().padStart(2, '0');
                timeEl.textContent = `${hours}:${minutes}:${seconds}`;
            }

            // Update orbit indicator
            this.updateOrbitIndicator();

            // Update weapon ammo displays
            this.updateAmmoDisplays();

            // Update target info
            this.updateTargetInfo();

            // Update kill board
            this.updateKillBoard();

            // Update accuracy
            const accuracyEl = document.getElementById('accuracy');
            if (accuracyEl) {
                const accuracy = this.game.weaponSystem.getAccuracy();
                accuracyEl.textContent = `${Math.round(accuracy * 100)}%`;
            }

            // Update mission rating
            const ratingEl = document.getElementById('missionRating');
            if (ratingEl) {
                const rating = this.calculateRating();
                ratingEl.textContent = rating;
                ratingEl.className = `rating ${rating.toLowerCase()}`;
            }

            // Update demo mode metrics
            if (this.demoMode && this.demoMode.isRunning) {
                const metrics = this.demoMode.getSessionMetrics();
                this.gameUI.updateSessionMetrics(metrics, metrics);
            }

            // Update weapon heat display
            this.updateWeaponHeat();

            // Update graveyard
            this.updateGraveyard();

            // Update telemetry
            this.updateTelemetry();

            // Update achievements/rank
            this.updateCommendations();
        }, 100);
    }

    updateWeaponHeat() {
        const heat = this.game.getWeaponHeat();

        const heatElements = ['heat25mm', 'heat40mm', 'heat105mm'];
        heatElements.forEach((id, index) => {
            const el = document.getElementById(id);
            if (el) {
                const heatVal = heat[index] || 0;
                el.style.width = `${heatVal}%`;

                // Update heat color class
                el.classList.remove('warm', 'hot');
                if (heatVal > 80) {
                    el.classList.add('hot');
                } else if (heatVal > 50) {
                    el.classList.add('warm');
                }
            }
        });

        // Update blueprint weapon positions
        const wpnPositions = ['wpn25mmPos', 'wpn40mmPos', 'wpn105mmPos'];
        wpnPositions.forEach((id, index) => {
            const el = document.getElementById(id);
            if (el) {
                const heatVal = heat[index] || 0;
                el.classList.remove('hot', 'overheat');
                if (heatVal > 80) {
                    el.classList.add('overheat');
                } else if (heatVal > 50) {
                    el.classList.add('hot');
                }
            }
        });
    }

    updateGraveyard() {
        const factions = this.game.targetManager.getFactions();

        // Render tombstones for each faction - centered, expanding outward
        const tombstonesEl = document.getElementById('graveyardTombstones');
        if (tombstonesEl) {
            if (factions.length === 0) {
                tombstonesEl.innerHTML = '<div class="no-casualties">Awaiting targets...</div>';
            } else {
                const now = Date.now();
                // Sort by ghosts (most casualties first)
                const sorted = [...factions].sort((a, b) => (b.ghosts || 0) - (a.ghosts || 0));

                // Interleave tombstones to expand from center: [0] center, [1] right, [2] left, [3] right...
                const interleaved = [];
                const left = [];
                const right = [];
                sorted.forEach((faction, i) => {
                    if (i === 0) {
                        interleaved.push(faction); // First one goes center
                    } else if (i % 2 === 1) {
                        right.push(faction); // Odd indices go right
                    } else {
                        left.unshift(faction); // Even indices go left (prepend)
                    }
                });
                const orderedFactions = [...left, ...interleaved, ...right];

                tombstonesEl.innerHTML = orderedFactions.map(faction => {
                    const ghosts = faction.ghosts || 0;
                    const kills = faction.kills || 0;
                    // Show full name up to 12 chars
                    const repoName = faction.name.length > 12 ? faction.name.substring(0, 11) + '.' : faction.name;

                    // Check if faction has recent activity (within 5 seconds)
                    const isActive = faction.lastActivity && (now - faction.lastActivity) < 5000;

                    // Tombstone gets more elaborate with more kills
                    let tombClass = ghosts > 50 ? 'tombstone elaborate' :
                                    ghosts > 20 ? 'tombstone weathered' : 'tombstone';
                    if (isActive) tombClass += ' active';

                    return `
                        <div class="${tombClass}" style="border-bottom-color: ${faction.color}">
                            <div class="tombstone-top">&#9760;</div>
                            <div class="tombstone-name" style="color: ${faction.color}">${repoName}</div>
                            <div class="tombstone-stats">
                                <div class="tombstone-souls">${ghosts}</div>
                                <div class="tombstone-kills">${kills} KIA</div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // Set graveyard position for ghost targeting (now at bottom)
        const graveyardPanel = document.getElementById('graveyardPanel');
        if (graveyardPanel) {
            const rect = graveyardPanel.getBoundingClientRect();
            const canvasRect = this.canvas.getBoundingClientRect();
            this.game.targetManager.setGraveyardPosition(
                rect.left - canvasRect.left + 50,
                rect.top - canvasRect.top + rect.height / 2
            );
        }
    }

    updateOrbitIndicator() {
        const marker = document.getElementById('aircraftPos');
        if (marker) {
            const angle = this.game.orbitAngle;
            const cx = 30 + Math.cos(angle) * 25;
            const cy = 30 + Math.sin(angle) * 25;
            marker.setAttribute('cx', cx);
            marker.setAttribute('cy', cy);
        }
    }

    updateAmmoDisplays() {
        const weapons = this.game.weaponSystem.weapons;
        weapons.forEach((weapon, index) => {
            const fillEl = document.getElementById(`ammo${index + 1}`);
            const countEl = document.getElementById(`ammoCount${index + 1}`);
            const isReloading = this.game.weaponSystem.isReloading(index);

            if (fillEl) {
                if (isReloading) {
                    // Show reload progress
                    const reloadPercent = this.game.weaponSystem.getReloadProgress(index) * 100;
                    fillEl.style.width = `${reloadPercent}%`;
                    fillEl.classList.remove('low', 'critical');
                    fillEl.classList.add('reloading');
                } else {
                    const percent = (weapon.ammo / weapon.maxAmmo) * 100;
                    fillEl.style.width = `${percent}%`;
                    fillEl.classList.remove('low', 'critical', 'reloading');
                    if (percent < 10) {
                        fillEl.classList.add('critical');
                    } else if (percent < 25) {
                        fillEl.classList.add('low');
                    }
                }
            }

            if (countEl) {
                if (isReloading) {
                    const percent = Math.floor(this.game.weaponSystem.getReloadProgress(index) * 100);
                    countEl.textContent = `RLD ${percent}%`;
                    countEl.classList.add('reloading');
                } else {
                    countEl.textContent = weapon.ammo;
                    countEl.classList.remove('reloading');
                }
            }
        });

        // Update cooldown bar
        const cooldownEl = document.getElementById('cooldownFill');
        if (cooldownEl) {
            const cooldown = this.game.weaponSystem.getCooldownPercent();
            cooldownEl.style.width = `${cooldown * 100}%`;
        }
    }

    updateWeaponDisplay() {
        const currentIndex = this.game.weaponSystem.currentIndex;
        document.querySelectorAll('.weapon-row').forEach((row, index) => {
            const selector = row.querySelector('.weapon-selector');
            if (index === currentIndex) {
                row.classList.add('active');
                selector.textContent = '\u25B6';
            } else {
                row.classList.remove('active');
                selector.innerHTML = '&nbsp;';
            }
        });
    }

    updateModeIndicator() {
        const currentMode = this.game.visualMode;
        document.querySelectorAll('.mode-key').forEach((key) => {
            const mode = key.dataset.mode;
            key.classList.toggle('active', mode === currentMode);
        });
    }

    updateZoomIndicator() {
        const currentZoom = this.game.zoom;
        document.querySelectorAll('.zoom-key').forEach((key) => {
            const zoom = parseFloat(key.dataset.zoom);
            key.classList.toggle('active', zoom === currentZoom);
        });
    }

    updateTargetInfo() {
        const target = this.game.targetManager.getTargetUnderCrosshair(
            this.game.crosshair.x,
            this.game.crosshair.y
        );

        // Also show AI's current target in Zen mode
        const aiTarget = this.mode === 'zen' ? this.game.aiGunner.currentTarget : null;
        const displayTarget = target || aiTarget;

        const typeEl = document.getElementById('targetType');
        const classEl = document.getElementById('targetClass');
        const distEl = document.getElementById('targetDist');
        const statusEl = document.getElementById('targetStatus');
        const factionEl = document.getElementById('targetFaction');

        if (displayTarget) {
            if (typeEl) {
                typeEl.textContent = displayTarget.isError ? 'ERROR!' : 'HOSTILE';
                typeEl.className = displayTarget.isError ? 'target-value error' : 'target-value hostile';
            }
            if (classEl) classEl.textContent = displayTarget.typeName.toUpperCase();
            if (distEl) distEl.textContent = `${Math.floor(displayTarget.distance)}m`;
            if (factionEl) {
                factionEl.textContent = this.truncateName(displayTarget.project || '---', 12);
                if (displayTarget.faction) {
                    factionEl.style.color = displayTarget.faction.color;
                }
            }
            if (statusEl) {
                if (this.mode === 'zen' && aiTarget) {
                    const lockPercent = Math.min(100, (this.game.aiGunner.targetLockTime / this.game.aiGunner.minLockTime) * 100);
                    statusEl.textContent = lockPercent >= 100 ? 'LOCKED' : `LOCKING ${Math.floor(lockPercent)}%`;
                } else {
                    statusEl.textContent = 'TRACKING';
                }
            }
        } else {
            if (typeEl) {
                typeEl.textContent = 'NO TARGET';
                typeEl.className = 'target-value';
            }
            if (classEl) classEl.textContent = '---';
            if (distEl) distEl.textContent = '---';
            if (factionEl) {
                factionEl.textContent = '---';
                factionEl.style.color = '';
            }
            if (statusEl) statusEl.textContent = 'SCANNING';
        }

        // Update active targets count
        const activeTargets = document.getElementById('activeTargets');
        if (activeTargets) {
            activeTargets.textContent = this.game.targetManager.getTargetCount();
        }
    }

    calculateRating() {
        const kills = this.game.kills;
        const accuracy = this.game.weaponSystem.getAccuracy();

        if (kills < 5) return 'C';
        if (kills < 15) return 'B';
        if (accuracy > 0.7 && kills > 50) return 'S';
        if (accuracy > 0.5 && kills > 30) return 'A';
        return 'B';
    }

    addKillFeedEntry(data) {
        const feed = document.getElementById('killFeed');
        if (!feed) return;

        const entry = document.createElement('div');
        entry.className = 'kill-entry';
        entry.textContent = `ELIMINATED: ${data.typeName} (+${data.points})`;

        feed.insertBefore(entry, feed.firstChild);

        // Remove old entries
        while (feed.children.length > 8) {
            feed.removeChild(feed.lastChild);
        }

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (entry.parentNode) {
                entry.remove();
            }
        }, 5000);
    }

    showNotification(message, type = 'info') {
        const notif = document.getElementById('notification');
        if (notif) {
            notif.textContent = message;
            notif.className = `notification ${type}`;

            setTimeout(() => {
                notif.classList.add('hidden');
            }, 2500);
        }
    }

    // Display After Action Report popup on git push
    displayAfterActionReport(event) {
        const stats = event.stats;
        if (!stats) return;

        // Play dramatic sound
        this.game.sounds.playClick();

        // Flash screen briefly
        this.game.triggerScreenFlash('#00ff88', 0.2, 200);

        // Radio chatter announcement
        if (this.game.radioChatter) {
            setTimeout(() => {
                this.game.radioChatter.queueCallout([
                    { text: "Mission complete. Returning to base.", crew: 'pilot' },
                    { text: "Good work out there, Spooky.", crew: 'command' },
                    { text: "Uploading mission data now.", crew: 'fco' }
                ], 'high');
            }, 500);
        }

        // Create AAR popup
        const popup = document.createElement('div');
        popup.className = 'aar-popup';
        popup.innerHTML = `
            <div class="aar-header">
                <div class="aar-title">&#128230; AFTER ACTION REPORT</div>
                <div class="aar-subtitle">DEPLOYMENT: ${stats.project.toUpperCase()}</div>
            </div>
            <div class="aar-body">
                <div class="aar-section">
                    <div class="aar-section-title">MISSION SUMMARY</div>
                    <div class="aar-stats-grid">
                        <div class="aar-stat">
                            <div class="aar-stat-value">${stats.tasks || 0}</div>
                            <div class="aar-stat-label">OPERATIONS</div>
                        </div>
                        <div class="aar-stat">
                            <div class="aar-stat-value">${stats.commits || 0}</div>
                            <div class="aar-stat-label">COMMITS</div>
                        </div>
                        <div class="aar-stat">
                            <div class="aar-stat-value">${stats.durationFormatted || '0s'}</div>
                            <div class="aar-stat-label">DURATION</div>
                        </div>
                        <div class="aar-stat highlight">
                            <div class="aar-stat-value">${this.formatNumber(stats.score || 0)}</div>
                            <div class="aar-stat-label">POINTS</div>
                        </div>
                    </div>
                </div>
                <div class="aar-section">
                    <div class="aar-section-title">TOOL BREAKDOWN</div>
                    <div class="aar-tool-grid">
                        <div class="aar-tool-stat">
                            <span class="aar-tool-icon">&#128196;</span>
                            <span class="aar-tool-name">READ</span>
                            <span class="aar-tool-count">${stats.reads || 0}</span>
                        </div>
                        <div class="aar-tool-stat">
                            <span class="aar-tool-icon">&#9998;</span>
                            <span class="aar-tool-name">EDIT</span>
                            <span class="aar-tool-count">${stats.edits || 0}</span>
                        </div>
                        <div class="aar-tool-stat">
                            <span class="aar-tool-icon">&#9997;</span>
                            <span class="aar-tool-name">WRITE</span>
                            <span class="aar-tool-count">${stats.writes || 0}</span>
                        </div>
                        <div class="aar-tool-stat">
                            <span class="aar-tool-icon">&#128187;</span>
                            <span class="aar-tool-name">BASH</span>
                            <span class="aar-tool-count">${stats.bashes || 0}</span>
                        </div>
                    </div>
                </div>
                ${stats.errors > 0 ? `
                <div class="aar-section warning">
                    <div class="aar-section-title">&#9888; ERRORS ENCOUNTERED</div>
                    <div class="aar-error-count">${stats.errors}</div>
                </div>
                ` : `
                <div class="aar-section success">
                    <div class="aar-section-title">&#9989; CLEAN DEPLOYMENT</div>
                    <div class="aar-clean-message">No errors detected</div>
                </div>
                `}
            </div>
            <div class="aar-footer">
                <div class="aar-stamp">DEPLOYED TO REMOTE</div>
                <div class="aar-timestamp">${new Date().toLocaleTimeString()}</div>
            </div>
        `;

        document.body.appendChild(popup);

        // Animate in
        requestAnimationFrame(() => {
            popup.classList.add('visible');
        });

        // Auto-dismiss after 8 seconds
        setTimeout(() => {
            popup.classList.remove('visible');
            setTimeout(() => popup.remove(), 500);
        }, 8000);

        // Click to dismiss
        popup.addEventListener('click', () => {
            popup.classList.remove('visible');
            setTimeout(() => popup.remove(), 500);
        });
    }

    // === MEME VIEWER SYSTEM ===

    setupMemeViewer() {
        // Get DOM elements
        this.memePanel = document.getElementById('memePanel');
        this.memeImage = document.getElementById('memeImage');
        this.memeClose = document.getElementById('memeClose');

        if (!this.memePanel) return;

        // Close button handler
        if (this.memeClose) {
            this.memeClose.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hideMeme();
            });
        }

        // Make header draggable
        const memeHeader = this.memePanel.querySelector('.meme-header');
        if (memeHeader) {
            this.makeMemeViewerDraggable(memeHeader);
        }

        // Load memes
        this.loadMemes();
    }

    async loadMemes() {
        // List of meme files - we'll try to load from the memes directory
        // Since we can't dynamically scan directories in browser, we'll use a manifest approach
        // or try common filenames
        const memeFiles = [];

        // Try to load a manifest first
        try {
            const response = await fetch('/memes/manifest.json');
            if (response.ok) {
                const manifest = await response.json();
                this.memes = manifest.memes || manifest;
                console.log(`🎭 Loaded ${this.memes.length} memes from manifest`);
                return;
            }
        } catch (e) {
            // No manifest, try common patterns
        }

        // Fallback: try common image extensions with numbered and named patterns
        const extensions = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
        const commonNames = [
            'freedom', 'freedom2', 'america', 'murica', 'eagle', 'guns',
            'explosion', 'victory', 'win', 'rekt', 'gg', 'noob',
            'meme1', 'meme2', 'meme3', 'meme4', 'meme5',
            'meme6', 'meme7', 'meme8', 'meme9', 'meme10'
        ];

        // Try to detect available memes by testing image loads
        const testPromises = [];

        for (const name of commonNames) {
            for (const ext of extensions) {
                const path = `/memes/${name}.${ext}`;
                testPromises.push(this.testMemeExists(path));
            }
        }

        // Also try numbered patterns (1.png, 2.png, etc)
        for (let i = 1; i <= 20; i++) {
            for (const ext of extensions) {
                const path = `/memes/${i}.${ext}`;
                testPromises.push(this.testMemeExists(path));
            }
        }

        const results = await Promise.all(testPromises);
        this.memes = results.filter(path => path !== null);

        if (this.memes.length > 0) {
            console.log(`🎭 Found ${this.memes.length} memes:`, this.memes);
        } else {
            console.log('🎭 No memes found in /memes/ directory');
        }
    }

    testMemeExists(path) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(path);
            img.onerror = () => resolve(null);
            img.src = path;
        });
    }

    checkMemeTrigger() {
        const kills = this.game.kills;

        // Check if we've hit a 10-kill milestone
        if (kills > 0 && kills % this.memeKillInterval === 0 && kills !== this.lastMemeKillCount) {
            this.lastMemeKillCount = kills;
            this.showRandomMeme();
        }
    }

    showRandomMeme() {
        if (this.memes.length === 0) {
            console.log('🎭 No memes to show');
            return;
        }

        // Pick a random meme (different from current if possible)
        let newIndex = Math.floor(Math.random() * this.memes.length);
        if (this.memes.length > 1 && newIndex === this.currentMemeIndex) {
            newIndex = (newIndex + 1) % this.memes.length;
        }
        this.currentMemeIndex = newIndex;

        const memePath = this.memes[this.currentMemeIndex];
        this.showMeme(memePath);
    }

    showMeme(path) {
        if (!this.memePanel || !this.memeImage) return;

        // Set the image
        this.memeImage.src = path;

        // Play a sound effect
        this.game.sounds.playClick();

        // Show the panel with animation
        this.memePanel.classList.remove('hiding');
        this.memePanel.classList.add('visible');

        // Radio chatter for morale boost
        if (this.game.radioChatter) {
            const phrases = [
                { text: "Morale boost incoming!", crew: 'fco' },
                { text: "Nice shooting, have a meme.", crew: 'sensor' },
                { text: "Kill streak reward earned.", crew: 'command' },
                { text: "Outstanding work, Spooky.", crew: 'ground' }
            ];
            const phrase = phrases[Math.floor(Math.random() * phrases.length)];
            this.game.radioChatter.queueCallout([phrase], 'normal');
        }

        // Update kill counter in footer
        const counter = this.memePanel.querySelector('.meme-counter');
        if (counter) {
            counter.textContent = `${this.game.kills} KILLS - MORALE BOOST!`;
        }

        // Auto-hide after 6 seconds
        if (this._memeTimeout) {
            clearTimeout(this._memeTimeout);
        }
        this._memeTimeout = setTimeout(() => {
            this.hideMeme();
        }, 6000);
    }

    hideMeme() {
        if (!this.memePanel) return;

        this.memePanel.classList.add('hiding');
        setTimeout(() => {
            this.memePanel.classList.remove('visible', 'hiding');
        }, 300);

        if (this._memeTimeout) {
            clearTimeout(this._memeTimeout);
            this._memeTimeout = null;
        }
    }

    makeMemeViewerDraggable(handle) {
        let isDragging = false;
        let startX, startY, startLeft, startTop;

        const panel = this.memePanel;

        handle.addEventListener('mousedown', (e) => {
            if (e.target.closest('.meme-close')) return;

            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;

            const rect = panel.getBoundingClientRect();
            startLeft = rect.left;
            startTop = rect.top;

            panel.classList.add('dragging');
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            panel.style.left = (startLeft + dx) + 'px';
            panel.style.top = (startTop + dy) + 'px';
            panel.style.right = 'auto';
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                panel.classList.remove('dragging');
            }
        });
    }

    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    // Fire Control Computer Telemetry
    updateTelemetry() {
        const crosshair = this.game.crosshair;
        const canvas = this.game.canvas;
        const target = this.game.aiGunner.currentTarget;
        const weapon = this.game.weaponSystem.currentWeapon;

        // Calculate azimuth from crosshair position (0-360)
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const dx = crosshair.x - centerX;
        const dy = crosshair.y - centerY;
        const azimuth = ((Math.atan2(dx, -dy) * 180 / Math.PI) + 360) % 360;

        // Elevation based on distance from center (simulated)
        const distFromCenter = Math.sqrt(dx * dx + dy * dy);
        const elevation = -15 - (distFromCenter / 50);

        // Slant range (simulated altitude + ground distance)
        const baseAltitude = 2500;
        const groundDist = distFromCenter * 10;
        const slantRange = Math.sqrt(baseAltitude * baseAltitude + groundDist * groundDist);

        // Target velocity if tracking
        let velocity = 0;
        if (target) {
            velocity = Math.sqrt((target.vx || 0) ** 2 + (target.vy || 0) ** 2) * 10;
        }

        // Simulated wind (changes slowly)
        const windTime = Date.now() * 0.0001;
        const windSpeed = 8 + Math.sin(windTime) * 6;
        const windDirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const windDir = windDirs[Math.floor((windTime * 2) % 8)];

        // Lead calculation based on target movement
        const leadMils = velocity * 0.15;

        // Drift based on wind
        const drift = (windSpeed * 0.05).toFixed(1);
        const driftDir = dx > 0 ? 'R' : 'L';

        // Time of flight
        const tof = (slantRange / (weapon.projectileSpeed * 100)).toFixed(1);

        // Update DOM elements
        this.setTelemValue('telemAzimuth', `${azimuth.toFixed(1)}°`);
        this.setTelemValue('telemElevation', `${elevation.toFixed(1)}°`);
        this.setTelemValue('telemRange', `${Math.floor(slantRange)}m`);
        this.setTelemValue('telemVelocity', `${velocity.toFixed(1)} m/s`, velocity > 5 ? 'warning' : '');
        this.setTelemValue('telemWind', `${windDir} ${Math.floor(windSpeed)}kt`);
        this.setTelemValue('telemLead', `${leadMils > 0 ? '+' : ''}${leadMils.toFixed(1)} mils`);
        this.setTelemValue('telemDrift', `${driftDir} ${drift}°`);
        this.setTelemValue('telemTOF', `${tof}s`);

        // FCC status indicators
        const hasLock = target && this.game.aiGunner.targetLockTime > this.game.aiGunner.minLockTime;
        const isTracking = !!target;
        this.setFCCIndicator('fccLock', hasLock);
        this.setFCCIndicator('fccTrack', isTracking);
        this.setFCCIndicator('fccCompute', true);
    }

    setTelemValue(id, value, className = '') {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = value;
            el.className = 'telem-value' + (className ? ' ' + className : '');
        }
    }

    setFCCIndicator(id, active) {
        const el = document.getElementById(id);
        if (el) {
            el.classList.toggle('active', active);
        }
    }

    // COMMENDATIONS SYSTEM - Over-the-top American Military Awards
    updateCommendations() {
        const kills = this.game.kills;
        const score = this.game.score;

        // Rank progression (kill-based)
        const ranks = [
            { title: 'PRIVATE', stars: '☆', kills: 0 },
            { title: 'PFC', stars: '☆', kills: 5 },
            { title: 'CORPORAL', stars: '☆☆', kills: 15 },
            { title: 'SERGEANT', stars: '☆☆', kills: 30 },
            { title: 'STAFF SGT', stars: '☆☆☆', kills: 50 },
            { title: 'TECH SGT', stars: '☆☆☆', kills: 75 },
            { title: 'MASTER SGT', stars: '★', kills: 100 },
            { title: 'SENIOR MASTER', stars: '★☆', kills: 150 },
            { title: 'CHIEF MASTER', stars: '★★', kills: 200 },
            { title: '1ST LIEUTENANT', stars: '★★☆', kills: 300 },
            { title: 'CAPTAIN', stars: '★★★', kills: 400 },
            { title: 'MAJOR', stars: '★★★☆', kills: 500 },
            { title: 'LT COLONEL', stars: '★★★★', kills: 750 },
            { title: 'COLONEL', stars: '★★★★☆', kills: 1000 },
            { title: 'BRIGADIER GEN', stars: '★★★★★', kills: 1500 },
            { title: 'MAJOR GENERAL', stars: '★★★★★☆', kills: 2000 },
            { title: 'GENERAL', stars: '★★★★★★', kills: 3000 },
            { title: 'SUPREME COMMANDER', stars: '🦅★★★★★★🦅', kills: 5000 }
        ];

        // Find current rank
        let currentRank = ranks[0];
        let nextRank = ranks[1];
        for (let i = ranks.length - 1; i >= 0; i--) {
            if (kills >= ranks[i].kills) {
                currentRank = ranks[i];
                nextRank = ranks[i + 1] || null;
                break;
            }
        }

        // Update rank display
        const rankTitle = document.getElementById('rankTitle');
        const rankStars = document.querySelector('.rank-stars');
        if (rankTitle) rankTitle.textContent = currentRank.title;
        if (rankStars) rankStars.textContent = currentRank.stars;

        // Update progress bar
        const progressFill = document.getElementById('rankProgress');
        const progressLabel = document.getElementById('progressLabel');
        if (nextRank && progressFill && progressLabel) {
            const killsForNext = nextRank.kills - currentRank.kills;
            const killsProgress = kills - currentRank.kills;
            const percent = Math.min(100, (killsProgress / killsForNext) * 100);
            progressFill.style.width = `${percent}%`;
            progressLabel.textContent = `${kills} / ${nextRank.kills} KILLS TO ${nextRank.title}`;
        } else if (progressLabel) {
            progressLabel.textContent = 'MAX RANK ACHIEVED - LEGENDARY';
        }

        // Award ribbons and medals based on achievements
        this.updateRibbons(kills, score);
        this.updateMedals(kills, score);
    }

    updateRibbons(kills, score) {
        const ribbonsRack = document.getElementById('ribbonsRack');
        if (!ribbonsRack) return;

        const earnedRibbons = [];

        // Award ribbons based on achievements
        if (kills >= 1) earnedRibbons.push({ class: 'first-blood', title: 'First Blood' });
        if (kills >= 10) earnedRibbons.push({ class: 'combat-action', title: 'Combat Action Ribbon' });
        if (kills >= 25) earnedRibbons.push({ class: 'good-conduct', title: 'Good Conduct' });
        if (kills >= 50) earnedRibbons.push({ class: 'air-medal', title: 'Air Medal' });
        if (kills >= 100) earnedRibbons.push({ class: 'meritorious', title: 'Meritorious Service' });
        if (kills >= 200) earnedRibbons.push({ class: 'bronze-star', title: 'Bronze Star' });
        if (kills >= 500) earnedRibbons.push({ class: 'dfc', title: 'Distinguished Flying Cross' });
        if (kills >= 1000) earnedRibbons.push({ class: 'silver-star', title: 'Silver Star' });
        if (this.game.targetManager.killStats.errors >= 10) earnedRibbons.push({ class: 'error-hunter', title: 'Error Hunter' });
        if (score >= 10000) earnedRibbons.push({ class: 'kill-streak', title: 'Hot Streak' });

        ribbonsRack.innerHTML = earnedRibbons.map(r =>
            `<div class="ribbon ${r.class}" title="${r.title}"></div>`
        ).join('');
    }

    updateMedals(kills, score) {
        const medalsDisplay = document.getElementById('medalsDisplay');
        if (!medalsDisplay) return;

        const earnedMedals = [];

        // Prestigious medals for major achievements
        if (kills >= 100) {
            earnedMedals.push({
                ribbonColor: '#0000ff',
                discBg: 'linear-gradient(135deg, #cd7f32, #8b4513)',
                icon: '★',
                title: 'Bronze Star Medal'
            });
        }
        if (kills >= 300) {
            earnedMedals.push({
                ribbonColor: '#ff0000',
                discBg: 'linear-gradient(135deg, #c0c0c0, #808080)',
                icon: '★',
                title: 'Silver Star'
            });
        }
        if (kills >= 500) {
            earnedMedals.push({
                ribbonColor: '#0066cc',
                discBg: 'linear-gradient(135deg, #ffd700, #daa520)',
                icon: '✦',
                title: 'Distinguished Service Medal'
            });
        }
        if (kills >= 1000) {
            earnedMedals.push({
                ribbonColor: '#800080',
                discBg: 'linear-gradient(135deg, #ffd700, #ff8c00)',
                icon: '🦅',
                title: 'Medal of Honor'
            });
        }
        if (score >= 50000) {
            earnedMedals.push({
                ribbonColor: '#ffd700',
                discBg: 'linear-gradient(135deg, #ff4444, #8b0000)',
                icon: '💀',
                title: 'Death From Above'
            });
        }

        medalsDisplay.innerHTML = earnedMedals.map(m => `
            <div class="medal" title="${m.title}">
                <div class="medal-ribbon" style="background: ${m.ribbonColor}"></div>
                <div class="medal-disc" style="background: ${m.discBg}">${m.icon}</div>
            </div>
        `).join('');
    }

    // === LAYOUT EDIT MODE ===
    toggleLayoutEditMode() {
        this.layoutEditMode = !this.layoutEditMode;

        if (this.layoutEditMode) {
            this.enterLayoutEditMode();
        } else {
            this.exitLayoutEditMode();
        }
    }

    enterLayoutEditMode() {
        this.showNotification('LAYOUT EDIT MODE - Drag panels to reposition. Press Z or ESC to save & exit.', 'warning');
        document.body.classList.add('layout-edit-mode');

        // Make all draggable panels
        const draggablePanels = [
            { selector: '.weapon-panel', id: 'weapon-panel' },
            { selector: '.killboard-panel', id: 'killboard-panel' },
            { selector: '.commendations-panel', id: 'commendations-panel' },
            { selector: '.target-panel', id: 'target-panel' },
            { selector: '.blueprint-panel', id: 'blueprint-panel' },
            { selector: '.graveyard-panel', id: 'graveyard-panel' },
            { selector: '.orbit-indicator', id: 'orbit-indicator' },
            { selector: '.location-display', id: 'location-display' },
            { selector: '.faction-panel', id: 'faction-panel' },
            { selector: '.meme-panel', id: 'meme-panel' },
            { selector: '#gameCanvas', id: 'game-canvas' },
            { selector: '.hud-top', id: 'hud-top' },
            { selector: '.footer-controls', id: 'footer-controls' }
        ];

        draggablePanels.forEach(panel => {
            const el = document.querySelector(panel.selector);
            if (el) {
                this.makeDraggable(el, panel.id);
            }
        });

        // Load saved positions
        this.loadLayoutPositions();
    }

    exitLayoutEditMode() {
        this.showNotification('LAYOUT SAVED', 'info');
        document.body.classList.remove('layout-edit-mode');

        // Save all positions
        this.saveLayoutPositions();

        // Remove drag handlers
        const panels = document.querySelectorAll('.draggable-active');
        panels.forEach(el => {
            el.classList.remove('draggable-active');
            el.onmousedown = null;
        });
    }

    makeDraggable(element, id) {
        element.classList.add('draggable-active');
        element.dataset.layoutId = id;

        let isDragging = false;
        let startX, startY, startLeft, startTop;

        const handleMouseDown = (e) => {
            if (!this.layoutEditMode) return;
            if (e.target.closest('button, .control-btn, .mode-key, .zoom-key, .weapon-row')) return;

            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;

            const rect = element.getBoundingClientRect();
            startLeft = rect.left;
            startTop = rect.top;

            element.classList.add('dragging');
            e.preventDefault();
        };

        const handleMouseMove = (e) => {
            if (!isDragging) return;

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            // Update position using fixed positioning
            element.style.position = 'fixed';
            element.style.left = (startLeft + dx) + 'px';
            element.style.top = (startTop + dy) + 'px';
            element.style.right = 'auto';
            element.style.bottom = 'auto';
            element.style.transform = 'none';
        };

        const handleMouseUp = () => {
            if (isDragging) {
                isDragging = false;
                element.classList.remove('dragging');
            }
        };

        element.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        // Store handlers for cleanup
        element._layoutHandlers = { handleMouseDown, handleMouseMove, handleMouseUp };
    }

    saveLayoutPositions() {
        const positions = {};
        const panels = document.querySelectorAll('[data-layout-id]');

        panels.forEach(el => {
            const id = el.dataset.layoutId;
            const rect = el.getBoundingClientRect();
            positions[id] = {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height
            };
        });

        localStorage.setItem('ghostrider-layout', JSON.stringify(positions));
    }

    loadLayoutPositions() {
        try {
            const saved = localStorage.getItem('ghostrider-layout');
            if (!saved) return;

            const positions = JSON.parse(saved);

            Object.keys(positions).forEach(id => {
                const el = document.querySelector(`[data-layout-id="${id}"]`);
                if (el && positions[id]) {
                    el.style.position = 'fixed';
                    el.style.left = positions[id].left + 'px';
                    el.style.top = positions[id].top + 'px';
                    el.style.right = 'auto';
                    el.style.bottom = 'auto';
                    el.style.transform = 'none';
                }
            });
        } catch (e) {
            console.warn('Failed to load layout positions:', e);
        }
    }

    restoreDefaultLayout() {
        localStorage.removeItem('ghostrider-layout');
        location.reload();
    }

    // Load saved layout on page load (without entering edit mode)
    loadSavedLayout() {
        try {
            const saved = localStorage.getItem('ghostrider-layout');
            if (!saved) return;

            const positions = JSON.parse(saved);
            const panelMap = {
                'weapon-panel': '.weapon-panel',
                'killboard-panel': '.killboard-panel',
                'commendations-panel': '.commendations-panel',
                'target-panel': '.target-panel',
                'blueprint-panel': '.blueprint-panel',
                'graveyard-panel': '.graveyard-panel',
                'orbit-indicator': '.orbit-indicator',
                'location-display': '.location-display',
                'faction-panel': '.faction-panel',
                'meme-panel': '.meme-panel',
                'game-canvas': '#gameCanvas',
                'hud-top': '.hud-top',
                'footer-controls': '.footer-controls'
            };

            Object.keys(positions).forEach(id => {
                const selector = panelMap[id];
                const el = selector ? document.querySelector(selector) : null;
                if (el && positions[id]) {
                    el.style.position = 'fixed';
                    el.style.left = positions[id].left + 'px';
                    el.style.top = positions[id].top + 'px';
                    el.style.right = 'auto';
                    el.style.bottom = 'auto';
                    el.style.transform = 'none';
                    el.dataset.layoutId = id;
                }
            });
        } catch (e) {
            console.warn('Failed to load saved layout:', e);
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.ghostRiderApp = new GhostRiderApp();
});
