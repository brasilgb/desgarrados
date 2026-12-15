/*
 * Laravel, which owns the durable data. `commit` is the heart of the consistency: it resolves only when the
 * database has the action, and keeps trying while the portal is away. Repeating is safe, because each
 * position of a match accepts a single action.
 */
import { z } from 'zod';
import { errorName, type Log } from './log.ts';
import { SIGNATURE_HEADER, sign, TIMESTAMP_HEADER } from './signature.ts';

const seat = z.int().min(0).max(5);
const status = z.enum(['waiting', 'playing', 'finished', 'abandoned', 'cancelled']);
const reason = z.enum(['completed', 'forfeit', 'inactivity', 'disconnected', 'both_absent', 'cancelled', 'expired', 'admin', 'account_removed', 'infrastructure']);

const roomSchema = z.object({
    room: z.uuid(), game: z.string(), format: z.enum(['individual', 'duplas', 'trios']), rules: z.object({ id: z.string(), version: z.string() }), config: z.unknown(),
    visibility: z.enum(['private', 'public', 'tournament']),
    /** Only at tables of a championship: the score by team, and until when everybody must be ready. */
    series: z.object({ title: z.string(), best_of: z.int(), wins: z.array(z.int()), over: z.boolean(), suspended: z.boolean(), deadline: z.number().nullable() }).nullish(),
    kept: seat.nullable(), closed: z.boolean(),
    match: z.object({
        id: z.uuid(), number: z.int(), status, end_reason: reason.nullable(), winner: z.int().min(0).max(1).nullable(), left: seat.nullable(), score: z.array(z.int()).nullable(),
        module_version: z.string().nullable(), first_seat: seat.nullable(), seed: z.string().nullable(),
        entries: z.array(z.object({ seq: z.int(), seat, action_id: z.string(), automatic: z.boolean(), action: z.looseObject({ type: z.string() }), events: z.array(z.looseObject({ type: z.string() })) })),
    }),
    /** `key`: the same person has the same one in every match. */
    players: z.array(z.object({ seat, key: z.string(), nickname: z.string(), kind: z.enum(['player', 'guest']) })),
});
export type RoomData = z.infer<typeof roomSchema>;

const listingSchema = z.object({
    open: z.boolean(), playing: z.int(),
    tables: z.array(z.object({
        room: z.uuid(), game: z.string(), format: z.enum(['individual', 'duplas', 'trios']), host: z.string(), config: z.unknown(), status: z.enum(['waiting', 'playing', 'ended']), since: z.number(),
        seats: z.int(), taken: z.int(), open: z.int(), visitors: z.array(z.string()),
    })),
});
/** The public tables in the database. `open`: seats anyone may take, without the ones kept for an invited partner. `visitors` is for this service only. */
export type Listing = z.infer<typeof listingSchema>;
export type EndReason = z.infer<typeof reason>;

export type CommitItem = {
    match: string;
    entry?: { seq: number; seat: number; action_id: string; automatic: boolean; action: unknown; events: unknown[] };
    /** `winner` is a team; `left` is the seat whose absence ended the match. */
    finish?: { reason: EndReason; winner: number | null; score: readonly number[] | null; left?: number | null; /** By seat: actions refused that no page of the portal sends. */ refused?: number[] };
};
export type CommitResult = 'ok' | 'closed' | 'conflict';
export type StartRequest = { room: string; match: string; rematch: boolean; seed: string; first_seat: number; module_version: string; /** Keys of who agreed, by seat: nobody starts with people or partners that changed meanwhile. */ players: string[] };
export type StartProblem = 'disabled' | 'expired' | 'closed' | 'player_removed' | 'suspended' | 'changed';

/** What the rooms need from Laravel; tests use a version in memory. */
export interface Portal {
    redeem(ticket: string): Promise<{ seat: number; room: RoomData } | null>;
    room(id: string): Promise<RoomData | null>;
    activeRooms(): Promise<string[]>;
    states(rooms: string[]): Promise<{ room: string; match: string; status: string }[]>;
    start(request: StartRequest): Promise<RoomData | StartProblem>;
    commit(item: CommitItem): Promise<CommitResult>;
    ping(): Promise<boolean>;
    lobby(): Promise<Listing>;
    /** Frees the seat of a visitor, or ends the table when it is null. Never touches a match that started. */
    abandoned(room: string, visitor: string | null): Promise<void>;
}

/** Laravel answered, but not with success. */
class PortalRefusal extends Error {
    readonly status: number;
    readonly data: unknown;
    constructor(status: number, data: unknown) {
        super('refused');
        this.name = `PortalRefusal${status}`;
        this.status = status;
        this.data = data;
    }
}

const TIMEOUT_MS = 5000;
const MAX_BATCH = 100;
const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

export class HttpPortal implements Portal {
    private readonly url: string;
    private readonly secret: string;
    private readonly parallel: number;
    private readonly log: Log;
    /** Called after every request, with whether Laravel answered. */
    private readonly onHealth: (ok: boolean) => void;
    private readonly onCommit: (ms: number, size: number) => void;
    private queue: { item: CommitItem; resolve: (result: CommitResult) => void }[] = [];
    private sending = 0;

