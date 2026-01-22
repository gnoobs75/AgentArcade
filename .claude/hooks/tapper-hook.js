#!/usr/bin/env node
// Agent Tapper Hook - Enhanced Version with Token Tracking
// Captures detailed metrics from Claude Code sessions including token usage

import http from 'http';
import fs from 'fs';
import { basename } from 'path';

const TAPPER_URL = 'http://localhost:3001/event';
const DEBUG_LOG = 'C:/Claude/Tapper/hook-debug.log';

function log(msg) {
    const timestamp = new Date().toISOString();
    fs.appendFileSync(DEBUG_LOG, `${timestamp}: ${msg}\n`);
}

log('Hook started');

const SESSION_ID = `claude-${process.ppid}`;
const WORKING_DIR = process.cwd();
const PROJECT_NAME = basename(WORKING_DIR);

// Token pricing (per million tokens) - Claude Opus 4.5
const PRICING = {
    input: 15.00,
    output: 75.00,
    cacheRead: 1.50,
    cacheCreation: 18.75
};

// Parse transcript file to extract session metrics
function parseTranscript(transcriptPath) {
    const metrics = {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        totalTokens: 0,
        thinkingTokens: 0,
        messageCount: 0,
        toolUseCount: 0,
        model: null,
        startTime: null,
        lastTime: null,
        durationMs: 0,
        estimatedCostUsd: 0
    };

    if (!transcriptPath || !fs.existsSync(transcriptPath)) {
        return metrics;
    }

    try {
        const content = fs.readFileSync(transcriptPath, 'utf8');
        const lines = content.trim().split('\n');

        for (const line of lines) {
            try {
                const entry = JSON.parse(line);

                // Track timestamps
                if (entry.timestamp) {
                    const ts = new Date(entry.timestamp).getTime();
                    if (!metrics.startTime || ts < metrics.startTime) {
                        metrics.startTime = ts;
                    }
                    if (!metrics.lastTime || ts > metrics.lastTime) {
                        metrics.lastTime = ts;
                    }
                }

                // Extract usage data from assistant messages
                if (entry.type === 'assistant' && entry.message?.usage) {
                    const usage = entry.message.usage;
                    metrics.inputTokens += usage.input_tokens || 0;
                    metrics.outputTokens += usage.output_tokens || 0;
                    metrics.cacheReadTokens += usage.cache_read_input_tokens || 0;
                    metrics.cacheCreationTokens += usage.cache_creation_input_tokens || 0;
                    metrics.messageCount++;

                    if (entry.message.model && !metrics.model) {
                        metrics.model = entry.message.model;
                    }
                }

                // Count tool uses
                if (entry.message?.content) {
                    const content = entry.message.content;
                    if (Array.isArray(content)) {
                        for (const block of content) {
                            if (block.type === 'tool_use') {
                                metrics.toolUseCount++;
                            }
                            if (block.type === 'thinking' && block.thinking) {
                                // Estimate thinking tokens (rough: 4 chars per token)
                                metrics.thinkingTokens += Math.ceil(block.thinking.length / 4);
                            }
                        }
                    }
                }
            } catch (parseErr) {
                // Skip malformed lines
            }
        }

        // Calculate derived metrics
        metrics.totalTokens = metrics.inputTokens + metrics.outputTokens +
                              metrics.cacheReadTokens + metrics.cacheCreationTokens;

        if (metrics.startTime && metrics.lastTime) {
            metrics.durationMs = metrics.lastTime - metrics.startTime;
        }

        // Calculate estimated cost
        metrics.estimatedCostUsd = (
            (metrics.inputTokens / 1000000) * PRICING.input +
            (metrics.outputTokens / 1000000) * PRICING.output +
            (metrics.cacheReadTokens / 1000000) * PRICING.cacheRead +
            (metrics.cacheCreationTokens / 1000000) * PRICING.cacheCreation
        );

    } catch (err) {
        log(`Transcript parse error: ${err.message}`);
    }

    return metrics;
}

log(`Session: ${SESSION_ID}, Project: ${PROJECT_NAME}, CWD: ${WORKING_DIR}`);

let inputData = '';

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    inputData += chunk;
});

process.stdin.on('end', async () => {
    log(`Input complete. Total: ${inputData.length} bytes`);

    try {
        const hookData = JSON.parse(inputData);
        log(`Parsed JSON. Tool: ${hookData.tool_name || hookData.tool || 'unknown'}`);
        await sendToTapper(hookData);
        log('Event sent successfully');
    } catch (e) {
        log(`Error: ${e.message}`);
    }
    process.exit(0);
});

process.stdin.on('error', (e) => {
    log(`stdin error: ${e.message}`);
});

setTimeout(() => {
    log('Timeout - no input received after 5 seconds');
    process.exit(0);
}, 5000);

