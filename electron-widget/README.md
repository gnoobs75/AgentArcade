# Agent Arcade Desktop Widget

A lightweight desktop widget that shows real-time Claude Code activity.

## Features

- Real-time task monitoring
- Score and token tracking
- Mini Tamagotchi pet
- Activity feed
- System tray integration
- Customizable position and opacity

## Installation

```bash
cd electron-widget
npm install
npm start
```

## Building

```bash
# Windows portable exe
npm run build:win

# macOS dmg
npm run build:mac

# Linux AppImage
npm run build:linux
```

## Usage

1. Start the tapper-server: `node tapper-server.js`
2. Run the widget: `npm start`
3. The widget will appear in the corner of your screen
4. Right-click the tray icon for options

## Configuration

The widget connects to `ws://localhost:8765/game` by default.
You can modify `WIDGET_CONFIG` in `main.js` to change:

- `width` / `height`: Widget dimensions
- `position`: Screen corner placement
- `opacity`: Window transparency
- `alwaysOnTop`: Keep widget above other windows
- `serverUrl`: WebSocket server URL
