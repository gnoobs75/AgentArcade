// Agent Tapper - Tavern Control Panel
// UI for customizing your tavern experience

export class ControlPanel {
    constructor(tavernConfig, onUpdate) {
        this.config = tavernConfig;
        this.onUpdate = onUpdate;
        this.isOpen = false;
        this.activeTab = 'theme';

        this.createPanel();
    }

    createPanel() {
        // Create the panel container
        this.panel = document.createElement('div');
        this.panel.id = 'control-panel';
        this.panel.innerHTML = this.getPanelHTML();
        this.panel.style.cssText = `
            position: fixed;
            top: 0;
            right: -400px;
            width: 380px;
            height: 100vh;
            background: linear-gradient(180deg, #1a0a2e 0%, #0f0f23 100%);
            border-left: 3px solid #6b4c9a;
            z-index: 2000;
            transition: right 0.3s ease;
            overflow-y: auto;
            font-family: 'Press Start 2P', monospace;
        `;

        document.body.appendChild(this.panel);

        // Create toggle button
        this.toggleBtn = document.createElement('button');
        this.toggleBtn.innerHTML = '⚙️';
        this.toggleBtn.title = 'Tavern Settings';
        this.toggleBtn.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            width: 50px;
            height: 50px;
            background: linear-gradient(180deg, #4a3a6a 0%, #2a1a4a 100%);
            border: 3px solid #6b4c9a;
            border-radius: 50%;
            font-size: 24px;
            cursor: pointer;
            z-index: 2001;
            transition: all 0.2s ease;
        `;
        this.toggleBtn.onmouseenter = () => {
            this.toggleBtn.style.transform = 'scale(1.1) rotate(90deg)';
        };
        this.toggleBtn.onmouseleave = () => {
            this.toggleBtn.style.transform = this.isOpen ? 'rotate(90deg)' : '';
        };
        this.toggleBtn.onclick = () => this.toggle();

        document.body.appendChild(this.toggleBtn);

        this.setupEventListeners();
    }

    getPanelHTML() {
        const options = this.config.getOptions();
        const currentConfig = this.config.config;

        return `
            <div class="panel-header">
                <h2>🍺 TAVERN SETTINGS</h2>
                <button id="close-panel">✕</button>
            </div>

            <div class="panel-tabs">
                <button class="tab active" data-tab="theme">Theme</button>
                <button class="tab" data-tab="characters">Characters</button>
                <button class="tab" data-tab="gameplay">Gameplay</button>
                <button class="tab" data-tab="effects">Effects</button>
            </div>

            <div class="panel-content">
                <!-- THEME TAB -->
                <div class="tab-content active" id="tab-theme">
                    <h3>Bar Theme</h3>
                    <div class="option-grid">
                        ${options.themes.map(t => `
                            <div class="option-card ${currentConfig.theme === t.id ? 'selected' : ''}"
                                 data-type="theme" data-value="${t.id}">
                                <div class="option-preview theme-${t.id}"></div>
                                <div class="option-name">${t.name}</div>
                                <div class="option-desc">${t.description || ''}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- CHARACTERS TAB -->
                <div class="tab-content" id="tab-characters">
                    <h3>Bartender</h3>
                    <div class="option-grid small">
                        ${options.bartenderSkins.map(s => `
                            <div class="option-card ${currentConfig.bartenderSkin === s.id ? 'selected' : ''}"
                                 data-type="bartenderSkin" data-value="${s.id}">
                                <div class="option-name">${s.name}</div>
                            </div>
                        `).join('')}
                    </div>

                    <h3>Patrons (Tasks)</h3>
                    <div class="option-grid small">
                        ${options.patronTypes.map(p => `
                            <div class="option-card ${currentConfig.patronType === p.id ? 'selected' : ''}"
                                 data-type="patronType" data-value="${p.id}">
                                <div class="option-name">${p.name}</div>
                                <div class="option-desc">${p.description || ''}</div>
                            </div>
                        `).join('')}
                    </div>

                    <h3>Drinks (Responses)</h3>
                    <div class="option-grid small">
                        ${options.drinkTypes.map(d => `
                            <div class="option-card ${currentConfig.drinkType === d.id ? 'selected' : ''}"
                                 data-type="drinkType" data-value="${d.id}">
                                <span class="drink-icon">${d.icon}</span>
                                <div class="option-name">${d.name}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- GAMEPLAY TAB -->
                <div class="tab-content" id="tab-gameplay">
                    <h3>Game Mode</h3>
                    <div class="option-list">
                        ${options.gameModes.map(m => `
                            <div class="option-row ${currentConfig.gameMode === m.id ? 'selected' : ''}"
                                 data-type="gameMode" data-value="${m.id}">
                                <div class="option-name">${m.name}</div>
                                <div class="option-desc">${m.description}</div>
                            </div>
                        `).join('')}
                    </div>

                    <h3>Volume</h3>
                    <div class="slider-container">
                        <input type="range" id="volume-slider" min="0" max="100"
                               value="${currentConfig.volume * 100}">
                        <span id="volume-value">${Math.round(currentConfig.volume * 100)}%</span>
                    </div>
                </div>

                <!-- EFFECTS TAB -->
                <div class="tab-content" id="tab-effects">
                    <h3>Visual Effects</h3>
                    <div class="toggle-list">
                        ${options.toggles.map(t => `
                            <label class="toggle-row">
                                <span>${t.name}</span>
                                <input type="checkbox" data-toggle="${t.id}"
                                       ${currentConfig[t.id] ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        `).join('')}
                    </div>

                    <h3>Special Modes</h3>
                    <div class="special-buttons">
                        <button id="party-mode" class="special-btn">🎉 Party Mode</button>
                        <button id="rainbow-burst" class="special-btn">🌈 Rainbow Burst</button>
                        <button id="slow-mo" class="special-btn">🐢 Slow Motion</button>
                        <button id="turbo" class="special-btn">⚡ TURBO</button>
                    </div>
                </div>
            </div>

            <div class="panel-footer">
                <button id="reset-config">Reset to Defaults</button>
                <div class="credits">Agent Tapper v1.0</div>
            </div>
        `;
    }

    setupEventListeners() {
        // Close button
        this.panel.querySelector('#close-panel').onclick = () => this.toggle();

        // Tab switching
        this.panel.querySelectorAll('.tab').forEach(tab => {
            tab.onclick = (e) => {
                this.panel.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                this.panel.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                e.target.classList.add('active');
                this.panel.querySelector(`#tab-${e.target.dataset.tab}`).classList.add('active');
            };
        });

        // Option cards
        this.panel.querySelectorAll('.option-card, .option-row').forEach(card => {
            card.onclick = (e) => {
                const type = card.dataset.type;
                const value = card.dataset.value;

                // Update config
                switch (type) {
                    case 'theme':
                        this.config.setTheme(value);
                        break;
                    case 'bartenderSkin':
                        this.config.setBartenderSkin(value);
                        break;
                    case 'patronType':
                        this.config.setPatronType(value);
                        break;
                    case 'drinkType':
                        this.config.setDrinkType(value);
                        break;
                    case 'gameMode':
                        this.config.setGameMode(value);
                        break;
                }

                // Update UI
                card.parentElement.querySelectorAll('.option-card, .option-row')
                    .forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');

                this.onUpdate?.();
            };
        });

        // Toggles
        this.panel.querySelectorAll('[data-toggle]').forEach(toggle => {
            toggle.onchange = (e) => {
                this.config.toggleOption(e.target.dataset.toggle);
                this.onUpdate?.();
            };
        });

        // Volume slider
        const volumeSlider = this.panel.querySelector('#volume-slider');
        const volumeValue = this.panel.querySelector('#volume-value');
        volumeSlider.oninput = (e) => {
            const volume = e.target.value / 100;
            this.config.setVolume(volume);
            volumeValue.textContent = `${e.target.value}%`;
            this.onUpdate?.();
        };

        // Special buttons
        this.panel.querySelector('#party-mode').onclick = () => this.triggerPartyMode();
        this.panel.querySelector('#rainbow-burst').onclick = () => this.triggerRainbowBurst();
        this.panel.querySelector('#slow-mo').onclick = () => this.triggerSlowMo();
        this.panel.querySelector('#turbo').onclick = () => this.triggerTurbo();

        // Reset button
        this.panel.querySelector('#reset-config').onclick = () => {
            localStorage.removeItem('tavernConfig');
            location.reload();
        };
    }

