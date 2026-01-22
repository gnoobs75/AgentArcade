#!/usr/bin/env node
// Agent Tapper - Live Event Server
// Receives tool events from Claude Code hooks and broadcasts to the game

import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HTTP_PORT = process.env.PORT || 3001;
const WS_PORT = 8765;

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
    '.mp3': 'audio/mpeg'
};

// Track connected game clients
let gameClients = new Set();
let eventHistory = [];
const MAX_HISTORY = 100;

// Track sessions and their transcripts
let sessions = new Map(); // sessionId -> { transcriptPath, project, lastSeen, promptCount }
let cachedPrompts = new Map(); // sessionId -> { prompts: [], lastRead: timestamp }

// Stats
let stats = {
    totalEvents: 0,
    toolCounts: {},
    sessionStart: Date.now(),
    totalPrompts: 0
};

// Aggregated token/cost metrics per session
let sessionMetrics = new Map(); // sessionId -> { tokens, cost, duration, etc. }

// Global aggregates across all sessions
let globalMetrics = {
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCacheReadTokens: 0,
    totalCacheCreationTokens: 0,
    totalTokens: 0,
    totalThinkingTokens: 0,
    totalCostUsd: 0,
    totalDurationMs: 0,
    totalToolUses: 0,
    sessionsTracked: 0
};

// ============ HTTP SERVER (Serves the game) ============
const httpServer = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // API endpoint to receive events via HTTP POST (alternative to WebSocket)
    if (req.method === 'POST' && req.url === '/event') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const event = JSON.parse(body);
                broadcastEvent(event);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
            } catch (e) {
                res.writeHead(400);
                res.end('Invalid JSON');
            }
        });
        return;
    }

    // Stats endpoint
    if (req.url === '/stats') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            ...stats,
            connectedClients: gameClients.size,
            uptime: Date.now() - stats.sessionStart,
            sessions: Array.from(sessions.entries()).map(([id, s]) => ({
                id,
                project: s.project,
                promptCount: s.promptCount,
                lastSeen: s.lastSeen
            }))
        }));
        return;
    }

    // Metrics endpoint - detailed token/cost/timing data
    if (req.url === '/metrics') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            global: globalMetrics,
            sessions: Array.from(sessionMetrics.entries()).map(([id, m]) => ({
                id,
                ...m
            })),
            formatted: {
                totalTokens: globalMetrics.totalTokens.toLocaleString(),
                totalCost: `$${globalMetrics.totalCostUsd.toFixed(4)}`,
                totalDuration: formatDuration(globalMetrics.totalDurationMs),
                inputTokens: globalMetrics.totalInputTokens.toLocaleString(),
                outputTokens: globalMetrics.totalOutputTokens.toLocaleString(),
                cacheReadTokens: globalMetrics.totalCacheReadTokens.toLocaleString(),
                thinkingTokens: globalMetrics.totalThinkingTokens.toLocaleString(),
                sessionsTracked: globalMetrics.sessionsTracked
            }
        }));
        return;
    }

    // Prompts endpoint - get user prompts for a session or all sessions
    if (req.url.startsWith('/prompts')) {
        const sessionId = req.url.split('/')[2]; // /prompts/sessionId or /prompts

        if (sessionId) {
            // Get prompts for specific session
            const prompts = await getSessionPrompts(sessionId);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ sessionId, prompts }));
        } else {
            // Get prompts for all sessions
            const allPrompts = [];
            for (const [sid, session] of sessions) {
                const prompts = await getSessionPrompts(sid);
                allPrompts.push({
                    sessionId: sid,
                    project: session.project,
                    prompts
                });
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ sessions: allPrompts, totalPrompts: stats.totalPrompts }));
        }
        return;
    }

    // Sessions endpoint - list all tracked sessions
    if (req.url === '/sessions') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            sessions: Array.from(sessions.entries()).map(([id, s]) => ({
                id,
                project: s.project,
                transcriptPath: s.transcriptPath,
                promptCount: s.promptCount,
                lastSeen: s.lastSeen
            }))
        }));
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
                res.end('Server error');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

// ============ WEBSOCKET SERVER (Real-time events) ============
const wss = new WebSocketServer({ port: WS_PORT });

