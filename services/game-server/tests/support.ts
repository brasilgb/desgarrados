/* Laravel and Redis in memory, with the same promises as the real ones and switches to make them fail. */
import { randomUUID } from 'node:crypto';
import { chooseAction } from '../../../packages/games-core/games/truco-gaucho/bot.ts';
import type { PlayerView, TrucoFormat } from '../../../packages/games-core/games/truco-gaucho/types.ts';
import { FORMATS } from '../../../packages/games-core/core/contracts.ts';
import type { ClientMessage, RoomSnapshot, ServerMessage } from '../../../packages/games-core/transports/protocol.ts';
import { Hub } from '../src/hub.ts';
import { Lobby, type LobbyTimes } from '../src/lobby.ts';
import type { CommitItem, CommitResult, Listing, Portal, RoomData, StartProblem, StartRequest } from '../src/portal.ts';
import type { Connection, Room, RoomTimes } from '../src/room.ts';
import type { SavedClock, Session, Store } from '../src/store.ts';

export const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export async function until(check: () => boolean, message = 'condition', limit = 4000) {
    for (const end = Date.now() + limit; !check(); await sleep(3)) if (Date.now() > end) throw new Error(`Timed out: ${message}`);
}

export class MemoryPortal implements Portal {
    rooms = new Map<string, RoomData>();
    tickets = new Map<string, { room: string; seat: number }>();
    down = false;
    commits: CommitItem[] = [];
    startProblem: StartProblem | null = null;
    /** Stores the next action but loses the answer, as when a connection drops. */
    loseAnswer = false;
    /** Holds every commit until released. */
    gate: Promise<void> | null = null;
    onHealth: (ok: boolean) => void = () => undefined;

    addRoom(players = 2, config = { target: 12, flor: true }, visibility: RoomData['visibility'] = 'private', format: TrucoFormat = 'individual'): string {
        const room = randomUUID();
        this.rooms.set(room, {
            room, game: 'truco-gaucho', format, rules: { id: format === 'duplas' ? 'truco-gaucho-2x2' : 'truco-gaucho-1x1', version: '2024.1' }, config, visibility, kept: null, closed: false,
            match: { id: randomUUID(), number: 1, status: 'waiting', end_reason: null, winner: null, left: null, score: null, module_version: null, first_seat: null, seed: null, entries: [] },
            players: [{ seat: 0, key: `${room}-0`, nickname: 'dono', kind: 'player' as const }, { seat: 1, key: `${room}-1`, nickname: 'visita', kind: 'guest' as const }, { seat: 2, key: `${room}-2`, nickname: 'parceiro', kind: 'player' as const }, { seat: 3, key: `${room}-3`, nickname: 'outra', kind: 'guest' as const }].slice(0, players),
        });
        return room;
    }

    /** Someone sits at a free seat. */
    sit(id: string, key: string, seat = 1) {
        const { players } = this.rooms.get(id)!;
        players.push({ seat, key, nickname: key, kind: 'player' });
        players.sort((a, b) => a.seat - b.seat);
    }

    listings = 0;
    open = true;
    lobby(): Promise<Listing> {
        this.listings += 1;
        return this.answer(() => {
            const rooms = [...this.rooms.values()].filter(room => room.visibility === 'public' && !room.closed);
            return {
                open: this.open, playing: rooms.filter(room => room.match.status === 'playing').length,
                tables: rooms.map(room => ({ room: room.room, game: room.game, format: room.format, seats: FORMATS[room.format].seats, taken: room.players.length, open: FORMATS[room.format].seats - room.players.length, host: room.players[0].nickname, config: room.config, status: room.match.status === 'waiting' || room.match.status === 'playing' ? room.match.status : 'ended' as const, visitors: room.players.filter(player => player.seat !== 0).map(player => player.key), since: 1 })),
            };
        });
    }

    cleared: [string, string | null][] = [];
    onCleared: (room: string) => void = () => undefined;
    async abandoned(id: string, visitor: string | null) {
        await this.answer(() => {
            const room = this.rooms.get(id)!;
            if (room.match.status !== 'waiting') return null;
            this.cleared.push([id, visitor]);
            if (visitor !== null) room.players = room.players.filter(player => player.key !== visitor);
            else { room.closed = true; room.match.status = 'cancelled'; }
            return null;
        });
        this.onCleared(id);
    }

    private async answer<T>(task: () => T): Promise<T> {
        await sleep(0);
        this.onHealth(!this.down);
        if (this.down) throw new Error('down');
        return clone(task());
    }

