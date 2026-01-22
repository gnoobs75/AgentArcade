// DataStore - JSON file-based persistence for Agent Arcade
// Stores sessions, achievements, scores, challenges, and settings

import fs from 'fs';
import path from 'path';

const DATA_DIR = process.env.TAPPER_DATA_DIR || './data';
const FILES = {
    sessions: 'sessions.json',
    achievements: 'achievements.json',
    scores: 'scores.json',
    challenges: 'challenges.json',
    settings: 'settings.json',
    history: 'history.json'
};

// Ensure data directory exists
function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

// Read JSON file safely
function readJSON(filename, defaultValue = {}) {
    const filePath = path.join(DATA_DIR, filename);
    try {
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(content);
        }
    } catch (e) {
        console.error(`Error reading ${filename}:`, e.message);
    }
    return defaultValue;
}

// Write JSON file safely (atomic write)
function writeJSON(filename, data) {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    const tempPath = filePath + '.tmp';
    try {
        fs.writeFileSync(tempPath, JSON.stringify(data, null, 2));
        fs.renameSync(tempPath, filePath);
        return true;
    } catch (e) {
        console.error(`Error writing ${filename}:`, e.message);
        return false;
    }
}

export class DataStore {
    constructor() {
        ensureDataDir();
        this.cache = {
            sessions: null,
            achievements: null,
            scores: null,
            challenges: null,
            settings: null
        };
        this.saveDebounceTimers = {};
    }

    // ============ SESSIONS ============
    getSessions() {
        if (!this.cache.sessions) {
            this.cache.sessions = readJSON(FILES.sessions, { sessions: {}, lastUpdated: null });
        }
        return this.cache.sessions;
    }

    saveSession(sessionId, data) {
        const sessions = this.getSessions();
        sessions.sessions[sessionId] = {
            ...data,
            lastSaved: Date.now()
        };
        sessions.lastUpdated = Date.now();
        this.cache.sessions = sessions;
        this.debouncedSave('sessions', FILES.sessions, sessions);
    }

    getSession(sessionId) {
        const sessions = this.getSessions();
        return sessions.sessions[sessionId] || null;
    }

    // ============ ACHIEVEMENTS ============
    getAchievements() {
        if (!this.cache.achievements) {
            this.cache.achievements = readJSON(FILES.achievements, {
                unlocked: [],
                progress: {},
                history: []
            });
        }
        return this.cache.achievements;
    }

    unlockAchievement(achievementId, metadata = {}) {
        const achievements = this.getAchievements();
        if (!achievements.unlocked.includes(achievementId)) {
            achievements.unlocked.push(achievementId);
            achievements.history.push({
                id: achievementId,
                unlockedAt: Date.now(),
                ...metadata
            });
            this.cache.achievements = achievements;
            this.debouncedSave('achievements', FILES.achievements, achievements);
            return true;
        }
        return false;
    }

    isAchievementUnlocked(achievementId) {
        return this.getAchievements().unlocked.includes(achievementId);
    }

    updateAchievementProgress(achievementId, progress) {
        const achievements = this.getAchievements();
        achievements.progress[achievementId] = progress;
        this.cache.achievements = achievements;
        this.debouncedSave('achievements', FILES.achievements, achievements);
    }

    // ============ SCORES ============
    getScores() {
        if (!this.cache.scores) {
            this.cache.scores = readJSON(FILES.scores, {
                highScore: 0,
                totalScore: 0,
                dailyScores: {},
                weeklyScores: {},
                sessionScores: {}
            });
        }
        return this.cache.scores;
    }

    saveScore(score, sessionId = null) {
        const scores = this.getScores();
        scores.totalScore = score;

        if (score > scores.highScore) {
            scores.highScore = score;
        }

        // Track daily score
        const today = new Date().toISOString().split('T')[0];
        scores.dailyScores[today] = Math.max(scores.dailyScores[today] || 0, score);

        // Track weekly score
        const week = getWeekNumber();
        scores.weeklyScores[week] = Math.max(scores.weeklyScores[week] || 0, score);

        // Track session score
        if (sessionId) {
            scores.sessionScores[sessionId] = score;
        }

        this.cache.scores = scores;
        this.debouncedSave('scores', FILES.scores, scores);
    }

    getHighScore() {
        return this.getScores().highScore;
    }

    // ============ CHALLENGES ============
    getChallenges() {
        if (!this.cache.challenges) {
            this.cache.challenges = readJSON(FILES.challenges, {
                currentDate: null,
                challenges: [],
                progress: {},
                completedHistory: []
            });
        }
        return this.cache.challenges;
    }

