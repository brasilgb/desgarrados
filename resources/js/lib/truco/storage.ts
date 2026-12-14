/*
 * Local persistence of the Truco page: preferences, the match in progress and per-level statistics.
 * Versioned; anything unreadable, tampered with or from another version is discarded for safe
 * defaults. Works during SSR and with storage blocked (private mode, quotas): it simply keeps nothing.
 */
import { DECK, isCardId } from './cards.ts';
import { actingSeat, legalActions } from './engine.ts';
import type { CardId, Difficulty, TrucoState } from './types.ts';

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
const isSeat = (value: unknown) => value === 0 || value === 1;
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1_000_000;
const isCardList = (value: unknown, max: number): value is CardId[] => Array.isArray(value) && value.length <= max && value.every(isCardId);

/** Structural and logical check of a stored match: cards are real and unique, the phase has someone to act. */
export function isValidState(value: unknown): value is TrucoState {
    try {
        if (!isObject(value) || value.version !== 1 || !isObject(value.config) || !isObject(value.hand)) return false;
        const { config, hand } = value;
        if ((config.target !== 12 && config.target !== 24) || typeof config.flor !== 'boolean') return false;
        if (!Array.isArray(value.score) || value.score.length !== 2 || !value.score.every(isCount)) return false;
        if (!['playing', 'responding', 'handOver', 'matchOver'].includes(value.phase as string) || !isSeat(value.turn)) return false;
        if (!Array.isArray(hand.dealt) || hand.dealt.length !== 2 || !hand.dealt.every(cards => isCardList(cards, 3) && cards.length === 3)) return false;
        if (!Array.isArray(hand.hands) || hand.hands.length !== 2 || !hand.hands.every(cards => isCardList(cards, 3))) return false;
        if (!Array.isArray(hand.tricks) || hand.tricks.length < 1 || hand.tricks.length > 3) return false;
        if (!hand.tricks.every(trick => Array.isArray(trick) && trick.length === 2 && trick.every(card => card === null || isCardId(card)))) return false;
        if (!Array.isArray(hand.results) || !Array.isArray(value.log) || !isSeat(hand.mao) || !isSeat(hand.leader)) return false;
        if (![0, 1, 2, 3].includes(hand.trucoLevel as number)) return false;
        // Saves made before the canto round (DESG-07.1) have no `canto`: the round is considered over.
        if (hand.canto === undefined) hand.canto = null;
        if (hand.canto !== null && (!isSeat(hand.canto) || value.phase === 'handOver' || value.phase === 'matchOver')) return false;
        const dealt = (hand.dealt as CardId[][]).flat();
        if (new Set(dealt).size !== 6 || !dealt.every(card => DECK.includes(card))) return false;
        // Every held or played card must come from the seat's own deal, and nothing can be both.
        for (const seat of [0, 1] as const) {
            const own = (hand.dealt as CardId[][])[seat];
            const played = (hand.tricks as (CardId | null)[][]).map(trick => trick[seat]).filter((card): card is CardId => card !== null);
            const held = (hand.hands as CardId[][])[seat];
            if (![...played, ...held].every(card => own.includes(card)) || played.length + held.length !== 3 || played.some(card => held.includes(card))) return false;
        }
        const state = value as unknown as TrucoState;
        if (state.phase === 'matchOver') return isSeat(state.matchWinner);
        if (state.phase === 'responding' && !isObject(state.pending)) return false;
        const seat = actingSeat(state) ?? 0;
        return legalActions(state, seat).length > 0;
    } catch {
        return false;
    }
}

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
