// Agent Tapper - Tavern Configuration & Themes
// Full creative control over your tavern!

export class TavernConfig {
    constructor() {
        // Load saved config or use defaults
        this.config = this.loadConfig();

        // Available themes
        this.themes = {
            classic: {
                name: 'Classic Saloon',
                description: 'Old West vibes',
                barColor: '#4a3728',
                barTop: '#6b5344',
                background: '#0a0a1a',
                accent: '#ffd700',
                patronColors: ['#00ffff', '#ff00ff', '#00ff00', '#ffff00', '#ff6600'],
                beerColor: '#ffd700',
                foamColor: '#ffffff'
            },
            cyberpunk: {
                name: 'Neon Lounge',
                description: 'Cyberpunk 2077 vibes',
                barColor: '#1a1a2e',
                barTop: '#16213e',
                background: '#0f0f0f',
                accent: '#00ffff',
                patronColors: ['#ff00ff', '#00ffff', '#ff0080', '#80ff00', '#0080ff'],
                beerColor: '#00ffff',
                foamColor: '#ff00ff'
            },
            retro: {
                name: '80s Arcade',
                description: 'Synthwave aesthetic',
                barColor: '#2d1b4e',
                barTop: '#4a2c7a',
                background: '#1a0a2e',
                accent: '#ff6ec7',
                patronColors: ['#ff6ec7', '#00ffff', '#ffff00', '#ff0000', '#00ff00'],
                beerColor: '#ff6ec7',
                foamColor: '#00ffff'
            },
            matrix: {
                name: 'The Matrix',
                description: 'Digital rain style',
                barColor: '#001100',
                barTop: '#003300',
                background: '#000000',
                accent: '#00ff00',
                patronColors: ['#00ff00', '#00cc00', '#009900', '#00ff66', '#33ff33'],
                beerColor: '#00ff00',
                foamColor: '#ccffcc'
            },
            tavern: {
                name: 'Medieval Tavern',
                description: 'Fantasy RPG inn',
                barColor: '#5c4033',
                barTop: '#8b7355',
                background: '#1a1209',
                accent: '#ffaa00',
                patronColors: ['#ff4444', '#4488ff', '#44ff44', '#ffff44', '#ff44ff'],
                beerColor: '#cc8800',
                foamColor: '#ffffcc'
            },
            space: {
                name: 'Space Cantina',
                description: 'Star Wars cantina vibes',
                barColor: '#2a2a4a',
                barTop: '#4a4a6a',
                background: '#0a0a1a',
                accent: '#ff4400',
                patronColors: ['#00ff88', '#ff0088', '#8800ff', '#ffff00', '#00ffff'],
                beerColor: '#88ff00',
                foamColor: '#ff8800'
            }
        };

        // Bartender skins
        this.bartenderSkins = {
            claude: {
                name: 'Claude',
                shirtColor: '#ffffff',
                apronColor: '#2d5a27',
                skinColor: '#ffcc99',
                hairColor: '#4a3728',
                label: 'CLAUDE'
            },
            robot: {
                name: 'Robo-Tender',
                shirtColor: '#888888',
                apronColor: '#444444',
                skinColor: '#cccccc',
                hairColor: '#666666',
                label: 'AI-9000'
            },
            wizard: {
                name: 'Code Wizard',
                shirtColor: '#4a2c7a',
                apronColor: '#2d1b4e',
                skinColor: '#ffcc99',
                hairColor: '#ffffff',
                label: 'MERLIN'
            },
            punk: {
                name: 'Cyber Punk',
                shirtColor: '#1a1a2e',
                apronColor: '#ff00ff',
                skinColor: '#ffcc99',
                hairColor: '#00ffff',
                label: 'PUNK'
            },
            pirate: {
                name: 'Code Pirate',
                shirtColor: '#8b0000',
                apronColor: '#2a1a0a',
                skinColor: '#deb887',
                hairColor: '#1a1a1a',
                label: 'CAPTAIN'
            }
        };

        // Patron types (task visualization styles)
        this.patronTypes = {
            default: {
                name: 'Default Workers',
                style: 'normal'
            },
            monsters: {
                name: 'Bug Monsters',
                style: 'monster',
                description: 'Tasks are bugs to squash!'
            },
            aliens: {
                name: 'Alien Visitors',
                style: 'alien',
                description: 'Intergalactic task requests'
            },
            ninjas: {
                name: 'Code Ninjas',
                style: 'ninja',
                description: 'Stealthy task handlers'
            },
            zombies: {
                name: 'Zombie Horde',
                style: 'zombie',
                description: 'Undead backlog items'
            }
        };

        // Drink types (response visualization)
        this.drinkTypes = {
            beer: { name: 'Classic Beer', icon: '🍺' },
            cocktail: { name: 'Code Cocktail', icon: '🍹' },
            coffee: { name: 'Java Coffee', icon: '☕' },
            potion: { name: 'Magic Potion', icon: '🧪' },
            soda: { name: 'Energy Drink', icon: '🥤' }
        };

        // Sound packs
        this.soundPacks = {
            arcade: { name: 'Arcade Classic', style: 'chiptune' },
            modern: { name: 'Modern UI', style: 'soft' },
            tavern: { name: 'Medieval Tavern', style: 'acoustic' },
            scifi: { name: 'Sci-Fi', style: 'electronic' },
            silent: { name: 'Silent Mode', style: 'none' }
        };

        // Game modes
        this.gameModes = {
            normal: {
                name: 'Normal',
                description: 'Standard gameplay',
                speed: 1,
                lives: 3
            },
            chill: {
                name: 'Chill Mode',
                description: 'Relaxed, no game over',
                speed: 0.5,
                lives: Infinity
            },
            chaos: {
                name: 'Chaos Mode',
                description: 'Fast and furious!',
                speed: 2,
                lives: 1
            },
            zen: {
                name: 'Zen Mode',
                description: 'Just watch, auto-serve',
                speed: 1,
                lives: Infinity,
                autoPlay: true
            }
        };
    }

