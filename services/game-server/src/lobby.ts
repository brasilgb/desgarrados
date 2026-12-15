/*
 * The hall: who is there and the public tables. Laravel owns the tables and says when they change; this
 * service knows who is really connected. Everything that happens within a second becomes one question to
 * Laravel and one message, the same for everybody, so many visitors cost no more questions than one.
 */
import { CLOSE, type LobbySnapshot, type LobbyTable } from '../../../packages/games-core/transports/protocol.ts';
import type { Hub } from './hub.ts';
import { errorName, type Log } from './log.ts';
import type { Listing, Portal } from './portal.ts';
import type { Connection } from './room.ts';
import type { Store } from './store.ts';

export type LobbyTimes = {
    /** A host who is away for this long loses the table. */
    reconnectMs: number;
    readyMs: number;
    /** Shortest time between two messages. */
    gapMs?: number;
    tickMs?: number;
};

const PRESENCE_EVERY_MS = 15_000;
const PRESENCE_TTL_MS = 45_000;
/** In case a notice was lost. */
const LISTING_EVERY_MS = 30_000;
/** A host who reloads the page does not make the table blink. */
const BLINK_MS = 10_000;
/** Waiting tables sent to the pages; the quick entry sees them all. */
const SHOWN = 60;

type Waiting = {
    /** The host was here at least once since this service knows the table. */
    arrived: boolean;
    awaySince: number;
    visitor: string | null;
    readyBy: number;
    /** Already asked Laravel to clear it. */
    clearing: boolean;
};

export class Lobby {
    private readonly hub: Hub;
    private readonly portal: Portal;
    private readonly store: Store;
    private readonly log: Log;
    private readonly times: Required<LobbyTimes>;
    private readonly connections = new Map<Connection, string | null>();
    private readonly waiting = new Map<string, Waiting>();
    private listing: Listing | null = null;
    private listedAt = 0;
    private outdated = true;
    /** The last question to Laravel had no answer. A change that arrives meanwhile is not a failure. */
    private failed = false;
    private here = new Set<string>();
    private players = 0;
    private presentAt = 0;
    private snapshot: LobbySnapshot | null = null;
    private sent = '';
    private timer: NodeJS.Timeout | null = null;
    private job: NodeJS.Timeout | null = null;
    private running = false;
    private again = false;
    private lastRun = 0;

    constructor(options: { hub: Hub; portal: Portal; store: Store; log: Log; times: LobbyTimes }) {
        this.hub = options.hub;
        this.portal = options.portal;
        this.store = options.store;
        this.log = options.log;
        this.times = { gapMs: 1000, tickMs: 5000, ...options.times };
        this.hub.onChange = tables => this.changed(tables);
    }

    get viewers(): number { return this.connections.size; }

    start() {
        this.job = setInterval(() => this.tick(), this.times.tickMs);
        this.changed(true);
    }

    async stop() {
        if (this.job) clearInterval(this.job);
        if (this.timer) clearTimeout(this.timer);
        this.job = this.timer = null;
        await this.store.presence([], [...this.here], Date.now(), PRESENCE_TTL_MS);
        for (const connection of this.connections.keys()) connection.close(CLOSE.unavailable);
    }

    /** A page opened the hall. `player` is the key of an account, or null for someone who only looks. */
    enter(connection: Connection, player: string | null) {
        this.connections.set(connection, player);
        if (this.snapshot) connection.send({ type: 'lobby', now: Date.now(), ...this.snapshot });
        this.changed(false);
    }

    leave(connection: Connection) {
        if (this.connections.delete(connection)) this.changed(false);
    }

    /** Accounts with the hall open, whatever the number of tabs. */
    people(): string[] { return [...this.connections.values()].filter(player => player !== null); }

    /** Tables where someone can sit right now, the oldest first. */
    openTables(): string[] {
        return this.shown(Date.now()).filter(table => table.status === 'waiting').map(table => table.room);
    }

    changed(tables: boolean) {
        if (tables) this.outdated = true;
        if (!this.job) return;
        if (this.running) { this.again = true; return; }
        this.timer ??= setTimeout(() => { this.timer = null; void this.run(); }, Math.max(0, this.lastRun + this.times.gapMs - Date.now()));
    }

    private tick() {
        const now = Date.now();
        this.watch(now);
        void this.clear(now);
        if (now - this.listedAt > LISTING_EVERY_MS) this.outdated = true;
        this.changed(false);
    }