function sendToTapper(hookData) {
    return new Promise((resolve) => {
        const tool = hookData.tool_name || hookData.tool || 'Unknown';
        const input = hookData.tool_input || hookData.input || {};
        const output = hookData.tool_response || hookData.tool_output || hookData.output || null;

        // Extract detailed metrics
        const metrics = extractMetrics(tool, input, output);
        const fileInfo = extractFileInfo(tool, input, output);

        // Parse transcript for token/timing metrics
        const sessionMetrics = parseTranscript(hookData.transcript_path);
        log(`Session metrics: ${sessionMetrics.totalTokens} tokens, $${sessionMetrics.estimatedCostUsd.toFixed(4)}`);

        const event = {
            type: 'tool_invoked',
            source: 'hook',
            session: {
                id: hookData.session_id || SESSION_ID,
                project: PROJECT_NAME,
                cwd: WORKING_DIR,
                pid: process.ppid,
                transcriptPath: hookData.transcript_path
            },
            tool: tool,
            tool_input: summarizeInput(input),
            tool_response: summarizeOutput(output),
            metrics: metrics,
            fileInfo: fileInfo,
            sessionMetrics: sessionMetrics,  // Token/timing data from transcript
            task: {
                id: `${SESSION_ID}-${Date.now()}`,
                name: getTaskName(tool),
                icon: getTaskIcon(tool),
                tool: tool,
                priority: getPriority(tool),
                details: getDetails(hookData),
                session: hookData.session_id || SESSION_ID,
                project: PROJECT_NAME
            },
            timestamp: Date.now()
        };

        const data = JSON.stringify(event);
        log(`Sending event for ${tool}`);

        const url = new URL(TAPPER_URL);
        const options = {
            hostname: url.hostname,
            port: url.port || 3001,
            path: url.pathname,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data)
            },
            timeout: 2000
        };

        const req = http.request(options, (res) => {
            log(`HTTP response: ${res.statusCode}`);
            resolve();
        });

        req.on('error', (e) => {
            log(`HTTP error: ${e.message}`);
            resolve();
        });

        req.write(data);
        req.end();
    });
}

function extractMetrics(tool, input, output) {
    const metrics = {
        linesAdded: 0,
        linesRemoved: 0,
        charactersChanged: 0,
        filesMatched: 0
    };

    try {
        if (tool === 'Edit') {
            const oldStr = input.old_string || '';
            const newStr = input.new_string || '';
            const oldLines = oldStr.split('\n').length;
            const newLines = newStr.split('\n').length;
            metrics.linesAdded = Math.max(0, newLines - oldLines);
            metrics.linesRemoved = Math.max(0, oldLines - newLines);
            metrics.charactersChanged = Math.abs(newStr.length - oldStr.length);
        }

        if (tool === 'Write') {
            const content = input.content || '';
            metrics.linesAdded = content.split('\n').length;
        }

        if (tool === 'Grep' && output) {
            metrics.filesMatched = output.numFiles || 0;
        }

        if (tool === 'Glob' && output) {
            metrics.filesMatched = Array.isArray(output) ? output.length : 0;
        }
    } catch (e) {
        log(`Metrics extraction error: ${e.message}`);
    }

    return metrics;
}

function extractFileInfo(tool, input, output) {
    const fileInfo = {
        filePath: null,
        fileName: null,
        fileType: null,
        lineCount: null
    };

    try {
        if (input.file_path) {
            fileInfo.filePath = input.file_path;
            fileInfo.fileName = basename(input.file_path);
            const ext = input.file_path.split('.').pop();
            fileInfo.fileType = ext || 'unknown';
        }

        if (tool === 'Read' && output?.file?.content) {
            fileInfo.lineCount = output.file.content.split('\n').length;
        }
    } catch (e) {
        log(`FileInfo extraction error: ${e.message}`);
    }

    return fileInfo;
}

function getTaskName(tool) {
    const names = {
        'Read': 'Read file', 'Write': 'Write file', 'Edit': 'Edit code',
        'Grep': 'Search code', 'Glob': 'Find files', 'Bash': 'Run command',
        'Task': 'Sub-agent', 'WebFetch': 'Fetch URL', 'WebSearch': 'Web search',
        'TodoWrite': 'Update todos', 'AskUserQuestion': 'Ask user',
        'NotebookEdit': 'Edit notebook', 'LS': 'List directory'
    };
    return names[tool] || tool || 'Task';
}

function getTaskIcon(tool) {
    const icons = {
        'Read': '📄', 'Write': '✍️', 'Edit': '✏️', 'Grep': '🔍', 'Glob': '📁',
        'Bash': '💻', 'Task': '🤖', 'WebFetch': '🌐', 'WebSearch': '🔎',
        'TodoWrite': '📋', 'AskUserQuestion': '❓', 'NotebookEdit': '📓', 'LS': '📂'
    };
    return icons[tool] || '📋';
}

function getPriority(tool) {
    return ['Bash', 'Write', 'Edit', 'Task'].includes(tool) ? 'high' : 'normal';
}

function getDetails(data) {
    const input = data.tool_input || data.input || {};
    if (input.file_path) return basename(input.file_path);
    if (input.pattern) return String(input.pattern).substring(0, 40);
    if (input.command) return String(input.command).substring(0, 50);
    if (input.query) return String(input.query).substring(0, 40);
    if (input.url) return String(input.url).substring(0, 50);
    return '';
}

function summarizeInput(input) {
    if (!input) return null;
    try {
        const summary = {};
        for (const [key, value] of Object.entries(input)) {
            if (typeof value === 'string') {
                summary[key] = value.length > 300 ? value.substring(0, 300) + '...' : value;
            } else if (Array.isArray(value)) {
                summary[key] = `[${value.length} items]`;
            } else {
                summary[key] = value;
            }
        }
        return summary;
    } catch {
        return input;
    }
}

function summarizeOutput(output) {
    if (!output) return null;
    try {
        if (typeof output === 'object') {
            // Extract useful summary info
            const summary = {};
            if (output.type) summary.type = output.type;
            if (output.numFiles !== undefined) summary.numFiles = output.numFiles;
            if (output.filenames) summary.files = output.filenames.slice(0, 5);
            if (output.file?.filePath) summary.filePath = output.file.filePath;
            if (output.content) {
                summary.contentLength = output.content.length;
                summary.contentPreview = output.content.substring(0, 200);
            }
            if (output.file?.content) {
                summary.contentLength = output.file.content.length;
                summary.lineCount = output.file.content.split('\n').length;
            }
            return summary;
        }
        const str = String(output);
        return str.length > 500 ? str.substring(0, 500) + '...' : str;
    } catch {
        return String(output).substring(0, 500);
    }
}