    loadConfig() {
        try {
            const saved = localStorage.getItem('tavernConfig');
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {}

        return {
            theme: 'classic',
            bartenderSkin: 'claude',
            patronType: 'default',
            drinkType: 'beer',
            soundPack: 'arcade',
            gameMode: 'zen',
            showParticles: true,
            showLabels: true,
            rainbowMode: false,
            screenShake: true,
            volume: 0.5
        };
    }

    saveConfig() {
        try {
            localStorage.setItem('tavernConfig', JSON.stringify(this.config));
        } catch (e) {}
    }

    getTheme() {
        return this.themes[this.config.theme] || this.themes.classic;
    }

    getBartenderSkin() {
        return this.bartenderSkins[this.config.bartenderSkin] || this.bartenderSkins.claude;
    }

    getPatronType() {
        return this.patronTypes[this.config.patronType] || this.patronTypes.default;
    }

    getDrinkType() {
        return this.drinkTypes[this.config.drinkType] || this.drinkTypes.beer;
    }

    getGameMode() {
        return this.gameModes[this.config.gameMode] || this.gameModes.normal;
    }

    setTheme(themeId) {
        if (this.themes[themeId]) {
            this.config.theme = themeId;
            this.saveConfig();
            return true;
        }
        return false;
    }

    setBartenderSkin(skinId) {
        if (this.bartenderSkins[skinId]) {
            this.config.bartenderSkin = skinId;
            this.saveConfig();
            return true;
        }
        return false;
    }

    setPatronType(typeId) {
        if (this.patronTypes[typeId]) {
            this.config.patronType = typeId;
            this.saveConfig();
            return true;
        }
        return false;
    }

    setDrinkType(typeId) {
        if (this.drinkTypes[typeId]) {
            this.config.drinkType = typeId;
            this.saveConfig();
            return true;
        }
        return false;
    }

    setGameMode(modeId) {
        if (this.gameModes[modeId]) {
            this.config.gameMode = modeId;
            this.saveConfig();
            return true;
        }
        return false;
    }

    toggleOption(option) {
        if (this.config.hasOwnProperty(option)) {
            this.config[option] = !this.config[option];
            this.saveConfig();
            return this.config[option];
        }
        return null;
    }

    setVolume(volume) {
        this.config.volume = Math.max(0, Math.min(1, volume));
        this.saveConfig();
    }

    // Get all available options for UI
    getOptions() {
        return {
            themes: Object.entries(this.themes).map(([id, theme]) => ({
                id,
                name: theme.name,
                description: theme.description
            })),
            bartenderSkins: Object.entries(this.bartenderSkins).map(([id, skin]) => ({
                id,
                name: skin.name
            })),
            patronTypes: Object.entries(this.patronTypes).map(([id, type]) => ({
                id,
                name: type.name,
                description: type.description
            })),
            drinkTypes: Object.entries(this.drinkTypes).map(([id, drink]) => ({
                id,
                name: drink.name,
                icon: drink.icon
            })),
            gameModes: Object.entries(this.gameModes).map(([id, mode]) => ({
                id,
                name: mode.name,
                description: mode.description
            })),
            toggles: [
                { id: 'showParticles', name: 'Particle Effects' },
                { id: 'showLabels', name: 'Task Labels' },
                { id: 'rainbowMode', name: 'Rainbow Mode' },
                { id: 'screenShake', name: 'Screen Shake' }
            ]
        };
    }
}