    redeem(ticket: string) {
        return this.answer(() => {
            const found = this.tickets.get(ticket);
            this.tickets.delete(ticket);
            return found ? { seat: found.seat, room: this.rooms.get(found.room)! } : null;
        });
    }
    room(id: string) { return this.answer(() => this.rooms.get(id) ?? null); }
    activeRooms() { return this.answer(() => [...this.rooms.values()].filter(room => room.match.status === 'playing').map(room => room.room)); }
    states(rooms: string[]) { return this.answer(() => rooms.flatMap(id => { const room = this.rooms.get(id); return room ? [{ room: id, match: room.match.id, status: room.match.status }] : []; })); }
    async ping() { try { return await this.answer(() => true); } catch { return false; } }

    async start(request: StartRequest): Promise<RoomData | StartProblem> {
        return this.answer(() => {
            if (this.startProblem) return this.startProblem;
            const room = this.rooms.get(request.room)!;
            if ([...room.players].sort((a, b) => a.seat - b.seat).map(player => player.key).join() !== request.players.join()) return 'changed';
            const started = { status: 'playing' as const, seed: request.seed, first_seat: request.first_seat, module_version: request.module_version };
            room.match = request.rematch
                ? { ...room.match, ...started, id: randomUUID(), number: room.match.number + 1, end_reason: null, winner: null, left: null, score: null, entries: [] }
                : { ...room.match, ...started };
            return room;
        });
    }

    async commit(item: CommitItem): Promise<CommitResult> {
        for (;;) {
            if (this.gate) await this.gate;
            try { return await this.answer(() => this.store(clone(item))); } catch { await sleep(10); }
        }
    }

    private store(item: CommitItem): CommitResult {
        const room = [...this.rooms.values()].find(candidate => candidate.match.id === item.match);
        if (!room) return 'closed';
        const { match } = room;
        if (item.entry && item.entry.seq <= match.entries.length) {
            const stored = match.entries[item.entry.seq - 1];
            return stored.action_id === item.entry.action_id && stored.seat === item.entry.seat ? 'ok' : 'conflict';
        }
        if (match.status !== 'playing') return 'closed';
        if (item.entry) {
            if (item.entry.seq !== match.entries.length + 1) return 'conflict';
            match.entries.push(item.entry as RoomData['match']['entries'][number]);
        }
        if (item.finish) Object.assign(match, { status: item.finish.reason === 'completed' ? 'finished' : 'abandoned', end_reason: item.finish.reason, winner: item.finish.winner, left: item.finish.left ?? null, score: item.finish.score });
        this.commits.push(item);
        if (this.loseAnswer) { this.loseAnswer = false; throw new Error('lost'); }
        return 'ok';
    }
}

export class MemoryStore implements Store {
    ok = true;
    owners = new Map<string, string>();
    sessions = new Map<string, Session>();
    clocks = new Map<string, SavedClock>();
    alive: number | null = null;
    instance: string;
    constructor(instance = 'a', shared?: MemoryStore) {
        this.instance = instance;
        if (shared) { this.owners = shared.owners; this.sessions = shared.sessions; this.clocks = shared.clocks; this.present = shared.present; this.alive = shared.alive; }
    }
    async claim(room: string) {
        if (!this.ok) return 'mine' as const;
        if ((this.owners.get(room) ?? this.instance) !== this.instance) return 'other' as const;
        this.owners.set(room, this.instance);
        return 'mine' as const;
    }
    async release(room: string) { if (this.owners.get(room) === this.instance) this.owners.delete(room); }
    async openSession(session: Session) { if (!this.ok) return null; const key = randomUUID() + randomUUID(); this.sessions.set(key, session); return key; }
    async takeSession(key: string) { if (!this.ok) return null; const session = this.sessions.get(key) ?? null; this.sessions.delete(key); return session; }
    async saveClock(room: string, clock: SavedClock | null) { if (!this.ok) return; if (clock) this.clocks.set(room, clone(clock)); else this.clocks.delete(room); }
    async loadClock(room: string) { return this.ok ? this.clocks.get(room) ?? null : null; }
    async markAlive(now: number) { this.alive = now; }
    async lastAlive() { return this.ok ? this.alive : null; }
    present = new Map<string, number>();
    async presence(here: string[], gone: string[], now: number, ttl: number) {
        if (!this.ok) return null;
        for (const key of gone) this.present.delete(key);
        for (const key of here) this.present.set(key, now + ttl);
        for (const [key, until] of this.present) if (until <= now) this.present.delete(key);
        return this.present.size;
    }
}

