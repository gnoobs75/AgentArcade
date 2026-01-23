# Agent Arcade

A retro arcade-style visualization suite for Claude Code. Watch your coding sessions come to life as classic arcade games and immersive dashboards.

## Features

- **15 unique experiences** - 10 games and 5 dashboards
- **Real-time visualization** - Events stream via WebSocket as you use Claude Code
- **Watch-only gameplay** - Games auto-play based on tool invocations
- **Procedural audio** - Each experience has unique Web Audio API sounds
- **Demo mode** - Works offline with simulated events
- **Gamification** - Scores, combos, achievements, and daily challenges

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   node tapper-server.js
   ```

3. **Open the arcade:**
   Open `index.html` in your browser (or visit http://localhost:3001)

4. **Use Claude Code:**
   Start a Claude Code session in another terminal - events will stream to the arcade in real-time!

## Games

### Classic Arcade (3 games)

| Game | Description |
|------|-------------|
| **Agent Tapper** | Serve agent requests at the tavern bar. Tasks appear as thirsty patrons. |
| **Agent Command** | Missile Command - defend your projects from incoming task missiles. |
| **Claude-Gotchi** | Raise a virtual agent pet that evolves based on your coding patterns. |

### New Games (7 games)

| Game | File | Description |
|------|------|-------------|
| **Bug Hunt** | `invaders.html` | Space Invaders - auto-shoot descending bugs. Tools spawn invaders. |
| **Code Blocks** | `tetris.html` | Tetris - tool-colored blocks auto-fall and clear lines. |
| **Code Shred** | `rhythm.html` | Guitar Hero - notes flow down lanes, auto-hit to the beat. |
| **Repo Guardian** | `tower.html` | Tower Defense - auto-place towers to defend against bug waves. |
| **Bug Doctor** | `doctor.html` | Dr. Mario - match colored pills to clear code bugs. |
| **Code Debugger** | `duckhunt.html` | Duck Hunt - shoot flying bugs with auto-aim crosshair. |
| **Code Squadron** | `shooter.html` | 1942 Shooter - vertical aerial combat against bug enemies. |

## Dashboards

| Dashboard | File | Description |
|-----------|------|-------------|
| **Cockpit** | `cockpit.html` | Spaceship command center with ship systems, warp effects, and starfield. |
| **Terminal** | `terminal.html` | 80s hacker terminal with CRT effect, typing animation, and green-screen aesthetic. |
| **Pixel City** | `city.html` | Night skyline with procedural buildings, day/night cycle, and neon signs. |
| **NASA Control** | `nasa.html` | Mission control with telemetry graphs, radar, and orbital view. |
| **Aquarium** | `aquarium.html` | Relaxing pixel fish tank with bubbles, plants, and light rays. |

## Tool-to-Game Mapping

Each Claude Code tool triggers different game elements:

| Tool | Effect |
|------|--------|
| **Read** | Small/scout entities (fish, invaders, notes) |
| **Grep/Glob** | Search-type entities |
| **Write** | Medium/creation entities |
| **Edit** | Modification entities |
| **Bash** | Execution/power entities |
| **Task** | Large/boss entities, special effects |

## Architecture

```
AgentArcade/
├── index.html              # Arcade hub with all cabinets
├── tapper-server.js        # WebSocket server for events
├── *.html                  # Individual game/dashboard pages
├── src/
│   ├── shared/             # Shared infrastructure
│   │   ├── BaseGame.js     # Base class for all games
│   │   ├── GameConnector.js # WebSocket client
│   │   └── HelpSystem.js   # Help overlay component
│   ├── invaders/           # Space Invaders game
│   ├── tetris/             # Tetris game
│   ├── rhythm/             # Guitar Hero game
│   ├── tower/              # Tower Defense game
│   ├── doctor/             # Dr. Mario game
│   ├── duckhunt/           # Duck Hunt game
│   ├── shooter/            # 1942 Shooter game
│   ├── cockpit/            # Spaceship dashboard
│   ├── terminal/           # Hacker terminal dashboard
│   ├── city/               # Pixel city dashboard
│   ├── nasa/               # NASA control dashboard
│   ├── aquarium/           # Aquarium dashboard
│   ├── tamagotchi/         # Tamagotchi pet game
│   ├── missile/            # Missile Command game
│   └── game/               # Tapper game
└── .claude/hooks/          # Claude Code hooks
    └── tapper-hook.js      # Event capture hook
```

## Shared Infrastructure

### BaseGame.js
Common base class providing:
- Event emitting system
- Particle effects
- Floating text popups
- Screen shake/flash effects
- Tool color/icon mapping
- Metrics tracking

### GameConnector.js
WebSocket client with:
- Auto-reconnection
- Event routing
- Session tracking
- Metrics caching

### HelpSystem.js
Reusable help overlay with:
- 7 color themes (default, retro, scifi, gameboy, nasa, aqua, pixel)
- Controls, metrics, and tips sections
- Standard game/dashboard help generators

## Controls

All games share common controls:

| Key | Action |
|-----|--------|
| `H` or `?` | Toggle help panel |
| `M` | Toggle sound |
| `Space` | Pause/Resume (games only) |
| `Esc` | Return to arcade hub |

## Configuration

### Claude Code Hook Setup

Add to your Claude Code hooks configuration:

```json
{
  "hooks": {
    "PostToolUse": "node /path/to/AgentArcade/.claude/hooks/tapper-hook.js"
  }
}
```

### Server Configuration

The server runs on:
- HTTP: `http://localhost:3001`
- WebSocket: `ws://localhost:8765/game`

## Development

### Adding a New Game

1. Create directory: `src/yourgame/`
2. Create game class extending `BaseGame`:
   ```javascript
   import { BaseGame } from '../shared/BaseGame.js';

   export class YourGame extends BaseGame {
       constructor(canvas, ctx) {
           super(canvas, ctx);
           // Initialize your game
       }

       queueTask(task) {
           // Handle incoming tool events
       }

       update(deltaTime) {
           super.update(deltaTime);
           // Update game logic
       }

       render() {
           // Draw your game
       }
   }
   ```
3. Create `main.js` entry point
4. Create HTML page with canvas
5. Add cabinet to `index.html`

### Adding a New Dashboard

Same as games, but use `createDashboardHelp()` instead of `createGameHelp()` in HelpSystem.

## License

MIT

## Credits

Created with Claude Code. Powered by Anthropic's Claude.
