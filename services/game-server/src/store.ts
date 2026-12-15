/*
 * Redis: everything temporary. Who runs each room, who is in the hall, the sessions that let a browser come back, and the
 * clocks, so a restart does not give time away. Nothing here is needed to rebuild a match, so losing it
 * never loses an action; every operation answers with a neutral value when Redis is away.
 */
import { createHash, randomBytes } from 'node:crypto';
import { createClient } from 'redis';
import { errorName, type Log } from './log.ts';

/** `player` is who the session belongs to: a seat that was freed may have someone else. */
export type Session = { room: string; seat: number; player: string };
export type SavedClock = { match: string; seq: number; deadline: number | null; returnBy: (number | null)[] };

export interface Store {
    readonly ok: boolean;
    /** 'mine' also when Redis is away: the database still refuses two servers writing the same match. */
    claim(room: string): Promise<'mine' | 'other'>;
    release(room: string): Promise<void>;
    openSession(session: Session): Promise<string | null>;
    /** Single use: a session that is taken stops existing. */
    takeSession(key: string): Promise<Session | null>;
    saveClock(room: string, clock: SavedClock | null): Promise<void>;
    loadClock(room: string): Promise<SavedClock | null>;
    markAlive(now: number): Promise<void>;
    lastAlive(): Promise<number | null>;
    /**
     * Says who is in the hall and who left, and answers how many are there in all; null when Redis is away.
     * Whoever is not repeated within `ttl` stops counting by itself, even if this service dies.
     */
    presence(here: string[], gone: string[], now: number, ttl: number): Promise<number | null>;
}

const PREFIX = 'desgarrados:games:';
const OWNER_TTL_MS = 15_000;
const SESSION_TTL_S = 6 * 3600;
const CLOCK_TTL_S = 24 * 3600;
/** Takes a free room or renews one that is already ours, in one step. */
const CLAIM = `local owner = redis.call('GET', KEYS[1])
if owner and owner ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
return 1`;
const RELEASE = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end
return 0`;

const sessionKey = (key: string) => `${PREFIX}session:${createHash('sha256').update(key).digest('hex')}`;

export class RedisStore implements Store {
    private readonly client;
    private readonly instance: string;
    private readonly log: Log;

    constructor(url: string, instance: string, log: Log) {
        this.instance = instance;
        this.log = log;
        this.client = createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 2000, reconnectStrategy: retries => Math.min(100 * 2 ** retries, 2000) } });
        let failing = false;
        this.client.on('error', error => { if (!failing) this.log('warn', 'redis_down', { error: errorName(error) }); failing = true; });
        this.client.on('ready', () => { failing = false; this.log('info', 'redis_ready'); });
    }

    get ok(): boolean { return this.client.isReady; }

    /** Does not wait for Redis: the service starts without it and uses it when it arrives. */
    connect(): void { void this.client.connect().catch(() => undefined); }

    close(): void { this.client.destroy(); }

    async claim(room: string) {
        return await this.attempt(() => this.client.eval(CLAIM, { keys: [`${PREFIX}owner:${room}`], arguments: [this.instance, String(OWNER_TTL_MS)] }), 1) === 0 ? 'other' as const : 'mine' as const;
    }

    async release(room: string) {
        await this.attempt(() => this.client.eval(RELEASE, { keys: [`${PREFIX}owner:${room}`], arguments: [this.instance] }), null);
    }

    async openSession(session: Session) {
        const key = randomBytes(32).toString('base64url');
        return await this.attempt(() => this.client.set(sessionKey(key), JSON.stringify(session), { EX: SESSION_TTL_S }), null) === 'OK' ? key : null;
    }

    async takeSession(key: string) {
        const value = await this.attempt(() => this.client.getDel(sessionKey(key)), null);
        return typeof value === 'string' ? JSON.parse(value) as Session : null;
    }

    async saveClock(room: string, clock: SavedClock | null) {
        const key = `${PREFIX}clock:${room}`;
        await this.attempt(async () => { await (clock ? this.client.set(key, JSON.stringify(clock), { EX: CLOCK_TTL_S }) : this.client.del(key)); }, undefined);
    }

    async loadClock(room: string) {
        const value = await this.attempt(() => this.client.get(`${PREFIX}clock:${room}`), null);
        return typeof value === 'string' ? JSON.parse(value) as SavedClock : null;
    }

    async markAlive(now: number) { await this.attempt(() => this.client.set(`${PREFIX}alive`, String(now), { EX: CLOCK_TTL_S }), null); }

    async lastAlive() {
        const value = await this.attempt(() => this.client.get(`${PREFIX}alive`), null);
        return typeof value === 'string' ? Number(value) : null;
    }

    async presence(here: string[], gone: string[], now: number, ttl: number) {
        const key = `${PREFIX}lobby`;
        return this.attempt(async () => {
            const steps = this.client.multi().zRemRangeByScore(key, '-inf', now);
            if (gone.length > 0) steps.zRem(key, gone);
            if (here.length > 0) steps.zAdd(key, here.map(value => ({ value, score: now + ttl }))).pExpire(key, ttl);
            return Number((await steps.zCard(key).exec()).at(-1));
        }, null);
    }

    private async attempt<T, F>(task: () => Promise<T>, fallback: F): Promise<T | F> {
        if (!this.client.isReady) return fallback;
        try { return await task(); } catch { return fallback; }
    }
}