wss.on('connection', (ws, req) => {
    const clientType = req.url === '/game' ? 'game' : 'hook';

    if (clientType === 'game') {
        gameClients.add(ws);
        console.log(`🎮 Game client connected (${gameClients.size} total)`);

        // Send recent history to new game clients
        ws.send(JSON.stringify({
            type: 'history',
            events: eventHistory.slice(-20)
        }));
    } else {
        console.log(`🪝 Hook client connected`);
    }

    ws.on('message', (data) => {
        try {
            const event = JSON.parse(data.toString());

            // If it's from a hook, broadcast to games
            if (clientType === 'hook' || event.source === 'hook') {
                broadcastEvent(event);
            }

            // Handle game -> server messages (settings, etc)
            if (event.type === 'settings_update') {
                // Could persist settings here
            }
        } catch (e) {
            console.error('Parse error:', e);
        }
    });

    ws.on('close', () => {
        if (clientType === 'game') {
            gameClients.delete(ws);
            console.log(`🎮 Game client disconnected (${gameClients.size} remaining)`);
        } else {
            console.log(`🪝 Hook client disconnected`);
        }
    });
});

function broadcastEvent(event) {
    // Track the session
    trackSession(event);

    // Track session metrics (tokens, cost, etc.)
    trackSessionMetrics(event);

    // Enrich the event
    const enrichedEvent = {
        ...event,
        timestamp: Date.now(),
        id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        globalMetrics: { ...globalMetrics }  // Include current global stats
    };

    // Update stats
    stats.totalEvents++;
    const tool = event.tool || event.task?.tool || 'unknown';
    stats.toolCounts[tool] = (stats.toolCounts[tool] || 0) + 1;

    // Store in history
    eventHistory.push(enrichedEvent);
    if (eventHistory.length > MAX_HISTORY) {
        eventHistory.shift();
    }

    // Broadcast to all game clients
    const message = JSON.stringify(enrichedEvent);
    gameClients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });

    // Log it
    const icon = getToolIcon(tool);
    console.log(`${icon} ${tool}: ${event.task?.name || event.description || 'event'}`);
}

function getToolIcon(tool) {
    const icons = {
        'Read': '📄',
        'Write': '✍️',
        'Edit': '✏️',
        'Grep': '🔍',
        'Glob': '📁',
        'Bash': '💻',
        'Task': '🤖',
        'WebFetch': '🌐',
        'WebSearch': '🔎',
        'TodoWrite': '📋',
        'AskUser': '❓'
    };
    return icons[tool] || '📋';
}

// Read and parse transcript file to extract user prompts
async function getSessionPrompts(sessionId) {
    const session = sessions.get(sessionId);
    if (!session || !session.transcriptPath) {
        return [];
    }

    // Check cache (5 second TTL)
    const cached = cachedPrompts.get(sessionId);
    if (cached && Date.now() - cached.lastRead < 5000) {
        return cached.prompts;
    }

    try {
        const content = fs.readFileSync(session.transcriptPath, 'utf8');
        const lines = content.trim().split('\n');
        const prompts = [];

        for (const line of lines) {
            try {
                const entry = JSON.parse(line);
                // Look for user messages (human turns)
                if (entry.type === 'human' || entry.role === 'user') {
                    const text = extractPromptText(entry);
                    if (text) {
                        prompts.push({
                            text: text.substring(0, 500), // Truncate long prompts
                            timestamp: entry.timestamp || entry.created_at,
                            full: text.length > 500
                        });
                    }
                }
            } catch (parseErr) {
                // Skip malformed lines
            }
        }

        // Update cache
        cachedPrompts.set(sessionId, { prompts, lastRead: Date.now() });

        // Update prompt count
        if (prompts.length !== session.promptCount) {
            session.promptCount = prompts.length;
            stats.totalPrompts = Array.from(sessions.values())
                .reduce((sum, s) => sum + (s.promptCount || 0), 0);
        }

        return prompts;
    } catch (err) {
        console.error(`Error reading transcript for ${sessionId}:`, err.message);
        return [];
    }
}

