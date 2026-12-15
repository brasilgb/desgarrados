/* Every open room, the health of Laravel and the jobs that run from time to time. */
import { CLOSE } from '../../../packages/games-core/transports/protocol.ts';
import { errorName, type Log } from './log.ts';
import type { Portal, RoomData } from './portal.ts';
import { Room, type RoomContext, type RoomTimes } from './room.ts';
import type { Store } from './store.ts';

const OWNERSHIP_EVERY_MS = 5000;
const PING_EVERY_MS = 5000;
const SYNC_EVERY_MS = 15_000;
const ALIVE_EVERY_MS = 2000;
/** A room with nobody and nothing being played leaves the memory after this. */
const IDLE_MS = 60_000;

export class RoomTaken extends Error {}

export class Hub {
    readonly counters = new Map<string, number>();
    /** Listened to by the hall. */
    onChange: (tables: boolean) => void = () => undefined;
    private readonly rooms = new Map<string, Room>();
    private readonly opening = new Map<string, Promise<Room | null>>();
    private readonly store: Store;
    private readonly log: Log;
    private readonly context: RoomContext;
    private portal!: Portal;
    private lastAnswer = Date.now();
    private downSince: number | null = null;
    private jobs: NodeJS.Timeout[] = [];
    private lastAlive: number | null = null;
    private started = false;

    constructor(options: { store: Store; log: Log; times: RoomTimes }) {
        this.store = options.store;
        this.log = options.log;
        const hub = this;
        this.context = {
            get portal() { return hub.portal; },
            store: options.store, log: options.log, times: options.times,
            paused: () => this.downSince !== null,
            confirmPortal: async () => { this.portalAnswered(await this.portal.ping()); return this.downSince === null; },
            changed: (room, tables) => { if (room.isPublic) this.onChange(tables); },
            count: name => { this.counters.set(name, (this.counters.get(name) ?? 0) + 1); },
        };
    }

    use(portal: Portal) { this.portal = portal; }

    get portalOk(): boolean { return this.downSince === null; }
    get ready(): boolean { return this.started && this.portalOk && this.store.ok; }
    get size(): number { return this.rooms.size; }
    /** A room that is in memory. */
    peek(id: string): Room | undefined { return this.rooms.get(id); }
    /** Keys of the people connected to the tables. */
    people(onlyPublic: boolean): string[] { return [...this.rooms.values()].filter(room => room.isPublic || !onlyPublic).flatMap(room => room.present.map(({ key }) => key)); }
    /** Connected seats of each room. */
    get seats(): Record<string, number[]> { return Object.fromEntries([...this.rooms.values()].filter(room => room.connections > 0).map(room => [room.id, room.present.map(({ seat }) => seat)])); }
    /** Seats that agreed to the next game, in the rooms where nothing is being played. */
    get agreed(): Record<string, number[]> { return Object.fromEntries([...this.rooms.values()].filter(room => room.status !== 'playing').map(room => [room.id, room.agreed] as const).filter(([, seats]) => seats.length > 0)); }
    get playing(): number { return [...this.rooms.values()].filter(room => room.status === 'playing').length; }

    /** Takes back the matches that were being played and starts the periodic jobs. */
    async start() {
        this.lastAlive = await this.store.lastAlive();
        while (!(await this.portal.ping())) await new Promise(resolve => { setTimeout(resolve, 1000); });
        this.portalAnswered(true);
        await this.recoverMatches();
        this.started = true;
        // Only from now on: until here, the saved moment says when the previous process stopped.
        const every = (ms: number, job: () => Promise<void> | void) => {
            let busy = false;
            this.jobs.push(setInterval(() => {
                if (busy) return;
                busy = true;
                void Promise.resolve().then(job).catch((error: unknown) => this.log('warn', 'job_failed', { error: errorName(error) })).finally(() => { busy = false; });
            }, ms));
        };
        await this.store.markAlive(Date.now());
        every(ALIVE_EVERY_MS, () => this.store.markAlive(Date.now()));
        every(PING_EVERY_MS, async () => { this.portalAnswered(await this.portal.ping()); });
        every(OWNERSHIP_EVERY_MS, () => this.keepOwnership());
        every(SYNC_EVERY_MS, () => this.sync());
    }

