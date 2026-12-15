/* Runtime check of everything a browser sends. Unknown types and extra fields are refused. */
import { z } from 'zod';
import { EXPRESSIONS, type ClientMessage, type ExpressionId } from '../../../packages/games-core/transports/protocol.ts';

const key = z.string().regex(/^[A-Za-z0-9_-]{40,80}$/);
const matchId = z.uuid();

const schema = z.union([
    z.strictObject({ type: z.literal('auth'), version: z.int(), ticket: key }),
    z.strictObject({ type: z.literal('auth'), version: z.int(), resume: key }),
    z.strictObject({ type: z.literal('lobby'), version: z.int(), pass: z.string().regex(/^[0-9a-f]{32}\.\d{1,12}\.[0-9a-f]{64}$/).nullable() }),
    z.strictObject({ type: z.literal('ready'), ready: z.boolean() }),
    z.strictObject({
        type: z.literal('action'), matchId, actionId: z.string().regex(/^[0-9a-f]{32}$/), expectedSeq: z.int().min(0),
        // The game module checks the content; here only that it is a small flat object.
        action: z.record(z.string().max(20), z.union([z.string().max(40), z.number(), z.boolean()])),
    }),
    z.strictObject({ type: z.literal('forfeit'), matchId }),
    z.strictObject({ type: z.literal('rematch'), matchId }),
    z.strictObject({ type: z.literal('expression'), id: z.enum(Object.keys(EXPRESSIONS) as [ExpressionId, ...ExpressionId[]]) }),
    z.strictObject({ type: z.literal('resync') }),
]);

export function parseClientMessage(text: string): ClientMessage | null {
    let value: unknown;
    try { value = JSON.parse(text); } catch { return null; }
    const result = schema.safeParse(value);
    return result.success ? result.data : null;
}