    private async run() {
        this.running = true;
        this.again = false;
        this.lastRun = Date.now();
        try {
            if (this.outdated && this.hub.portalOk) {
                // Before asking: a change that arrives meanwhile asks again.
                this.outdated = false;
                try {
                    this.listing = await this.portal.lobby();
                    this.listedAt = Date.now();
                    this.failed = false;
                } catch (error) {
                    this.outdated = this.failed = true;
                    this.log('warn', 'lobby_failed', { error: errorName(error) });
                }
            }
            await this.count();
            this.watch(Date.now());
            this.publish();
        } finally {
            this.running = false;
            if (this.again) this.changed(false);
        }
    }

    private async count() {
        const now = Date.now();
        const here = new Set([...this.people(), ...this.hub.people(true)]);
        const gone = [...this.here].filter(player => !here.has(player));
        const arrived = [...here].some(player => !this.here.has(player));
        if (gone.length === 0 && !arrived && now - this.presentAt < PRESENCE_EVERY_MS) return;
        this.here = here;
        this.presentAt = now;
        this.players = await this.store.presence([...here], gone, now, PRESENCE_TTL_MS) ?? here.size;
    }

    private publish() {
        if (!this.listing) return;
        const { open, playing } = this.listing;
        this.snapshot = { open, stale: !this.hub.portalOk || this.failed, players: this.players, playing, tables: open ? this.shown(Date.now()) : [] };
        const body = JSON.stringify(this.snapshot);
        if (body === this.sent) return;
        this.sent = body;
        const message = { type: 'lobby' as const, now: Date.now(), ...this.snapshot };
        for (const connection of this.connections.keys()) connection.send(message);
    }

    private shown(now: number): LobbyTable[] {
        const tables: LobbyTable[] = [];
        let waiting = 0;
        for (const { visitor, ...table } of this.listing?.tables ?? []) {
            if (table.status !== 'waiting') { tables.push(table as LobbyTable); continue; }
            const state = this.waiting.get(table.room);
            if (!state?.arrived || (state.awaySince > 0 && now - state.awaySince > BLINK_MS) || (waiting += 1) > SHOWN) continue;
            tables.push({ ...table, status: visitor === null ? 'waiting' : 'starting' });
        }
        return tables;
    }

    /* ---------- Tables that wait for nobody ---------- */

    /** Follows who is at each waiting table. */
    private watch(now: number) {
        const tables = this.listing?.tables.filter(table => table.status === 'waiting') ?? [];
        const ids = new Set(tables.map(table => table.room));
        for (const id of this.waiting.keys()) if (!ids.has(id)) this.waiting.delete(id);
        for (const { room: id, visitor } of tables) {
            const room = this.hub.peek(id);
            const host = room?.present.some(({ seat }) => seat === 0) === true;
            let state = this.waiting.get(id);
            if (!state) this.waiting.set(id, state = { arrived: false, awaySince: now, visitor: null, readyBy: 0, clearing: false });
            if (host) Object.assign(state, { arrived: true, awaySince: 0 });
            else if (state.awaySince === 0) state.awaySince = now;
            if (state.visitor !== visitor) Object.assign(state, { visitor, readyBy: visitor === null ? 0 : now + this.times.readyMs, clearing: false });
            room?.waitReady(visitor === null ? null : state.readyBy);
        }
    }

    /** Ends the tables whose host left and frees the seats of who does not get ready. */
    private async clear(now: number) {
        if (!this.hub.portalOk) {
            // Nobody loses a place because of a failure of the service: the times start again.
            for (const state of this.waiting.values()) {
                if (state.awaySince > 0) state.awaySince = now;
                if (state.visitor !== null) state.readyBy = now + this.times.readyMs;
            }
            return;
        }
        for (const [id, state] of this.waiting) {
            if (state.clearing) continue;
            const present = this.hub.peek(id)?.present ?? [];
            const ready = (seat: number) => present.some(item => item.seat === seat && item.ready);
            const hostLeft = state.awaySince > 0 && now - state.awaySince >= this.times.reconnectMs;
            const late = state.visitor !== null && now >= state.readyBy && !(ready(0) && ready(1));
            if (!hostLeft && !late) continue;
            // The one who kept the other waiting is who leaves. A visitor who never came is not the host's fault.
            const visitorLeft = !hostLeft && (ready(0) || !present.some(item => item.seat === 1));
            state.clearing = true;
            try {
                await this.portal.abandoned(id, visitorLeft ? state.visitor : null);
                this.log('info', visitorLeft ? 'seat_freed' : 'table_abandoned', { room: id });
            } catch (error) {
                state.clearing = false;
                this.log('warn', 'lobby_clear_failed', { room: id, error: errorName(error) });
            }
            this.changed(true);
        }
    }
}