// Extract text from various prompt formats
function extractPromptText(entry) {
    // Handle different transcript formats
    if (typeof entry.content === 'string') {
        return entry.content;
    }
    if (Array.isArray(entry.content)) {
        // Content blocks (text, image, etc)
        const textParts = entry.content
            .filter(c => c.type === 'text')
            .map(c => c.text);
        return textParts.join('\n');
    }
    if (entry.message) {
        return typeof entry.message === 'string' ? entry.message : entry.message.text;
    }
    if (entry.text) {
        return entry.text;
    }
    return null;
}

// Track session from event
function trackSession(event) {
    const sessionId = event.session?.id || event.task?.session;
    const transcriptPath = event.session?.transcriptPath;
    const project = event.session?.project || event.task?.project;

    if (sessionId) {
        if (!sessions.has(sessionId)) {
            sessions.set(sessionId, {
                transcriptPath,
                project,
                promptCount: 0,
                lastSeen: Date.now()
            });
            console.log(`📋 New session tracked: ${sessionId} (${project})`);
        } else {
            const session = sessions.get(sessionId);
            session.lastSeen = Date.now();
            if (transcriptPath && !session.transcriptPath) {
                session.transcriptPath = transcriptPath;
            }
        }
    }
}

// Track session metrics (tokens, cost, duration)
function trackSessionMetrics(event) {
    const sessionId = event.session?.id || event.task?.session;
    const sm = event.sessionMetrics;

    if (!sessionId || !sm) return;

    const isNewSession = !sessionMetrics.has(sessionId);

    // Store/update session metrics
    sessionMetrics.set(sessionId, {
        inputTokens: sm.inputTokens || 0,
        outputTokens: sm.outputTokens || 0,
        cacheReadTokens: sm.cacheReadTokens || 0,
        cacheCreationTokens: sm.cacheCreationTokens || 0,
        totalTokens: sm.totalTokens || 0,
        thinkingTokens: sm.thinkingTokens || 0,
        estimatedCostUsd: sm.estimatedCostUsd || 0,
        durationMs: sm.durationMs || 0,
        toolUseCount: sm.toolUseCount || 0,
        messageCount: sm.messageCount || 0,
        model: sm.model || 'unknown',
        project: event.session?.project || 'unknown',
        lastUpdated: Date.now()
    });

    // Recalculate global aggregates from all sessions
    recalculateGlobalMetrics();

    if (isNewSession) {
        console.log(`💰 New session metrics: ${sessionId}`);
    }

    // Log token update
    const m = sessionMetrics.get(sessionId);
    console.log(`📊 Tokens: ${m.totalTokens.toLocaleString()} | Cost: $${m.estimatedCostUsd.toFixed(4)} | Duration: ${formatDuration(m.durationMs)}`);
}

// Recalculate global metrics from all session data
function recalculateGlobalMetrics() {
    globalMetrics = {
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCacheReadTokens: 0,
        totalCacheCreationTokens: 0,
        totalTokens: 0,
        totalThinkingTokens: 0,
        totalCostUsd: 0,
        totalDurationMs: 0,
        totalToolUses: 0,
        sessionsTracked: sessionMetrics.size
    };

    for (const [, m] of sessionMetrics) {
        globalMetrics.totalInputTokens += m.inputTokens;
        globalMetrics.totalOutputTokens += m.outputTokens;
        globalMetrics.totalCacheReadTokens += m.cacheReadTokens;
        globalMetrics.totalCacheCreationTokens += m.cacheCreationTokens;
        globalMetrics.totalTokens += m.totalTokens;
        globalMetrics.totalThinkingTokens += m.thinkingTokens;
        globalMetrics.totalCostUsd += m.estimatedCostUsd;
        globalMetrics.totalDurationMs += m.durationMs;
        globalMetrics.totalToolUses += m.toolUseCount;
    }
}

// Format duration in human-readable form
function formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
}

// ============ START SERVERS ============
httpServer.listen(HTTP_PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🍺  AGENT TAPPER - LIVE MODE  🍺                              ║
║                                                                ║
║   Game URL:      http://localhost:${HTTP_PORT}                      ║
║   WebSocket:     ws://localhost:${WS_PORT}                          ║
║                                                                ║
║   Waiting for Claude Code hooks to connect...                  ║
║                                                                ║
║   To connect Claude, add the hook in settings.json:            ║
║   See .claude/hooks/tapper-hook.js                             ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
    `);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down...');
    wss.close();
    httpServer.close();
    process.exit(0);
});
