/*
 * Choices of the person about the card tables, kept in this browser: sounds, silent mode and tips. Sounds
 * start off. Works during SSR and with storage blocked: then it lasts only while the page is open.
 */
export const PREFS_KEY = 'desgarrados:mesa:v1';

export type TablePrefs = {
    sound: boolean;
    /** From 0 to 1. */
    volume: number;
    /** No sounds and no phrases of the opponent, whatever the other choices say. */
    silent: boolean;
    tips: boolean;
};
export const DEFAULT_PREFS: TablePrefs = { sound: false, volume: 0.6, silent: false, tips: true };

/** Anything unreadable or out of range falls back to its default, one by one. */
export function parsePrefs(text: string | null): TablePrefs {
    let raw: unknown;
    try { raw = JSON.parse(text ?? 'null'); } catch { return DEFAULT_PREFS; }
    if (typeof raw !== 'object' || raw === null) return DEFAULT_PREFS;
    const { sound, volume, silent, tips } = raw as Record<string, unknown>;
    const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
    return {
        sound: flag(sound, DEFAULT_PREFS.sound), silent: flag(silent, DEFAULT_PREFS.silent), tips: flag(tips, DEFAULT_PREFS.tips),
        volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULT_PREFS.volume,
    };
}

/** Volume to play at: zero when the sounds are off. */
export const audibleVolume = (prefs: TablePrefs) => (prefs.sound && !prefs.silent ? prefs.volume : 0);

const listeners = new Set<() => void>();
let current: TablePrefs | null = null;

export function getPrefs(): TablePrefs {
    if (current) return current;
    let text: string | null = null;
    try { text = window.localStorage.getItem(PREFS_KEY); } catch { /* blocked */ }
    current = parsePrefs(text);
    return current;
}

export function setPrefs(change: Partial<TablePrefs>): void {
    current = { ...getPrefs(), ...change };
    try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(current)); } catch { /* blocked */ }
    for (const listener of listeners) listener();
}

export function watchPrefs(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}
