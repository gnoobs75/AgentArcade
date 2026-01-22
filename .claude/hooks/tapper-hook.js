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

// Language detection from file extension
const LANGUAGE_MAP = {
    'js': 'JavaScript', 'jsx': 'JavaScript', 'ts': 'TypeScript', 'tsx': 'TypeScript',
    'py': 'Python', 'rb': 'Ruby', 'go': 'Go', 'rs': 'Rust', 'java': 'Java',
    'c': 'C', 'cpp': 'C++', 'h': 'C', 'hpp': 'C++', 'cs': 'C#',
    'php': 'PHP', 'swift': 'Swift', 'kt': 'Kotlin', 'scala': 'Scala',
    'html': 'HTML', 'css': 'CSS', 'scss': 'SCSS', 'less': 'LESS',
    'json': 'JSON', 'yaml': 'YAML', 'yml': 'YAML', 'xml': 'XML',
    'md': 'Markdown', 'txt': 'Text', 'sh': 'Shell', 'bash': 'Shell',
    'sql': 'SQL', 'graphql': 'GraphQL', 'vue': 'Vue', 'svelte': 'Svelte'
};

function detectLanguage(filePath) {
    if (!filePath) return null;
    const ext = filePath.split('.').pop()?.toLowerCase();
    return LANGUAGE_MAP[ext] || null;
}

// Parse transcript file to extract comprehensive session metrics
function parseTranscript(transcriptPath) {
    const metrics = {
        // Token metrics
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        totalTokens: 0,
        thinkingTokens: 0,

        // Counts
        messageCount: 0,
        toolUseCount: 0,
        errorCount: 0,

        // Timing
        model: null,
        startTime: null,
        lastTime: null,
        durationMs: 0,
        estimatedCostUsd: 0,

        // Enhanced data
        errors: [],              // Array of error messages
        fileStats: {},           // { filePath: { reads, writes, edits } }
        languageStats: {},       // { language: count }
        gitCommits: [],          // Array of commit messages
        toolLatencies: [],       // Array of { tool, latencyMs }
        toolSequence: [],        // Array of tool names in order
        peakActivityTime: null,  // Timestamp of highest activity

        // Pattern metrics
        avgLatencyMs: 0,
        longestPauseMs: 0,
        projectSwitches: 0
    };

    if (!transcriptPath || !fs.existsSync(transcriptPath)) {
        return metrics;
    }

    try {
        const content = fs.readFileSync(transcriptPath, 'utf8');
        const lines = content.trim().split('\n');

        let lastTimestamp = null;
        let latencies = [];
        let activityCounts = {}; // timestamp (minute) -> count

        for (const line of lines) {
            try {
                const entry = JSON.parse(line);
                let currentTs = null;

                // Track timestamps
                if (entry.timestamp) {
                    currentTs = new Date(entry.timestamp).getTime();
                    if (!metrics.startTime || currentTs < metrics.startTime) {
                        metrics.startTime = currentTs;
                    }
                    if (!metrics.lastTime || currentTs > metrics.lastTime) {
                        metrics.lastTime = currentTs;
                    }

                    // Track latency between events
                    if (lastTimestamp) {
                        const latency = currentTs - lastTimestamp;
                        latencies.push(latency);
                        if (latency > metrics.longestPauseMs) {
                            metrics.longestPauseMs = latency;
                        }
                    }
                    lastTimestamp = currentTs;

                    // Track activity per minute for peak detection
                    const minute = Math.floor(currentTs / 60000);
                    activityCounts[minute] = (activityCounts[minute] || 0) + 1;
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

                // Process message content
                if (entry.message?.content) {
                    const msgContent = entry.message.content;
                    if (Array.isArray(msgContent)) {
                        for (const block of msgContent) {
                            // Track tool uses
                            if (block.type === 'tool_use') {
                                metrics.toolUseCount++;
                                const toolName = block.name || 'unknown';
                                metrics.toolSequence.push(toolName);

                                // Track file operations
                                const input = block.input || {};
                                if (input.file_path) {
                                    const fp = input.file_path;
                                    if (!metrics.fileStats[fp]) {
                                        metrics.fileStats[fp] = { reads: 0, writes: 0, edits: 0 };
                                    }
                                    if (toolName === 'Read') metrics.fileStats[fp].reads++;
                                    else if (toolName === 'Write') metrics.fileStats[fp].writes++;
                                    else if (toolName === 'Edit') metrics.fileStats[fp].edits++;

                                    // Track language
                                    const lang = detectLanguage(fp);
                                    if (lang) {
                                        metrics.languageStats[lang] = (metrics.languageStats[lang] || 0) + 1;
                                    }
                                }

                                // Extract git commit messages
                                if (toolName === 'Bash' && input.command) {
                                    const cmd = input.command;
                                    const commitMatch = cmd.match(/git\s+commit\s+.*-m\s+["']([^"']+)["']/i);
                                    if (commitMatch) {
                                        metrics.gitCommits.push({
                                            message: commitMatch[1],
                                            timestamp: currentTs
                                        });
                                    }
                                }

                                // Track tool latency
                                if (currentTs && lastTimestamp) {
                                    metrics.toolLatencies.push({
                                        tool: toolName,
                                        latencyMs: currentTs - lastTimestamp
                                    });
                                }
                            }

                            // Track thinking tokens
                            if (block.type === 'thinking' && block.thinking) {
                                metrics.thinkingTokens += Math.ceil(block.thinking.length / 4);
                            }
                        }
                    }
                }

                // Track tool results for errors
                if (entry.type === 'tool_result') {
                    const result = entry.content || entry.result;
                    if (result) {
                        const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
                        // Detect errors in tool results
                        if (resultStr.includes('error') || resultStr.includes('Error') ||
                            resultStr.includes('failed') || resultStr.includes('ENOENT') ||
                            resultStr.includes('EACCES') || resultStr.includes('Exception')) {
                            metrics.errorCount++;
                            metrics.errors.push({
                                message: resultStr.substring(0, 200),
                                timestamp: currentTs,
                                tool: metrics.toolSequence[metrics.toolSequence.length - 1]
                            });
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

        // Calculate average latency
        if (latencies.length > 0) {
            metrics.avgLatencyMs = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        }

        // Find peak activity time
        let maxActivity = 0;
        for (const [minute, count] of Object.entries(activityCounts)) {
            if (count > maxActivity) {
                maxActivity = count;
                metrics.peakActivityTime = parseInt(minute) * 60000;
            }
        }

        // Calculate estimated cost
        metrics.estimatedCostUsd = (
            (metrics.inputTokens / 1000000) * PRICING.input +
            (metrics.outputTokens / 1000000) * PRICING.output +
            (metrics.cacheReadTokens / 1000000) * PRICING.cacheRead +
            (metrics.cacheCreationTokens / 1000000) * PRICING.cacheCreation
        );

        // Limit arrays to prevent huge payloads
        metrics.errors = metrics.errors.slice(-10);
        metrics.gitCommits = metrics.gitCommits.slice(-20);
        metrics.toolLatencies = metrics.toolLatencies.slice(-50);

        // Convert fileStats to top 20 most touched files
        const fileEntries = Object.entries(metrics.fileStats)
            .map(([path, stats]) => ({ path, ...stats, total: stats.reads + stats.writes + stats.edits }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 20);
        metrics.topFiles = fileEntries;
        delete metrics.fileStats; // Remove full stats to save space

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
