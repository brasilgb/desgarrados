/* Signature of the requests between this service and Laravel. Mirrors app/Support/Games/InternalSignature.php. */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const TIMESTAMP_HEADER = 'x-games-timestamp';
export const SIGNATURE_HEADER = 'x-games-signature';
const WINDOW_SECONDS = 60;

export const sign = (secret: string, timestamp: string, method: string, path: string, body: string): string =>
    createHmac('sha256', secret).update([timestamp, method.toUpperCase(), path, body].join('\n')).digest('hex');

export function isSigned(secret: string, headers: Record<string, string | string[] | undefined>, method: string, path: string, body: string, now = Date.now()): boolean {
    const timestamp = headers[TIMESTAMP_HEADER];
    const signature = headers[SIGNATURE_HEADER];
    if (typeof timestamp !== 'string' || typeof signature !== 'string' || !/^\d{1,12}$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
    if (Math.abs(now / 1000 - Number(timestamp)) > WINDOW_SECONDS) return false;
    return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(secret, timestamp, method, path, body), 'hex'));
}

/** The key of the player in a pass of the hall, or null if it is false or old. Mirrors LobbyPass.php. */
export function readPass(secret: string, pass: string, now = Date.now()): string | null {
    const [key, expires, signature] = pass.split('.');
    if (!/^[0-9a-f]{64}$/.test(signature ?? '') || Number(expires) * 1000 < now) return null;
    const expected = createHmac('sha256', secret).update(`lobby-pass\n${key}.${expires}`).digest();
    return timingSafeEqual(expected, Buffer.from(signature, 'hex')) ? key : null;
}
