/*
 * Local persistence of the Truco page: preferences, the match in progress and per-level statistics.
 * Versioned; anything unreadable, tampered with or from another version is discarded for safe
 * defaults. Works during SSR and with storage blocked (private mode, quotas): it simply keeps nothing.
 */
import { isValidState } from '#games-core/games/truco-gaucho/state.ts';
import type { Difficulty, TrucoState } from '#games-core/games/truco-gaucho/types.ts';

export const STORAGE_KEY = 'desgarrados:truco:v1';
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export type TrucoPrefs = { difficulty: Difficulty; target: 12 | 24; flor: boolean };
export type LevelStats = { wins: number; losses: number; handsWon: number; handsLost: number };
export type TrucoStats = Record<Difficulty, LevelStats>;
export type TrucoSave = { version: 1; prefs: TrucoPrefs; stats: TrucoStats; match: { state: TrucoState; difficulty: Difficulty } | null };

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const emptyStats = (): TrucoStats => ({
    easy: { wins: 0, losses: 0, handsWon: 0, handsLost: 0 },
    medium: { wins: 0, losses: 0, handsWon: 0, handsLost: 0 },
    hard: { wins: 0, losses: 0, handsWon: 0, handsLost: 0 },
});

export const defaultSave = (): TrucoSave => ({ version: 1, prefs: { difficulty: 'medium', target: 12, flor: true }, stats: emptyStats(), match: null });

function browserStorage(): StorageLike | null {
    if (typeof window === 'undefined') return null;
    try { return window.localStorage; } catch { return null; }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1_000_000;

function readStats(value: unknown): TrucoStats {
    const stats = emptyStats();
    if (!isObject(value)) return stats;
    for (const level of DIFFICULTIES) {
        const item = value[level];
        if (!isObject(item)) continue;
        for (const key of ['wins', 'losses', 'handsWon', 'handsLost'] as const) if (isCount(item[key])) stats[level][key] = item[key] as number;
    }
    return stats;
}

/** Reads the saved data, falling back to defaults piece by piece (bad stats never cost the preferences). */
export function loadTruco(storage: StorageLike | null = browserStorage()): TrucoSave {
    const save = defaultSave();
    if (!storage) return save;
    let raw: unknown;
    try { raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null'); } catch { return save; }
    if (!isObject(raw) || raw.version !== 1) return save;
    if (isObject(raw.prefs)) {
        const { difficulty, target, flor } = raw.prefs;
        if (DIFFICULTIES.includes(difficulty as Difficulty)) save.prefs.difficulty = difficulty as Difficulty;
        if (target === 12 || target === 24) save.prefs.target = target;
        if (typeof flor === 'boolean') save.prefs.flor = flor;
    }
    save.stats = readStats(raw.stats);
    if (isObject(raw.match) && DIFFICULTIES.includes(raw.match.difficulty as Difficulty) && isValidState(raw.match.state)) {
        save.match = { state: raw.match.state, difficulty: raw.match.difficulty as Difficulty };
    }
    return save;
}

export function saveTruco(save: TrucoSave, storage: StorageLike | null = browserStorage()): boolean {
    if (!storage) return false;
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(save));
        return true;
    } catch {
        return false;
    }
}