    saveChallenges(date, challenges, progress) {
        const data = this.getChallenges();
        data.currentDate = date;
        data.challenges = challenges;
        data.progress = progress;
        this.cache.challenges = data;
        this.debouncedSave('challenges', FILES.challenges, data);
    }

    completeChallenge(challengeId, metadata = {}) {
        const challenges = this.getChallenges();
        challenges.completedHistory.push({
            id: challengeId,
            completedAt: Date.now(),
            date: challenges.currentDate,
            ...metadata
        });
        this.cache.challenges = challenges;
        this.debouncedSave('challenges', FILES.challenges, challenges);
    }

    // ============ SETTINGS ============
    getSettings() {
        if (!this.cache.settings) {
            this.cache.settings = readJSON(FILES.settings, {
                theme: 'arcade',
                soundEnabled: true,
                notificationsEnabled: true,
                metricsVisible: false,
                autoConnect: true
            });
        }
        return this.cache.settings;
    }

    saveSetting(key, value) {
        const settings = this.getSettings();
        settings[key] = value;
        this.cache.settings = settings;
        writeJSON(FILES.settings, settings);
    }

    saveSettings(newSettings) {
        const settings = { ...this.getSettings(), ...newSettings };
        this.cache.settings = settings;
        writeJSON(FILES.settings, settings);
    }

    // ============ HISTORY (Event log for replay) ============
    saveEvent(event) {
        const historyPath = path.join(DATA_DIR, FILES.history);
        try {
            fs.appendFileSync(historyPath, JSON.stringify(event) + '\n');
        } catch (e) {
            console.error('Error saving event:', e.message);
        }
    }

    getEventHistory(limit = 100, offset = 0) {
        const historyPath = path.join(DATA_DIR, FILES.history);
        try {
            if (!fs.existsSync(historyPath)) return [];
            const content = fs.readFileSync(historyPath, 'utf8');
            const lines = content.trim().split('\n');
            return lines
                .slice(-limit - offset, lines.length - offset)
                .map(line => {
                    try { return JSON.parse(line); }
                    catch { return null; }
                })
                .filter(Boolean);
        } catch (e) {
            console.error('Error reading history:', e.message);
            return [];
        }
    }

    // ============ CLEANUP ============
    cleanOldData(retentionDays = 30) {
        const cutoff = Date.now() - (retentionDays * 24 * 60 * 60 * 1000);

        // Clean old sessions
        const sessions = this.getSessions();
        for (const [id, session] of Object.entries(sessions.sessions)) {
            if (session.lastSaved && session.lastSaved < cutoff) {
                delete sessions.sessions[id];
            }
        }
        writeJSON(FILES.sessions, sessions);

        // Clean old daily scores
        const scores = this.getScores();
        for (const date of Object.keys(scores.dailyScores)) {
            if (new Date(date).getTime() < cutoff) {
                delete scores.dailyScores[date];
            }
        }
        writeJSON(FILES.scores, scores);

        console.log('🧹 Old data cleaned up');
    }

    // ============ EXPORT/IMPORT ============
    exportAll() {
        return {
            sessions: this.getSessions(),
            achievements: this.getAchievements(),
            scores: this.getScores(),
            challenges: this.getChallenges(),
            settings: this.getSettings(),
            exportedAt: Date.now()
        };
    }

    importAll(data) {
        if (data.sessions) writeJSON(FILES.sessions, data.sessions);
        if (data.achievements) writeJSON(FILES.achievements, data.achievements);
        if (data.scores) writeJSON(FILES.scores, data.scores);
        if (data.challenges) writeJSON(FILES.challenges, data.challenges);
        if (data.settings) writeJSON(FILES.settings, data.settings);

        // Clear cache to force reload
        this.cache = {
            sessions: null,
            achievements: null,
            scores: null,
            challenges: null,
            settings: null
        };
    }

    // Debounced save to prevent excessive writes
    debouncedSave(key, filename, data, delay = 1000) {
        if (this.saveDebounceTimers[key]) {
            clearTimeout(this.saveDebounceTimers[key]);
        }
        this.saveDebounceTimers[key] = setTimeout(() => {
            writeJSON(filename, data);
        }, delay);
    }
}

// Helper to get week number
function getWeekNumber() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const diff = now - start;
    const oneWeek = 604800000;
    return `${now.getFullYear()}-W${Math.ceil(diff / oneWeek)}`;
}

// Singleton instance
export const dataStore = new DataStore();