    toggle() {
        this.isOpen = !this.isOpen;
        this.panel.style.right = this.isOpen ? '0' : '-400px';
        this.toggleBtn.style.transform = this.isOpen ? 'rotate(90deg)' : '';
    }

    triggerPartyMode() {
        document.body.classList.add('party-mode');
        setTimeout(() => document.body.classList.remove('party-mode'), 5000);
        this.onUpdate?.('partyMode');
    }

    triggerRainbowBurst() {
        this.onUpdate?.('rainbowBurst');
    }

    triggerSlowMo() {
        this.onUpdate?.('slowMo');
    }

    triggerTurbo() {
        this.onUpdate?.('turbo');
    }
}

// Add control panel styles
const panelStyles = document.createElement('style');
panelStyles.textContent = `
    #control-panel {
        color: #fff;
        font-size: 8px;
    }

    .panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 15px;
        border-bottom: 2px solid #4a3a6a;
    }

    .panel-header h2 {
        font-size: 12px;
        color: #ffd700;
    }

    .panel-header button {
        background: none;
        border: none;
        color: #888;
        font-size: 16px;
        cursor: pointer;
    }

    .panel-tabs {
        display: flex;
        border-bottom: 2px solid #4a3a6a;
    }

    .panel-tabs .tab {
        flex: 1;
        padding: 10px 5px;
        background: none;
        border: none;
        color: #888;
        font-size: 7px;
        cursor: pointer;
        font-family: inherit;
    }

    .panel-tabs .tab.active {
        color: #ffd700;
        background: rgba(255, 215, 0, 0.1);
    }

    .panel-content {
        padding: 15px;
    }

    .tab-content {
        display: none;
    }

    .tab-content.active {
        display: block;
    }

    .tab-content h3 {
        color: #00ffff;
        font-size: 9px;
        margin: 15px 0 10px 0;
    }

    .tab-content h3:first-child {
        margin-top: 0;
    }

    .option-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
    }

    .option-grid.small {
        grid-template-columns: repeat(3, 1fr);
    }

    .option-card {
        background: rgba(0, 0, 0, 0.4);
        border: 2px solid #333;
        border-radius: 6px;
        padding: 10px;
        cursor: pointer;
        transition: all 0.2s ease;
        text-align: center;
    }

    .option-card:hover {
        border-color: #666;
        transform: translateY(-2px);
    }

    .option-card.selected {
        border-color: #ffd700;
        box-shadow: 0 0 10px rgba(255, 215, 0, 0.3);
    }

    .option-preview {
        width: 100%;
        height: 40px;
        border-radius: 4px;
        margin-bottom: 5px;
    }

    .theme-classic .option-preview { background: linear-gradient(#4a3728, #ffd700); }
    .theme-cyberpunk .option-preview { background: linear-gradient(#1a1a2e, #00ffff); }
    .theme-retro .option-preview { background: linear-gradient(#2d1b4e, #ff6ec7); }
    .theme-matrix .option-preview { background: linear-gradient(#001100, #00ff00); }
    .theme-tavern .option-preview { background: linear-gradient(#5c4033, #ffaa00); }
    .theme-space .option-preview { background: linear-gradient(#2a2a4a, #ff4400); }

    .option-name {
        font-size: 7px;
        margin-bottom: 3px;
    }

    .option-desc {
        font-size: 6px;
        color: #888;
    }

    .drink-icon {
        font-size: 20px;
        display: block;
        margin-bottom: 5px;
    }

    .option-list .option-row {
        background: rgba(0, 0, 0, 0.4);
        border: 2px solid #333;
        border-radius: 6px;
        padding: 10px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .option-row:hover {
        border-color: #666;
    }

    .option-row.selected {
        border-color: #ffd700;
    }

    .slider-container {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .slider-container input[type="range"] {
        flex: 1;
        height: 8px;
        -webkit-appearance: none;
        background: #333;
        border-radius: 4px;
    }

    .slider-container input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 16px;
        height: 16px;
        background: #ffd700;
        border-radius: 50%;
        cursor: pointer;
    }

    .toggle-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .toggle-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(0, 0, 0, 0.4);
        padding: 10px;
        border-radius: 6px;
        cursor: pointer;
    }

    .toggle-row input {
        display: none;
    }

    .toggle-slider {
        width: 40px;
        height: 20px;
        background: #333;
        border-radius: 10px;
        position: relative;
        transition: background 0.2s ease;
    }

    .toggle-slider::after {
        content: '';
        position: absolute;
        width: 16px;
        height: 16px;
        background: #888;
        border-radius: 50%;
        top: 2px;
        left: 2px;
        transition: all 0.2s ease;
    }

    .toggle-row input:checked + .toggle-slider {
        background: #4a8a4a;
    }

    .toggle-row input:checked + .toggle-slider::after {
        left: 22px;
        background: #00ff00;
    }

    .special-buttons {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
    }

    .special-btn {
        padding: 12px;
        background: linear-gradient(180deg, #4a3a6a 0%, #2a1a4a 100%);
        border: 2px solid #6b4c9a;
        border-radius: 6px;
        color: #fff;
        font-family: inherit;
        font-size: 7px;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .special-btn:hover {
        transform: scale(1.05);
        box-shadow: 0 0 15px rgba(107, 76, 154, 0.5);
    }

    .panel-footer {
        padding: 15px;
        border-top: 2px solid #4a3a6a;
        text-align: center;
    }

    .panel-footer button {
        padding: 10px 20px;
        background: #8b0000;
        border: 2px solid #ff0000;
        border-radius: 4px;
        color: #fff;
        font-family: inherit;
        font-size: 7px;
        cursor: pointer;
    }

    .credits {
        margin-top: 10px;
        font-size: 6px;
        color: #666;
    }

    /* Party mode animation */
    @keyframes partyBg {
        0% { filter: hue-rotate(0deg); }
        100% { filter: hue-rotate(360deg); }
    }

    body.party-mode #gameCanvas {
        animation: partyBg 0.5s linear infinite;
    }
`;
document.head.appendChild(panelStyles);
