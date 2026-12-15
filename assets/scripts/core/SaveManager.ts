import { GameSession, validResume } from './GameSession';
import { isValidLang } from './I18n';
import type { Lang } from './I18n';
import { LEVEL_COUNT } from './LevelManager';
import type { ResumeState } from './GameSession';

export interface SaveData {
    currentLevel: number;
    unlockedLevel: number;
    soundEnabled: boolean;
    bestMoves: Record<number, number>;
    resume: ResumeState | null;
    paused?: Record<number, ResumeState>;
    language?: Lang;
}

interface StoragePort {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const KEY = 'yichuandaodi_save_v3';
const PREVIOUS = 'yichuandaodi_save_v2';
const LEGACY = 'yichuandaodi_save_v1';

function validLevel(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0 && value < 0x7fffffff;
}

function decode(data: Partial<SaveData>, migrating: boolean): SaveData {
    const current = validLevel(data.currentLevel!) ? data.currentLevel! : 0;
    const unlockedLevel = Math.min(LEVEL_COUNT - 1, Math.max(current,
        validLevel(data.unlockedLevel!) ? data.unlockedLevel! : 0));
    const bestMoves: Record<number, number> = {};
    if (data.bestMoves && typeof data.bestMoves === 'object' && !Array.isArray(data.bestMoves)) {
        for (const key of Object.keys(data.bestMoves)) {
            const index = Number(key);
            const n = data.bestMoves[index];
            // Only the first board is unchanged from the previous campaign.
            if (migrating && index !== 0) continue;
            if (String(index) === key && validLevel(index) && index <= unlockedLevel &&
                Number.isInteger(n) && n >= 6 && n <= 11) bestMoves[index] = n;
        }
    }
    const currentLevel = Math.min(current, unlockedLevel);
    const save: SaveData = {
        currentLevel, unlockedLevel, bestMoves,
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
    return save;
}

export class SaveManager {
    readonly data: SaveData;
    readonly migrated: boolean;
    private storage: StoragePort;

    constructor(storage: StoragePort) {
        this.storage = storage;
        const stored = this.read(KEY);
        const old = stored ? null : this.read(PREVIOUS) || this.read(LEGACY);
        this.migrated = !!old;
        this.data = decode(stored || old || {}, !!old);
        if (old) this.flush(); // Leave previous campaigns intact for rollback.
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

    commit(session: GameSession): void {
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