export const TIMES: RoomTimes = { actionMs: 5000, betweenMs: 5000, reconnectMs: 5000, readyMs: 5000, recoveryMs: 30, maxConsecutiveTimeouts: 2, maxTimeouts: 3 };

export function makeHub(portal: MemoryPortal, options: { times?: Partial<RoomTimes>; store?: MemoryStore } = {}) {
    const logs: string[] = [];
    const store = options.store ?? new MemoryStore();
    const hub = new Hub({ store, log: (level, event, fields) => { logs.push(JSON.stringify({ level, event, ...fields })); }, times: { ...TIMES, ...options.times } });
    hub.use(portal);
    portal.onHealth = ok => hub.portalAnswered(ok);
    return { hub, store, logs };
}

/** The hall over a hub, fast enough for tests. */
export function makeLobby(portal: MemoryPortal, made: ReturnType<typeof makeHub>, times: Partial<LobbyTimes> = {}) {
    const lobby = new Lobby({ hub: made.hub, portal, store: made.store, log: () => undefined, times: { ...TIMES, gapMs: 5, tickMs: 10, ...times } });
    portal.onCleared = id => { made.hub.refresh([id]); lobby.changed(true); };
    return lobby;
}

/** A page with the hall open. */
export class Viewer implements Connection {
    readonly messages: Extract<ServerMessage, { type: 'lobby' }>[] = [];
    closedWith: number | null = null;
    send(message: ServerMessage) { if (message.type === 'lobby') this.messages.push(clone(message)); }
    close(code: number) { this.closedWith = code; }
    get last() { return this.messages.at(-1)!; }
    get tables() { return this.last.tables.map(table => [table.host, table.status]); }
}

type State = { room: RoomSnapshot; view: PlayerView | null; seq: number };

/** A browser at a room, without the socket. */
export class Client implements Connection {
    readonly messages: ServerMessage[] = [];
    closedWith: number | null = null;
    room: Room;
    seat: number;
    constructor(room: Room, seat: number) {
        this.room = room;
        this.seat = seat;
        room.attach(seat, this, null);
    }
    send(message: ServerMessage) { this.messages.push(clone(message)); }
    close(code: number) { this.closedWith = code; }
    get state(): State {
        const last = this.messages.findLast(message => message.type === 'state')!;
        return { room: last.room, view: last.table?.view as unknown as PlayerView ?? null, seq: last.table?.seq ?? 0 };
    }
    get results() { return this.messages.filter(message => message.type === 'result'); }
    say(message: Exclude<ClientMessage, { type: 'auth' }>) { this.room.receive(this, clone(message)); }
    ready() { this.say({ type: 'ready', ready: true }); }
    /** Told by the server: people may change places before the match. */
    get place() { return this.messages.findLast(message => message.type === 'state')!.seat; }
    get myTurn() { return this.state.room.match.status === 'playing' && this.state.room.clock?.seats.includes(this.seat) === true; }
    choose() { return chooseAction(this.state.view!, 'easy', Math.random); }
    act(action: unknown = this.choose(), actionId = randomUUID().replaceAll('-', '')) {
        this.say({ type: 'action', matchId: this.state.room.match.id, actionId, expectedSeq: this.state.seq, action });
        return actionId;
    }
    leave() { this.room.detach(this); }
}

export async function startMatch(portal: MemoryPortal, hub: Hub, config?: { target: number; flor: boolean }, format: TrucoFormat = 'individual') {
    const { seats } = FORMATS[format];
    const id = portal.addRoom(seats, config, 'private', format);
    const room = (await hub.open(id))!;
    const clients = Array.from({ length: seats }, (_, seat) => new Client(room, seat)) as [Client, Client, ...Client[]];
    clients.forEach(client => client.ready());
    await until(() => clients.every(client => client.state.room.match.status === 'playing'), 'match started');
    return { id, room, clients };
}

export const acting = (clients: readonly Client[]) => clients.find(client => client.myTurn)!;

/** One action of whoever must act, confirmed by the server. */
export async function step(clients: readonly Client[]) {
    const client = acting(clients);
    const before = client.state.seq;
    client.act();
    await until(() => clients.every(item => item.closedWith !== null || item.state.seq > before), 'action applied');
}

export async function playOut(clients: readonly Client[]) {
    while (clients[0].state.room.match.status === 'playing') await step(clients);
}
