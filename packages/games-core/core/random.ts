/** Random helpers for the games. Game rules receive a `Rng` so tests can use a fixed seed. */
export type Rng = () => number;

/** Small seeded generator (mulberry32): reproducible boards in tests; not for security. */
export function seededRng(seed: number): Rng {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const defaultRng: Rng = Math.random;

export function shuffle<T>(items: readonly T[], rng: Rng = defaultRng): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

export const pick = <T>(items: readonly T[], rng: Rng = defaultRng): T => items[Math.floor(rng() * items.length)];

export const randomInt = (min: number, max: number, rng: Rng = defaultRng) => min + Math.floor(rng() * (max - min + 1));
