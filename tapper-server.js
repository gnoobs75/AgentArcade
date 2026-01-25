#!/usr/bin/env node
// Agent Tapper - Live Event Server
// Receives tool events from Claude Code hooks and broadcasts to the game

import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dataStore } from './src/storage/DataStore.js';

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

// After Action Report tracking per project/faction
let factionStats = new Map(); // project -> { kills, tasks, errors, commits, ... }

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
    totalErrors: 0,
    sessionsTracked: 0,
    // Enhanced aggregates
    languageStats: {},
    topFiles: [],
    recentErrors: [],
    recentCommits: [],
    avgLatencyMs: 0,
    toolDistribution: {},
    // Pattern data
    peakHour: null,
    activityByHour: {}
};

// Load persisted data
const persistedScores = dataStore.getScores();
const persistedAchievements = dataStore.getAchievements();
const persistedChallenges = dataStore.getChallenges();

// Scoring and gamification state
let scoringState = {
    totalScore: persistedScores.totalScore || 0,
    currentCombo: 0,
    comboMultiplier: 1,
    lastTaskTime: null,
    streak: 0,
    highScore: persistedScores.highScore || 0,
    sessionScores: new Map() // sessionId -> score
};

// Achievement tracking
let achievements = {
    unlocked: persistedAchievements.unlocked || [],
    progress: persistedAchievements.progress || {}
};

