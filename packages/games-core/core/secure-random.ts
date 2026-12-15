/*
 * Generator of the authoritative tables: ChaCha20 (RFC 8439) keyed by a 256-bit seed. A player sees part of
 * every deal, so a small seed (or a generator like mulberry32) could be searched until it matches those cards,
 * which would reveal the rest. Each action gets its own stream, so there is no generator position to store.
 */
import type { Rng } from './random.ts';
import { randomBytes } from './runtime.ts';

const SEED = /^[0-9a-f]{64}$/;

export const isSeed = (value: unknown): value is string => typeof value === 'string' && SEED.test(value);

export const newSeed = (): string => Array.from(randomBytes(32), byte => byte.toString(16).padStart(2, '0')).join('');

const rotate = (value: number, bits: number) => (value << bits) | (value >>> (32 - bits));

function quarterRound(x: Uint32Array, a: number, b: number, c: number, d: number) {
    x[a] += x[b]; x[d] = rotate(x[d] ^ x[a], 16);
    x[c] += x[d]; x[b] = rotate(x[b] ^ x[c], 12);
    x[a] += x[b]; x[d] = rotate(x[d] ^ x[a], 8);
    x[c] += x[d]; x[b] = rotate(x[b] ^ x[c], 7);
}

/** One 64-byte block as 16 little-endian words. */
export function chacha20Block(key: Uint32Array, counter: number, nonce: readonly [number, number, number]): Uint32Array {
    const input = new Uint32Array([0x61707865, 0x3320646e, 0x79622d32, 0x6b206574, ...key, counter, ...nonce]);
    const x = input.slice();
    for (let round = 0; round < 10; round += 1) {
        for (let i = 0; i < 4; i += 1) quarterRound(x, i, 4 + i, 8 + i, 12 + i);
        for (let i = 0; i < 4; i += 1) quarterRound(x, i, 4 + ((i + 1) % 4), 8 + ((i + 2) % 4), 12 + ((i + 3) % 4));
    }
    return x.map((word, i) => word + input[i]);
}

/** Where the numbers of one stream of a seed come from. Every implementation must give the same ones. */
export type RngFactory = (seed: string, stream: number) => Rng;

/** Reproducible numbers in [0, 1) for one stream of the seed. */
export const secureRng: RngFactory = (seed, stream) => {
    if (!isSeed(seed)) throw new Error('Semente inválida.');
    const key = new Uint32Array(8).map((_, i) => {
        const bytes = seed.slice(i * 8, i * 8 + 8).match(/../g)!;
        return parseInt(bytes.reverse().join(''), 16);
    });
    return rngFromBlocks(counter => chacha20Block(key, counter, [stream, 0, 0]));
};

/** Turns blocks of 16 random words into numbers. The game server feeds it with the ChaCha20 of OpenSSL. */
export function rngFromBlocks(blockAt: (counter: number) => Uint32Array): Rng {
    let counter = 0;
    let block = new Uint32Array(0);
    let next = 0;
    return () => {
        if (next >= block.length) {
            block = new Uint32Array(blockAt(counter));
            counter += 1;
            next = 0;
        }
        // 53 random bits, the precision of a double.
        const value = ((block[next] >>> 5) * 2 ** 26 + (block[next + 1] >>> 6)) / 2 ** 53;
        next += 2;
        return value;
    };
}