    constructor(options: { url: string; secret: string; parallel: number; log: Log; onHealth: (ok: boolean) => void; onCommit: (ms: number, size: number) => void }) {
        this.url = options.url;
        this.secret = options.secret;
        this.parallel = options.parallel;
        this.log = options.log;
        this.onHealth = options.onHealth;
        this.onCommit = options.onCommit;
    }

    async redeem(ticket: string) {
        try {
            return z.object({ seat, room: roomSchema }).parse(await this.request('POST', '/internal/jogos/tickets', { ticket }));
        } catch (error) {
            if (error instanceof PortalRefusal && (error.status === 403 || error.status === 422)) return null;
            throw error;
        }
    }

    async room(id: string) {
        try {
            return z.object({ room: roomSchema }).parse(await this.request('GET', `/internal/jogos/rooms/${id}`)).room;
        } catch (error) {
            if (error instanceof PortalRefusal && error.status === 404) return null;
            throw error;
        }
    }

    async activeRooms() {
        return z.object({ rooms: z.array(z.uuid()) }).parse(await this.request('GET', '/internal/jogos/rooms')).rooms;
    }

    async states(rooms: string[]) {
        return z.object({ rooms: z.array(z.object({ room: z.uuid(), match: z.uuid(), status: z.string() })) }).parse(await this.request('POST', '/internal/jogos/states', { rooms })).rooms;
    }

    /** Keeps trying while Laravel is away: a repeated start returns the match that already began. */
    async start(request: StartRequest) {
        return this.untilAnswered(async () => {
            try {
                return z.object({ room: roomSchema }).parse(await this.request('POST', '/internal/jogos/start', request)).room;
            } catch (error) {
                if (error instanceof PortalRefusal && error.status === 409) return z.object({ reason: z.enum(['disabled', 'expired', 'closed', 'player_removed', 'suspended', 'changed']) }).parse(error.data).reason;
                throw error;
            }
        });
    }

    async lobby() { return listingSchema.parse(await this.request('GET', '/internal/jogos/lobby')); }

    async abandoned(room: string, visitor: string | null) { await this.request('POST', '/internal/jogos/abandoned', { room, visitor }); }

    async ping() {
        try {
            await this.request('GET', '/internal/jogos/ping');
            return true;
        } catch {
            return false;
        }
    }

    /** Actions of different tables that arrive together share one request and one database transaction. */
    commit(item: CommitItem): Promise<CommitResult> {
        return new Promise(resolve => {
            this.queue.push({ item, resolve });
            this.pump();
        });
    }

    private pump() {
        while (this.sending < this.parallel && this.queue.length > 0) {
            const batch = this.queue.splice(0, MAX_BATCH);
            this.sending += 1;
            void this.send(batch).finally(() => { this.sending -= 1; this.pump(); });
        }
    }

    private async send(batch: typeof this.queue): Promise<void> {
        const began = performance.now();
        const results = await this.untilAnswered(async () => {
            try {
                return z.object({ results: z.array(z.enum(['ok', 'closed', 'conflict'])).length(batch.length) })
                    .parse(await this.request('POST', '/internal/jogos/commit', { items: batch.map(({ item }) => item) })).results;
            } catch (error) {
                if (error instanceof PortalRefusal && error.status === 422) return null;
                throw error;
            }
        });
        if (results) {
            this.onCommit(performance.now() - began, batch.length);
            batch.forEach(({ resolve }, i) => resolve(results[i]));
            return;
        }
        // Laravel found the batch malformed: a defect. Isolate it, so the other tables go on.
        if (batch.length > 1) {
            for (const item of batch) await this.send([item]);
            return;
        }
        this.log('error', 'commit_refused', { match: batch[0].item.match, seq: batch[0].item.entry?.seq });
        batch[0].resolve('conflict');
    }

    private async untilAnswered<T>(attempt: () => Promise<T>): Promise<T> {
        for (let wait = 200; ; wait = Math.min(wait * 2, 3000)) {
            try {
                return await attempt();
            } catch (error) {
                this.log('warn', 'portal_retry', { error: errorName(error), wait });
                await sleep(wait);
            }
        }
    }

    private async request(method: 'GET' | 'POST', path: string, data?: unknown): Promise<unknown> {
        const body = data === undefined ? '' : JSON.stringify(data);
        const timestamp = String(Math.floor(Date.now() / 1000));
        let response: Response;
        let text: string;
        try {
            response = await fetch(this.url + path, {
                method, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'error',
                headers: { accept: 'application/json', 'content-type': 'application/json', [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: sign(this.secret, timestamp, method, path, body) },
                ...(method === 'POST' ? { body } : {}),
            });
            text = await response.text();
        } catch (error) {
            this.onHealth(false);
            throw error;
        }
        // A 404 with no known room means that the signature was refused, which is as bad as being away.
        this.onHealth(response.status < 500);
        let parsed: unknown = null;
        try { parsed = JSON.parse(text); } catch { /* handled by the schemas */ }
        if (!response.ok) throw new PortalRefusal(response.status, parsed);
        return parsed;
    }
}