    async stop() {
        this.jobs.forEach(clearInterval);
        await this.store.markAlive(Date.now());
        for (const room of this.rooms.values()) room.close(CLOSE.unavailable);
        await Promise.all([...this.rooms.keys()].map(id => this.store.release(id)));
        this.rooms.clear();
    }

    /** The room in memory, loading it when needed. Null when it does not exist. */
    async open(id: string, known?: RoomData): Promise<Room | null> {
        const current = this.rooms.get(id);
        if (current && !current.closed) {
            // What the caller brings may already be old: the room reads again, in its own order.
            if (known && (known.match.id !== current.matchId || known.match.status !== current.status || !current.seats(known))) {
                current.refresh();
                await current.settled();
            }
            return current;
        }
        const pending = this.opening.get(id);
        if (pending) {
            await pending;
            return this.open(id, known);
        }
        const loading = this.load(id, known).finally(() => this.opening.delete(id));
        this.opening.set(id, loading);
        return loading;
    }

    private async load(id: string, known?: RoomData): Promise<Room | null> {
        if (await this.store.claim(id) === 'other') throw new RoomTaken();
        const data = known ?? await this.portal.room(id);
        if (!data || data.closed) return null;
        const room = new Room(data, this.context);
        await room.resumeClocks(Date.now(), this.lastAlive);
        this.rooms.set(id, room);
        return room;
    }

    /** Laravel says that these rooms changed. */
    refresh(ids: string[]) {
        for (const id of ids) this.rooms.get(id)?.refresh();
    }

    /** Result of every request to Laravel. A silence stops all clocks; the next answer gives the time back. */
    portalAnswered(ok: boolean) {
        const now = Date.now();
        if (!ok) {
            if (this.downSince !== null) return;
            this.downSince = this.lastAnswer;
            this.log('error', 'portal_down');
            for (const room of this.rooms.values()) room.pause();
            return;
        }
        this.lastAnswer = now;
        if (this.downSince === null) return;
        const duration = now - this.downSince;
        this.downSince = null;
        this.log('info', 'portal_back', { seconds: Math.round(duration / 1000) });
        for (const room of this.rooms.values()) room.recover(duration);
    }

    private async recoverMatches() {
        const ids = (await this.portal.activeRooms()).filter(id => !this.rooms.has(id));
        for (let i = 0; i < ids.length; i += 10) {
            await Promise.all(ids.slice(i, i + 10).map(id => this.open(id).catch((error: unknown) => {
                if (!(error instanceof RoomTaken)) this.log('error', 'room_load_failed', { room: id, error: errorName(error) });
            })));
        }
        if (ids.length > 0) this.log('info', 'matches_recovered', { total: ids.length });
    }

    private async keepOwnership() {
        await Promise.all([...this.rooms].map(async ([id, room]) => {
            if (await this.store.claim(id) === 'mine') return;
            this.log('warn', 'room_lost', { room: id });
            room.close(CLOSE.unavailable);
            this.rooms.delete(id);
        }));
    }

    /** Compares with the database, in case a notice was lost, and frees what is no longer used. */
    private async sync() {
        const now = Date.now();
        for (const [id, room] of this.rooms) {
            if (room.closed || (room.idleSince !== null && room.status !== 'playing' && now - room.idleSince > IDLE_MS)) {
                room.dispose();
                this.rooms.delete(id);
                await this.store.release(id);
            }
        }
        if (!this.portalOk) return;
        const before = new Map([...this.rooms].map(([id, room]) => [id, `${room.matchId}:${room.status}`]));
        const states = await this.portal.states([...before.keys()]);
        const found = new Map(states.map(state => [state.room, `${state.match}:${state.status}`]));
        const changed = [...before].filter(([id, state]) => {
            const room = this.rooms.get(id);
            // Skip the ones that moved while the question was on its way.
            return room && `${room.matchId}:${room.status}` === state && found.get(id) !== state;
        }).map(([id]) => id);
        this.refresh(changed);
        await this.recoverMatches();
    }
}
