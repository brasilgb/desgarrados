/** Local records (best scores) kept only in this browser. Safe during SSR and when storage is blocked. */
const PREFIX = 'desgarrados:jogos:';

export type RecordOrder = 'higher' | 'lower';

export function readRecord(key: string): number | null {
    if (typeof window === 'undefined') return null;
    try {
        const value = Number(window.localStorage.getItem(PREFIX + key));
        return Number.isFinite(value) && window.localStorage.getItem(PREFIX + key) !== null ? value : null;
    } catch { return null; }
}

export const isBetter = (value: number, previous: number | null, order: RecordOrder) =>
    previous === null || (order === 'higher' ? value > previous : value < previous);

/** Saves the score when it beats the stored one; returns true for a new record. */
export function saveRecord(key: string, value: number, order: RecordOrder = 'higher'): boolean {
    if (typeof window === 'undefined' || !isBetter(value, readRecord(key), order)) return false;
    try {
        window.localStorage.setItem(PREFIX + key, String(value));
        return true;
    } catch { return false; }
}