// Daily challenges
let dailyChallenges = {
    date: persistedChallenges.currentDate || null,
    challenges: persistedChallenges.challenges || [],
    progress: persistedChallenges.progress || {}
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
            console.log(`📥 Received event: ${body.length} bytes`);
            try {
                const event = JSON.parse(body);
                try {
                    broadcastEvent(event);
                } catch (broadcastErr) {
                    console.error(`❌ Broadcast error: ${broadcastErr.message}`);
                    console.error(broadcastErr.stack);
                }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
            } catch (e) {
                console.error(`❌ JSON parse error: ${e.message}`);
                console.error(`❌ Body preview: ${body.substring(0, 300)}`);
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
                sessionsTracked: globalMetrics.sessionsTracked,
                totalErrors: globalMetrics.totalErrors,
                avgLatency: `${globalMetrics.avgLatencyMs.toFixed(0)}ms`
            }
        }));
        return;
    }

    // Scoring endpoint - gamification data
    if (req.url === '/scoring') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            score: scoringState.totalScore,
            highScore: scoringState.highScore,
            combo: scoringState.currentCombo,
            multiplier: scoringState.comboMultiplier,
            streak: scoringState.streak,
            sessionScores: Array.from(scoringState.sessionScores.entries()).map(([id, score]) => ({
                sessionId: id,
                score
            }))
        }));
        return;
    }

    // Achievements endpoint
    if (req.url === '/achievements') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        const allAchievements = Object.entries(ACHIEVEMENTS).map(([id, a]) => ({
            id,
            name: a.name,
            description: a.desc,
            icon: a.icon,
            unlocked: achievements.unlocked.includes(id)
        }));
        res.end(JSON.stringify({
            unlocked: achievements.unlocked,
            all: allAchievements,
            totalUnlocked: achievements.unlocked.length,
            totalAvailable: Object.keys(ACHIEVEMENTS).length
        }));
        return;
    }

    // Daily challenges endpoint
    if (req.url === '/challenges') {
        initializeDailyChallenges();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            date: dailyChallenges.date,
            challenges: dailyChallenges.challenges.map(c => ({
                ...c,
                progress: dailyChallenges.progress[c.id]?.value || 0,
                completed: dailyChallenges.progress[c.id]?.completed || false
            }))
        }));
        return;
    }

    // Full game state endpoint (for initial load)
    if (req.url === '/gamestate') {
        initializeDailyChallenges();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            metrics: globalMetrics,
            scoring: {
                score: scoringState.totalScore,
                highScore: scoringState.highScore,
                combo: scoringState.currentCombo,
                multiplier: scoringState.comboMultiplier,
                streak: scoringState.streak
            },
            achievements: {
                unlocked: achievements.unlocked,
                total: Object.keys(ACHIEVEMENTS).length
            },
            challenges: {
                date: dailyChallenges.date,
                challenges: dailyChallenges.challenges.map(c => ({
                    ...c,
                    progress: dailyChallenges.progress[c.id]?.value || 0,
                    completed: dailyChallenges.progress[c.id]?.completed || false
                }))
            },
            sessions: Array.from(sessionMetrics.entries()).map(([id, m]) => ({
                id,
                project: m.project,
                tokens: m.totalTokens,
                cost: m.estimatedCostUsd
            }))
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

    // Track faction stats for After Action Reports
    trackFactionStats(event);

    // Check for git push to trigger AAR
    checkForGitPush(event);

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

// Track session metrics (tokens, cost, duration) - Enhanced version
function trackSessionMetrics(event) {
    const sessionId = event.session?.id || event.task?.session;
    const sm = event.sessionMetrics;

    if (!sessionId || !sm) return;

    const isNewSession = !sessionMetrics.has(sessionId);

    // Store/update session metrics with enhanced data
    sessionMetrics.set(sessionId, {
        // Token metrics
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
        lastUpdated: Date.now(),

        // Enhanced metrics
        errorCount: sm.errorCount || 0,
        errors: sm.errors || [],
        languageStats: sm.languageStats || {},
        topFiles: sm.topFiles || [],
        gitCommits: sm.gitCommits || [],
        avgLatencyMs: sm.avgLatencyMs || 0,
        longestPauseMs: sm.longestPauseMs || 0,
        peakActivityTime: sm.peakActivityTime || null,
        toolSequence: sm.toolSequence || []
    });

    // Update scoring
    updateScoring(event);

    // Check achievements
    checkAchievements(event, sm);

    // Update daily challenge progress
    updateChallengeProgress(event);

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
    const newMetrics = {
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCacheReadTokens: 0,
        totalCacheCreationTokens: 0,
        totalTokens: 0,
        totalThinkingTokens: 0,
        totalCostUsd: 0,
        totalDurationMs: 0,
        totalToolUses: 0,
        totalErrors: 0,
        sessionsTracked: sessionMetrics.size,
        languageStats: {},
        topFiles: [],
        recentErrors: [],
        recentCommits: [],
        avgLatencyMs: 0,
        toolDistribution: {},
        activityByHour: {}
    };

    let totalLatency = 0;
    let latencyCount = 0;
    const allFiles = new Map();
    const allErrors = [];
    const allCommits = [];

    for (const [, m] of sessionMetrics) {
        // Basic aggregation
        newMetrics.totalInputTokens += m.inputTokens;
        newMetrics.totalOutputTokens += m.outputTokens;
        newMetrics.totalCacheReadTokens += m.cacheReadTokens;
        newMetrics.totalCacheCreationTokens += m.cacheCreationTokens;
        newMetrics.totalTokens += m.totalTokens;
        newMetrics.totalThinkingTokens += m.thinkingTokens;
        newMetrics.totalCostUsd += m.estimatedCostUsd;
        newMetrics.totalDurationMs += m.durationMs;
        newMetrics.totalToolUses += m.toolUseCount;
        newMetrics.totalErrors += m.errorCount || 0;

        // Aggregate language stats
        for (const [lang, count] of Object.entries(m.languageStats || {})) {
            newMetrics.languageStats[lang] = (newMetrics.languageStats[lang] || 0) + count;
        }

        // Aggregate tool distribution from sequence
        for (const tool of (m.toolSequence || [])) {
            newMetrics.toolDistribution[tool] = (newMetrics.toolDistribution[tool] || 0) + 1;
        }

        // Collect files
        for (const file of (m.topFiles || [])) {
            const existing = allFiles.get(file.path) || { reads: 0, writes: 0, edits: 0, total: 0 };
            existing.reads += file.reads || 0;
            existing.writes += file.writes || 0;
            existing.edits += file.edits || 0;
            existing.total += file.total || 0;
            allFiles.set(file.path, existing);
        }

        // Collect errors and commits
        allErrors.push(...(m.errors || []));
        allCommits.push(...(m.gitCommits || []));

        // Latency averaging
        if (m.avgLatencyMs > 0) {
            totalLatency += m.avgLatencyMs;
            latencyCount++;
        }

        // Track activity by hour
        if (m.peakActivityTime) {
            const hour = new Date(m.peakActivityTime).getHours();
            newMetrics.activityByHour[hour] = (newMetrics.activityByHour[hour] || 0) + 1;
        }
    }

    // Finalize aggregates
    newMetrics.avgLatencyMs = latencyCount > 0 ? totalLatency / latencyCount : 0;

    // Top 20 files across all sessions
    newMetrics.topFiles = Array.from(allFiles.entries())
        .map(([path, stats]) => ({ path, ...stats }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 20);

    // Recent errors (last 20)
    newMetrics.recentErrors = allErrors
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        .slice(0, 20);

    // Recent commits (last 20)
    newMetrics.recentCommits = allCommits
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        .slice(0, 20);

    // Find peak hour
    let maxHour = 0;
    let peakHour = null;
    for (const [hour, count] of Object.entries(newMetrics.activityByHour)) {
        if (count > maxHour) {
            maxHour = count;
            peakHour = parseInt(hour);
        }
    }
    newMetrics.peakHour = peakHour;

    globalMetrics = newMetrics;
}

// ============ SCORING SYSTEM ============
const TOOL_POINTS = {
    'Read': 10, 'Grep': 15, 'Glob': 15, 'LS': 5,
    'Edit': 25, 'Write': 30, 'NotebookEdit': 25,
    'Bash': 20, 'Task': 50,
    'WebFetch': 15, 'WebSearch': 20,
    'TodoWrite': 10, 'AskUserQuestion': 5
};

const COMBO_THRESHOLDS = [
    { tasks: 5, timeWindow: 30000, multiplier: 2 },
    { tasks: 10, timeWindow: 60000, multiplier: 3 },
    { tasks: 20, timeWindow: 120000, multiplier: 5 }
];

function updateScoring(event) {
    const tool = event.tool || event.task?.tool || 'unknown';
    const now = Date.now();
    const basePoints = TOOL_POINTS[tool] || 10;

    // Check for combo
    if (scoringState.lastTaskTime) {
        const timeSince = now - scoringState.lastTaskTime;

        if (timeSince < 30000) { // Within 30 seconds
            scoringState.currentCombo++;

            // Update multiplier based on combo
            for (const threshold of COMBO_THRESHOLDS) {
                if (scoringState.currentCombo >= threshold.tasks && timeSince < threshold.timeWindow) {
                    scoringState.comboMultiplier = Math.max(scoringState.comboMultiplier, threshold.multiplier);
                }
            }
        } else {
            // Combo broken
            scoringState.currentCombo = 1;
            scoringState.comboMultiplier = 1;
        }
    } else {
        scoringState.currentCombo = 1;
    }

    // Calculate points
    const points = basePoints * scoringState.comboMultiplier;
    scoringState.totalScore += points;
    scoringState.lastTaskTime = now;

    // Update streak (tasks without errors)
    if (!event.sessionMetrics?.errors?.length) {
        scoringState.streak++;
    } else {
        scoringState.streak = 0;
    }

    // Update high score
    if (scoringState.totalScore > scoringState.highScore) {
        scoringState.highScore = scoringState.totalScore;
    }

    // Track per-session score
    const sessionId = event.session?.id || event.task?.session;

    // Persist score
    dataStore.saveScore(scoringState.totalScore, sessionId);
    if (sessionId) {
        const current = scoringState.sessionScores.get(sessionId) || 0;
        scoringState.sessionScores.set(sessionId, current + points);
    }

    // Bonus for git operations
    if (tool === 'Bash') {
        const cmd = event.tool_input?.command || '';
        if (cmd.includes('git commit')) scoringState.totalScore += 100;
        if (cmd.includes('git push')) scoringState.totalScore += 150;
        if (cmd.includes('git merge')) scoringState.totalScore += 75;
    }
}

// ============ ACHIEVEMENT SYSTEM ============
const ACHIEVEMENTS = {
    // Milestones
    'first_blood': { name: 'First Blood', desc: 'Complete first task', icon: '🩸', check: (e, m) => m.toolUseCount >= 1 },
    'century': { name: 'Century', desc: '100 tasks in one session', icon: '💯', check: (e, m) => m.toolUseCount >= 100 },
    'thousand': { name: 'Thousand', desc: '1000 tasks in one session', icon: '🏆', check: (e, m) => m.toolUseCount >= 1000 },

    // Speed
    'speed_demon': { name: 'Speed Demon', desc: '50 tasks in 5 minutes', icon: '⚡', check: (e, m) => m.toolUseCount >= 50 && m.durationMs <= 300000 },
    'lightning': { name: 'Lightning', desc: '100 tasks in 10 minutes', icon: '🌩️', check: (e, m) => m.toolUseCount >= 100 && m.durationMs <= 600000 },

    // Endurance
    'marathon': { name: 'Marathon Runner', desc: '2+ hour session', icon: '🏃', check: (e, m) => m.durationMs >= 7200000 },
    'night_owl': { name: 'Night Owl', desc: 'Active past midnight', icon: '🦉', check: () => new Date().getHours() >= 0 && new Date().getHours() < 5 },
    'early_bird': { name: 'Early Bird', desc: 'Session before 6am', icon: '🐦', check: () => new Date().getHours() >= 4 && new Date().getHours() < 6 },

    // Quality
    'clean_sweep': { name: 'Clean Sweep', desc: '0 errors in 100+ tasks', icon: '✨', check: (e, m) => m.toolUseCount >= 100 && (m.errorCount || 0) === 0 },
    'perfectionist': { name: 'Perfectionist', desc: '500 tasks, 0 errors', icon: '💎', check: (e, m) => m.toolUseCount >= 500 && (m.errorCount || 0) === 0 },

    // Diversity
    'polyglot': { name: 'Polyglot', desc: 'Work in 5+ languages', icon: '🌍', check: (e, m) => Object.keys(m.languageStats || {}).length >= 5 },
    'full_stack': { name: 'Full Stack', desc: 'Use all tool types', icon: '🥞', check: (e, m) => {
        const tools = new Set(m.toolSequence || []);
        return tools.has('Read') && tools.has('Write') && tools.has('Edit') && tools.has('Bash') && tools.has('Grep');
    }},

    // Git
    'git_gud': { name: 'Git Gud', desc: '10 commits in one session', icon: '🎮', check: (e, m) => (m.gitCommits?.length || 0) >= 10 },
    'pusher': { name: 'Pusher', desc: '5 pushes in one session', icon: '🚀', check: (e, m) => {
        const pushCount = (m.toolSequence || []).filter((t, i, arr) =>
            t === 'Bash' && e.tool_input?.command?.includes('git push')
        ).length;
        return pushCount >= 5;
    }},

    // Volume
    'deep_diver': { name: 'Deep Diver', desc: 'Read 1000+ files', icon: '🤿', check: (e, m) => {
        const reads = (m.topFiles || []).reduce((sum, f) => sum + (f.reads || 0), 0);
        return reads >= 1000;
    }},
    'architect': { name: 'Architect', desc: 'Write 50+ new files', icon: '🏛️', check: (e, m) => {
        const writes = (m.topFiles || []).reduce((sum, f) => sum + (f.writes || 0), 0);
        return writes >= 50;
    }},

    // Scoring
    'high_scorer': { name: 'High Scorer', desc: 'Reach 10,000 points', icon: '🎯', check: () => scoringState.totalScore >= 10000 },
    'combo_master': { name: 'Combo Master', desc: 'Achieve 5x multiplier', icon: '🔥', check: () => scoringState.comboMultiplier >= 5 }
};

function checkAchievements(event, sessionMetrics) {
    for (const [id, achievement] of Object.entries(ACHIEVEMENTS)) {
        if (achievements.unlocked.includes(id)) continue;

        try {
            if (achievement.check(event, sessionMetrics)) {
                achievements.unlocked.push(id);
                dataStore.unlockAchievement(id, { name: achievement.name });
                console.log(`🏆 Achievement Unlocked: ${achievement.name} - ${achievement.desc}`);

                // Broadcast achievement to game clients
                broadcastToGames({
                    type: 'achievement_unlocked',
                    achievement: { id, ...achievement },
                    timestamp: Date.now()
                });
            }
        } catch (e) {
            // Skip failed checks
        }
    }
}

// ============ DAILY CHALLENGES ============
const CHALLENGE_POOL = [
    { id: 'read_100', name: 'Reader', desc: 'Complete 100 Read operations', target: 100, tool: 'Read' },
    { id: 'edit_50', name: 'Editor', desc: 'Complete 50 Edit operations', target: 50, tool: 'Edit' },
    { id: 'commits_3', name: 'Committer', desc: 'Make 3 git commits', target: 3, type: 'commit' },
    { id: 'repos_4', name: 'Multi-tasker', desc: 'Work in 4 different repos', target: 4, type: 'repos' },
    { id: 'combo_5x', name: 'Combo King', desc: 'Maintain 5x combo', target: 5, type: 'combo' },
    { id: 'score_500', name: 'Point Hunter', desc: 'Score 500 points in 10 minutes', target: 500, type: 'score_time' },
    { id: 'all_tools', name: 'Tool Master', desc: 'Use every tool type', target: 8, type: 'unique_tools' },
    { id: 'no_errors', name: 'Flawless', desc: 'Complete 50 tasks without errors', target: 50, type: 'streak' }
];

function initializeDailyChallenges() {
    const today = new Date().toDateString();
    if (dailyChallenges.date !== today) {
        // New day, generate new challenges
        const shuffled = [...CHALLENGE_POOL].sort(() => Math.random() - 0.5);
        dailyChallenges = {
            date: today,
            challenges: shuffled.slice(0, 3),
            progress: {}
        };
        dataStore.saveChallenges(today, dailyChallenges.challenges, {});
        console.log('📅 New daily challenges generated');
    }
}

function updateChallengeProgress(event) {
    initializeDailyChallenges();

    const tool = event.tool || event.task?.tool;
    const sm = event.sessionMetrics;

    for (const challenge of dailyChallenges.challenges) {
        if (dailyChallenges.progress[challenge.id]?.completed) continue;

        let progress = dailyChallenges.progress[challenge.id]?.value || 0;

        if (challenge.tool && tool === challenge.tool) {
            progress++;
        } else if (challenge.type === 'commit' && tool === 'Bash' && event.tool_input?.command?.includes('git commit')) {
            progress++;
        } else if (challenge.type === 'combo' && scoringState.comboMultiplier >= challenge.target) {
            progress = challenge.target;
        } else if (challenge.type === 'repos') {
            progress = sessionMetrics.size;
        } else if (challenge.type === 'unique_tools' && sm?.toolSequence) {
            progress = new Set(sm.toolSequence).size;
        } else if (challenge.type === 'streak') {
            progress = scoringState.streak;
        }

        dailyChallenges.progress[challenge.id] = {
            value: progress,
            completed: progress >= challenge.target
        };

        if (progress >= challenge.target && !dailyChallenges.progress[challenge.id].announced) {
            dailyChallenges.progress[challenge.id].announced = true;
            console.log(`🎯 Challenge Complete: ${challenge.name}`);
            scoringState.totalScore += 500; // Bonus for completing challenge
            dataStore.completeChallenge(challenge.id, { name: challenge.name });

            broadcastToGames({
                type: 'challenge_completed',
                challenge,
                timestamp: Date.now()
            });
        }
    }

    // Persist challenge progress
    dataStore.saveChallenges(dailyChallenges.date, dailyChallenges.challenges, dailyChallenges.progress);
}

// Helper to broadcast to game clients only
function broadcastToGames(message) {
    const data = JSON.stringify(message);
    gameClients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(data);
        }
    });
}

