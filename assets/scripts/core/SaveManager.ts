import { computeDailyStreak, getDailyStars, isValidDateKey } from './DailyChallenge';
import { TOTAL_CELLS } from './GameEngine';
import { GameSession, validDailyResume, validResume } from './GameSession';
import type { DailyResumeState, ResumeState } from './GameSession';
import { isValidLang } from './I18n';
import type { Lang } from './I18n';
import { LEVEL_COUNT } from './LevelManager';
import type { StarRating } from './LevelManager';

export interface DailyRecord {
    bestMoves: number;
    stars: StarRating;
}

export interface DailyStats {
    completedCount: number;
    streak: number;
    todayRecord: DailyRecord | null;
}

export type PlayMode = 'campaign' | 'daily';

export interface SaveData {
    currentLevel: number;
    unlockedLevel: number;
    soundEnabled: boolean;
    bestMoves: Record<number, number>;
    resume: ResumeState | null;
    paused?: Record<number, ResumeState>;
    language?: Lang;
    dailyRecords?: Record<string, DailyRecord>;
    dailyResume?: DailyResumeState | null;
    lastMode?: PlayMode;
}

interface StoragePort {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const KEY = 'yichuandaodi_save_v5';
const V4_KEY = 'yichuandaodi_save_v4';
const V3_KEY = 'yichuandaodi_save_v3';
const V2_KEY = 'yichuandaodi_save_v2';
const V1_KEY = 'yichuandaodi_save_v1';
const V3_FINAL_LEVEL_INDEX = 19;

function validLevel(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0 && value < 0x7fffffff;
}

function validMoveCount(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= TOTAL_CELLS;
}

function validStarRating(value: unknown): value is StarRating {
    return value === 1 || value === 2 || value === 3;
}

function decode(data: Partial<SaveData>, sourceVersion: 'v5' | 'v4' | 'v3' | 'v2' | 'v1'): SaveData {
    const migrating = sourceVersion !== 'v5';
    const rawCurrent = validLevel(data.currentLevel!) ? data.currentLevel! : 0;
    const rawUnlocked = validLevel(data.unlockedLevel!) ? data.unlockedLevel! : 0;

    // Players who cleared old v3's final Level 20 (index 19) unlock Level 21 (index 20) directly.
    const clearedV3Final =
        sourceVersion === 'v3' &&
        data.bestMoves !== null &&
        typeof data.bestMoves === 'object' &&
        !Array.isArray(data.bestMoves) &&
        validMoveCount((data.bestMoves as Record<number, unknown>)[V3_FINAL_LEVEL_INDEX]);

    const unlockedBase = Math.max(rawCurrent, rawUnlocked, clearedV3Final ? V3_FINAL_LEVEL_INDEX + 1 : 0);
    const unlockedLevel = Math.min(LEVEL_COUNT - 1, unlockedBase);

    const bestMoves: Record<number, number> = {};
    if (data.bestMoves && typeof data.bestMoves === 'object' && !Array.isArray(data.bestMoves)) {
        for (const key of Object.keys(data.bestMoves)) {
            const index = Number(key);
            const n = data.bestMoves[index];
            // Only the first board is unchanged across campaign editions.
            if (migrating && index !== 0) continue;
            if (String(index) === key && validLevel(index) && index <= unlockedLevel && validMoveCount(n)) {
                bestMoves[index] = n;
            }
        }
    }

    const promotedCurrent = clearedV3Final && rawCurrent === V3_FINAL_LEVEL_INDEX ? V3_FINAL_LEVEL_INDEX + 1 : rawCurrent;
    const currentLevel = Math.min(promotedCurrent, unlockedLevel);
    const save: SaveData = {
        currentLevel,
        unlockedLevel,
        bestMoves,
        soundEnabled: typeof data.soundEnabled === 'boolean' ? data.soundEnabled : true,
        resume: validResume(data.resume, currentLevel),
    };

    if (data.paused && typeof data.paused === 'object' && !Array.isArray(data.paused)) {
        for (const key of Object.keys(data.paused)) {
            const index = Number(key);
            if (String(index) !== key || !validLevel(index) || index > unlockedLevel || index === currentLevel) continue;
            const state = validResume(data.paused[index], index);
            if (state && state.history.length) (save.paused ??= {})[index] = state;
        }
    }

    if (isValidLang(data.language)) {
        save.language = data.language;
    }

    if (data.dailyRecords && typeof data.dailyRecords === 'object' && !Array.isArray(data.dailyRecords)) {
        for (const dateKey of Object.keys(data.dailyRecords)) {
            if (!isValidDateKey(dateKey)) continue;
            const rec = data.dailyRecords[dateKey];
            if (rec && typeof rec === 'object' && validMoveCount(rec.bestMoves)) {
                const stars = validStarRating(rec.stars) ? rec.stars : getDailyStars(dateKey, rec.bestMoves);
                (save.dailyRecords ??= {})[dateKey] = { bestMoves: rec.bestMoves, stars };
            }
        }
    }

    const dailyResume = validDailyResume(data.dailyResume);
    if (dailyResume && dailyResume.history.length > 0) {
        save.dailyResume = dailyResume;
        if (data.lastMode === 'daily') {
            save.lastMode = 'daily';
        }
    }

    return save;
}

export class SaveManager {
    readonly data: SaveData;
    readonly migrated: boolean;
    private storage: StoragePort;

