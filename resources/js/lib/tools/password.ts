/** Password generation with the Web Crypto API. Nothing is stored or sent: the password exists only in the visitor's browser. */

export const CHARSETS = {
    lower: 'abcdefghijkmnopqrstuvwxyz',
    upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
    digits: '23456789',
    symbols: '!@#$%&*+-=?_.:;',
} as const;

/** Characters easily confused when read aloud or on paper (l/1/I, O/0) are left out of the sets above; these restore them. */
const AMBIGUOUS = { lower: 'l', upper: 'IO', digits: '01', symbols: '' } as const;

export type CharsetKey = keyof typeof CHARSETS;
export type PasswordOptions = { length: number; sets: CharsetKey[]; avoidAmbiguous: boolean };

/** Fills an array with random 32-bit integers; injected in tests. */
export type RandomSource = (buffer: Uint32Array) => Uint32Array;

export const cryptoRandom: RandomSource = buffer => {
    if (typeof globalThis.crypto?.getRandomValues !== 'function') throw new Error('Este navegador não oferece um gerador aleatório seguro.');
    return globalThis.crypto.getRandomValues(buffer);
};

/** Uniform integer in [0, max) by rejection sampling: no modulo bias. */
export function randomIndex(max: number, random: RandomSource): number {
    const limit = Math.floor(0x1_0000_0000 / max) * max;
    const buffer = new Uint32Array(1);
    for (;;) {
        const value = random(buffer)[0];
        if (value < limit) return value % max;
    }
}

export function alphabet(sets: CharsetKey[], avoidAmbiguous: boolean): Record<CharsetKey, string> {
    return Object.fromEntries(sets.map(key => [key, avoidAmbiguous ? CHARSETS[key] : CHARSETS[key] + AMBIGUOUS[key]])) as Record<CharsetKey, string>;
}

/** Guarantees one character of each chosen set, then shuffles (Fisher–Yates) so their position is not predictable. */
export function generatePassword(options: PasswordOptions, random: RandomSource = cryptoRandom): string {
    const sets = [...new Set(options.sets)];
    if (sets.length === 0) throw new Error('Escolha ao menos um tipo de caractere.');
    if (!Number.isInteger(options.length) || options.length < 8 || options.length > 128) throw new Error('O tamanho precisa ficar entre 8 e 128 caracteres.');
    if (options.length < sets.length) throw new Error('O tamanho é menor que o número de tipos escolhidos.');
    const groups = alphabet(sets, options.avoidAmbiguous);
    const all = sets.map(key => groups[key]).join('');
    const chars = sets.map(key => groups[key][randomIndex(groups[key].length, random)]);
    while (chars.length < options.length) chars.push(all[randomIndex(all.length, random)]);
    for (let i = chars.length - 1; i > 0; i -= 1) {
        const j = randomIndex(i + 1, random);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

/** Entropy of a random password: length × log2(alphabet size). */
export function passwordEntropy(options: PasswordOptions): number {
    const groups = alphabet([...new Set(options.sets)], options.avoidAmbiguous);
    const size = Object.values(groups).join('').length;
    return size > 0 ? options.length * Math.log2(size) : 0;
}

export function strengthLabel(bits: number): string {
    if (bits < 50) return 'Fraca';
    if (bits < 70) return 'Razoável';
    if (bits < 100) return 'Forte';
    return 'Muito forte';
}