// Track stats for a faction/project (for After Action Reports)
function trackFactionStats(event) {
    const project = event.session?.project || event.task?.project;
    if (!project) return;

    // Initialize if not exists
    if (!factionStats.has(project)) {
        factionStats.set(project, {
            project,
            startTime: Date.now(),
            tasks: 0,
            kills: 0,
            errors: 0,
            commits: 0,
            reads: 0,
            writes: 0,
            edits: 0,
            bashes: 0,
            toolDistribution: {},
            score: 0
        });
    }

    const stats = factionStats.get(project);
    const tool = event.tool || event.task?.tool || 'unknown';

    // Count tasks
    stats.tasks++;

    // Track tool usage
    stats.toolDistribution[tool] = (stats.toolDistribution[tool] || 0) + 1;

    // Track specific operations
    if (tool === 'Read') stats.reads++;
    else if (tool === 'Write') stats.writes++;
    else if (tool === 'Edit') stats.edits++;
    else if (tool === 'Bash') {
        stats.bashes++;
        const cmd = event.tool_input?.command || '';
        if (cmd.includes('git commit')) stats.commits++;
    }

    // Track errors
    if (event.sessionMetrics?.errorCount > 0) {
        stats.errors += event.sessionMetrics.errorCount;
    }

    // Track score contribution
    const basePoints = TOOL_POINTS[tool] || 10;
    stats.score += basePoints * scoringState.comboMultiplier;
}

// Trigger After Action Report on git push
function checkForGitPush(event) {
    const tool = event.tool || event.task?.tool;
    if (tool !== 'Bash') return;

    const cmd = event.tool_input?.command || '';
    if (!cmd.includes('git push')) return;

    const project = event.session?.project || event.task?.project;
    if (!project || !factionStats.has(project)) return;

    const stats = factionStats.get(project);
    const duration = Date.now() - stats.startTime;

    // Create AAR event
    const aarEvent = {
        type: 'after_action_report',
        project,
        stats: {
            ...stats,
            duration,
            durationFormatted: formatDuration(duration),
            timestamp: Date.now()
        }
    };

    console.log(`📋 After Action Report for ${project}:`);
    console.log(`   Tasks: ${stats.tasks} | Commits: ${stats.commits} | Score: ${stats.score}`);
    console.log(`   Reads: ${stats.reads} | Writes: ${stats.writes} | Edits: ${stats.edits}`);

    // Broadcast AAR to games
    broadcastToGames(aarEvent);

    // Reset faction stats for next deployment
    factionStats.delete(project);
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
