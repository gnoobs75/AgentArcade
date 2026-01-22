// Agent Tapper - Development Server
// Serves the game and provides WebSocket endpoint for agent events

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const WS_PORT = process.env.WS_PORT || 8765;

// MIME types
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2'
};

// Create HTTP server
const server = http.createServer((req, res) => {
    // Handle CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // Serve static files
    let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);

    const extname = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404);
                res.end('File not found');
            } else {
                res.writeHead(500);
                res.end('Server error: ' + err.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   🍺  AGENT TAPPER SERVER  🍺                                  ║
║                                                               ║
║   Game running at: http://localhost:${PORT}                     ║
║                                                               ║
║   Controls:                                                   ║
║   ↑/↓     - Move between lanes                               ║
║   SPACE   - Serve response (beer)                            ║
║   ←       - Catch returning results                          ║
║                                                               ║
║   Press Ctrl+C to stop the server                            ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
    `);
});

// Optional: WebSocket server for real agent integration
// Uncomment below to enable WebSocket support

/*
import { WebSocketServer } from 'ws';

const wss = new WebSocketServer({ port: WS_PORT });

wss.on('connection', (ws) => {
    console.log('Agent client connected');

    ws.on('message', (data) => {
        // Broadcast to all clients
        wss.clients.forEach(client => {
            if (client.readyState === 1) {
                client.send(data);
            }
        });
    });

    ws.on('close', () => {
        console.log('Agent client disconnected');
    });
});

console.log(`WebSocket server running on ws://localhost:${WS_PORT}`);
*/

// Example: How to send agent events from Claude Code
//
// You can integrate this with Claude Code by creating a hook that sends
// events to the WebSocket server:
//
// const ws = new WebSocket('ws://localhost:8765');
// ws.send(JSON.stringify({
//     type: 'task_started',
//     task: {
//         id: 'unique-id',
//         tool: 'Read',
//         name: 'Read file',
//         file: 'path/to/file.js'
//     }
// }));