    constructor(storage: StoragePort) {
        this.storage = storage;
        const stored = this.read(KEY);
        if (stored) {
            this.migrated = false;
            this.data = decode(stored, 'v5');
            return;
        }
        const v4 = this.read(V4_KEY);
        if (v4) {
            this.migrated = true;
            this.data = decode(v4, 'v4');
            this.flush(); // Leave previous campaigns intact for rollback.
            return;
        }
        const v3 = this.read(V3_KEY);
        if (v3) {
            this.migrated = true;
            this.data = decode(v3, 'v3');
            this.flush(); // Leave previous campaigns intact for rollback.
            return;
        }
        const v2 = this.read(V2_KEY);
        if (v2) {
            this.migrated = true;
            this.data = decode(v2, 'v2');
            this.flush();
            return;
        }
        const v1 = this.read(V1_KEY);
        if (v1) {
            this.migrated = true;
            this.data = decode(v1, 'v1');
            this.flush();
            return;
        }
        this.migrated = false;
        this.data = decode({}, 'v5');
    }

    private read(key: string): Partial<SaveData> | null {
        try {
            const raw = this.storage.getItem(key);
            const value = raw && JSON.parse(raw);
            return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
        } catch (err) {
            console.warn('[SaveManager] Cannot read', key, err);
            return null;
        }
    }

    flush(): void {
        try {
            this.storage.setItem(KEY, JSON.stringify(this.data));
        } catch (err) {
            console.warn('[SaveManager] Cannot persist progress', err);
        }
    }

    setSound(enabled: boolean): void {
        this.data.soundEnabled = enabled;
        this.flush();
    }

    setLanguage(lang: Lang): void {
        this.data.language = lang;
        this.flush();
    }

    sessionForLevel(level: number): GameSession | null {
        if (!validLevel(level) || level > this.data.unlockedLevel) return null;
        const resume = level === this.data.currentLevel ? this.data.resume : this.data.paused?.[level];
        return new GameSession(level, resume);
    }

    sessionForDaily(dateKey: string, forceReset = false): GameSession {
        const resume = !forceReset ? validDailyResume(this.data.dailyResume, dateKey) : null;
        return GameSession.forDaily(dateKey, resume);
    }

    hasDailyResume(dateKey: string): boolean {
        const resume = validDailyResume(this.data.dailyResume, dateKey);
        return !!resume && resume.history.length > 0;
    }

    shouldResumeDailyOnLaunch(todayKey: string): boolean {
        return this.data.lastMode === 'daily' && this.hasDailyResume(todayKey);
    }

    getDailyRecord(dateKey: string): DailyRecord | null {
        return this.data.dailyRecords?.[dateKey] ?? null;
    }

    getDailyStats(todayKey: string): DailyStats {
        const records = this.data.dailyRecords ?? {};
        const keys = Object.keys(records);
        return {
            completedCount: keys.length,
            streak: computeDailyStreak(keys, todayKey),
            todayRecord: records[todayKey] ?? null,
        };
    }

    commit(session: GameSession): void {
        if (session.isDaily) {
            const dateKey = session.dailyDateKey!;
            if (session.status === 'won') {
                const steps = session.steps;
                const stars = getDailyStars(dateKey, steps);
                const prev = this.data.dailyRecords?.[dateKey];
                (this.data.dailyRecords ??= {})[dateKey] = {
                    bestMoves: prev ? Math.min(prev.bestMoves, steps) : steps,
                    stars: prev ? (Math.max(prev.stars, stars) as StarRating) : stars,
                };
                if (this.data.dailyResume?.dateKey === dateKey) {
                    delete this.data.dailyResume;
                }
                delete this.data.lastMode;
            } else {
                const cp = session.dailyCheckpoint();
                if (cp && cp.history.length > 0) {
                    this.data.dailyResume = cp;
                    this.data.lastMode = 'daily';
                } else {
                    if (this.data.dailyResume?.dateKey === dateKey) {
                        delete this.data.dailyResume;
                    }
                    delete this.data.lastMode;
                }
            }
            this.flush();
            return;
        }

        delete this.data.lastMode;
        const level = session.level;
        const won = session.status === 'won';
        // Keep only unfinished boards with moves. Resetting the active level discards its history.
        const previous = this.data.resume;
        if (previous && previous.level !== level && previous.history.length) {
            (this.data.paused ??= {})[previous.level] = previous;
        }
        if (this.data.paused) delete this.data.paused[level];
        if (won) {
            const best = this.data.bestMoves[level];
            this.data.bestMoves[level] = best ? Math.min(best, session.steps) : session.steps;
        }
        this.data.currentLevel = won ? Math.min(level + 1, LEVEL_COUNT - 1) : level;
        this.data.unlockedLevel = Math.max(this.data.unlockedLevel, this.data.currentLevel);
        this.data.resume = won ? this.data.paused?.[level + 1] ?? null : session.checkpoint();
        if (won && this.data.paused) delete this.data.paused[level + 1];
        this.flush();
    }
}
