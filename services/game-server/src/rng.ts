/*
 * The generator of the tables with the ChaCha20 of OpenSSL instead of the one written in games-core. Both
 * give the same numbers (tests/rng.test.ts), so a match can be replayed with either.
 */
import { createCipheriv } from 'node:crypto';
import { isSeed, rngFromBlocks, type RngFactory } from '../../../packages/games-core/core/secure-random.ts';

const ZEROS = Buffer.alloc(64);

export const opensslRng: RngFactory = (seed, stream) => {
    if (!isSeed(seed)) throw new Error('Semente inválida.');
    // OpenSSL takes the 32-bit counter followed by the 96-bit nonce; the cipher advances the counter itself.
    const iv = Buffer.alloc(16);
    iv.writeUInt32LE(stream, 4);
    const cipher = createCipheriv('chacha20', Buffer.from(seed, 'hex'), iv);
    return rngFromBlocks(() => {
        const bytes = cipher.update(ZEROS);
        return Uint32Array.from({ length: 16 }, (_, i) => bytes.readUInt32LE(i * 4));
    });
};
