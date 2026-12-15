/*
 * One room: its players, the match being played and its clocks. Everything that changes a match goes
 * through a queue, one step at a time, in this order:
 *
 *   1. validate with the engine (nothing changes yet)
 *   2. store in MySQL through Laravel, trying again for as long as it takes
 *   3. apply to the table in memory
 *   4. save the new clock in Redis
 *   5. confirm to the player and send each seat its own view
 *
 * So nobody sees an action that could be lost, and a failure at any point leaves the database right: the
 * browser repeats the action with the same id and hears "duplicate".
 */
import { randomInt } from 'node:crypto';
import { FORMATS, teamOf, type Seat, type Team } from '../../../packages/games-core/core/contracts.ts';
import { newSeed } from '../../../packages/games-core/core/secure-random.ts';
import { GameTable, type Rejection, type Submission } from '../../../packages/games-core/core/table.ts';
import { CLOSE, EXPRESSION_INTERVAL_MS, type ClientMessage, type RoomSnapshot, type ServerMessage } from '../../../packages/games-core/transports/protocol.ts';
import { gameModule, type AnyTable } from './games.ts';
import { errorName, type Log } from './log.ts';
import { opensslRng } from './rng.ts';
import type { CommitItem, EndReason, Portal, RoomData } from './portal.ts';
import type { Store } from './store.ts';

/** One browser connection, already authenticated. */
export interface Connection {
    send(message: ServerMessage): void;
    close(code: number): void;
}

export type RoomTimes = { actionMs: number; betweenMs: number; reconnectMs: number; readyMs: number; recoveryMs: number; maxConsecutiveTimeouts: number; maxTimeouts: number };

export type RoomContext = {
    portal: Portal;
    store: Store;
    log: Log;
    times: RoomTimes;
    /** Laravel is away: clocks are stopped. */
    paused: () => boolean;
    /** Asks Laravel right now, before any decision that costs a player something. */
    confirmPortal: () => Promise<boolean>;
    /** Something the hall shows may have changed: who is there or, with `tables`, the tables themselves. */
    changed: (room: Room, tables: boolean) => void;
    count: (name: 'accepted' | 'duplicate' | 'timeouts' | 'matches' | `rejected_${string}` | `ended_${string}`) => void;
};

type Player = {
    seat: Seat;
    key: string;
    nickname: string;
    kind: 'player' | 'guest';
    connection: Connection | null;
    /** Last `seq` sent to this connection, to send only the events that came after. */
    seen: number;
    ready: boolean;
    wantsRematch: boolean;
    returnBy: number | null;
    /** Times the server had to play for this seat: in a row and in the whole match. */
    missed: { row: number; total: number };
    /** Actions of this match that no page of the portal sends. */
    refused: number;
    lastExpression: number;
};

type Match = RoomData['match'];

/** Late or repeated clicks end in other reasons: these need someone writing messages by hand. */
const FORGED: ReadonlySet<Rejection> = new Set(['malformed', 'idReused', 'notYourTurn', 'illegal']);

export class Room {
    readonly id: string;
    private readonly context: RoomContext;
    private data: RoomData;
    private match: Match;
    private table: AnyTable | null = null;
    private players: Player[] = [];
    private clock: RoomSnapshot['clock'] = null;
    private timer: NodeJS.Timeout | null = null;
    private queue: Promise<void> = Promise.resolve();
    private disposed = false;
    private readyBy: number | null = null;
    /** When the last connection left a room with nothing being played. */
    idleSince: number | null = Date.now();

    constructor(data: RoomData, context: RoomContext) {
        this.id = data.room;
        this.context = context;
        this.data = data;
        this.match = data.match;
        this.load(data);
    }

    get matchId(): string { return this.match.id; }
    get status(): Match['status'] { return this.match.status; }
    get isPublic(): boolean { return this.data.visibility === 'public'; }
    /** Who is connected and who is ready, by seat. */
    get present(): { seat: Seat; key: string; ready: boolean }[] { return this.players.filter(player => player.connection).map(({ seat, key, ready }) => ({ seat, key, ready })); }
    /** Who agreed to the next game, by seat: ready before the first one, asking for another after each one. */
    get agreed(): Seat[] { return this.players.filter(player => player.connection && (this.match.status === 'waiting' ? player.ready : player.wantsRematch)).map(({ seat }) => seat); }
    get format(): RoomData['format'] { return this.data.format; }
    get full(): boolean { return this.players.length === this.seatCount; }
    private get seatCount(): number { return FORMATS[this.data.format].seats; }
    private team(seat: Seat): Team { return teamOf(this.data.format, seat); }
    get connections(): number { return this.players.filter(player => player.connection).length; }

    /* ---------- Loading ---------- */

    /** Rebuilds the match from the database; the connections stay. */
    private load(data: RoomData) {
        const sameMatch = this.match.id === data.match.id;
        this.data = data;
        this.match = { ...data.match, entries: [], seed: null };
        this.release(data);
        this.players = data.players.map(({ seat, key, nickname, kind }) => {
            const current = this.players.find(player => player.seat === seat);
            const moves = data.match.entries.filter(entry => entry.seat === seat && !isPause(entry.action));
            return {
                seat, key, nickname, kind, connection: current?.connection ?? null, seen: current?.seen ?? 0,
                ready: sameMatch ? current?.ready ?? false : false, wantsRematch: false, returnBy: current?.returnBy ?? null,
                missed: { row: moves.length - 1 - moves.findLastIndex(entry => !entry.automatic), total: moves.filter(entry => entry.automatic).length },
                refused: sameMatch ? current?.refused ?? 0 : 0,
                lastExpression: current?.lastExpression ?? 0,
            };
        });
        this.table = data.match.seed === null || data.match.first_seat === null || data.match.module_version === null ? null : GameTable.replay(gameModule(data.game), {
            recordVersion: 1, game: data.game, moduleVersion: data.match.module_version, rules: data.rules, config: data.config, format: data.format,
            firstSeat: data.match.first_seat, seed: data.match.seed,
            entries: data.match.entries.map(entry => ({ seq: entry.seq, seat: entry.seat, actionId: entry.action_id, action: entry.action, events: entry.events })),
        }, opensslRng);
    }

    /** Clocks of a match taken back after a restart: the time the service was away is given back. */
    async resumeClocks(now: number, lastAlive: number | null) {
        if (this.match.status !== 'playing' || !this.table) return;
        const { times, store } = this.context;
        this.startClock(now);
        const saved = await store.loadClock(this.id);
        const away = lastAlive === null ? null : Math.max(0, now - lastAlive);
        const usable = saved !== null && away !== null && saved.match === this.match.id && saved.seq === this.table.seq;
        const extend = (moment: number) => Math.max(moment + (away ?? 0), now + times.recoveryMs);
        if (usable && this.clock && saved.deadline !== null) this.clock.deadline = Math.min(this.clock.deadline, extend(saved.deadline));
        for (const player of this.players) {
            if (player.connection) continue;
            const before = usable ? saved.returnBy[player.seat] ?? null : null;
            player.returnBy = before === null ? now + times.reconnectMs : Math.min(now + times.reconnectMs, extend(before));
        }
        this.arm();
        this.saveClock();
    }

    /* ---------- Connections ---------- */

    has(seat: Seat, key: string): boolean { return this.seatOf(key) === seat; }

    /** Where this person sits now; before the match, people may change places. */
    seatOf(key: string): Seat | null { return this.players.find(player => player.key === key)?.seat ?? null; }

    /** Whether these are the people this room knows. */
    seats(data: RoomData): boolean { return data.players.length === this.players.length && data.players.every(({ seat, key }) => this.has(seat, key)); }

    attach(seat: Seat, connection: Connection, resume: string | null) {
        const player = this.player(seat);
        const previous = player.connection;
        player.connection = connection;
        player.returnBy = null;
        player.seen = Math.max(0, (this.table?.seq ?? 0) - 1);
        this.idleSince = null;
        // The newest tab wins; the older one is told why it stopped.
        if (previous && previous !== connection) previous.close(CLOSE.replaced);
        connection.send({ type: 'welcome', seat, resume, reconnectMs: this.context.times.reconnectMs });
        this.arm();
        this.broadcast();
        this.saveClock();
        this.context.changed(this, false);
    }

    detach(connection: Connection) {
        const player = this.players.find(item => item.connection === connection);
        if (!player) return;
        player.connection = null;
        player.ready = false;
        player.wantsRematch = false;
        if (this.match.status === 'playing') player.returnBy = Date.now() + this.context.times.reconnectMs;
        if (this.connections === 0) this.idleSince = Date.now();
        this.arm();
        this.broadcast();
        this.saveClock();
        this.context.changed(this, false);
    }

    /** A message of an authenticated person; a connection that was replaced is no longer anybody's. */
    receive(connection: Connection, message: Exclude<ClientMessage, { type: 'auth' }>) {
        const player = this.players.find(item => item.connection === connection);
        if (!player) return;
        const { seat } = player;
        switch (message.type) {
            case 'ready':
                if (this.match.status !== 'waiting') return;
                player.ready = message.ready;
                this.broadcast();
                if (this.full && this.players.every(item => item.ready)) this.enqueue(() => this.begin(false));
                return;
            case 'action':
                this.enqueue(() => this.play(seat, connection, message));
                return;
            case 'forfeit':
                this.enqueue(async () => {
                    if (message.matchId === this.match.id && this.match.status === 'playing') await this.finish('forfeit', this.rivals(seat), seat);
                });
                return;
            case 'rematch':
                if (message.matchId !== this.match.id || (this.match.status !== 'finished' && this.match.status !== 'abandoned')) return;
                player.wantsRematch = true;
                this.broadcast();
                if (this.players.every(item => item.wantsRematch)) this.enqueue(() => this.begin(true));
                return;
            case 'expression': {
                const now = Date.now();
                if (now - player.lastExpression < EXPRESSION_INTERVAL_MS) return;
                player.lastExpression = now;
                for (const item of this.players) item.connection?.send({ type: 'expression', seat, id: message.id });
                return;
            }
            case 'resync':
                this.sendState(player);
        }
    }

    /* ---------- Changes of the match (always inside the queue) ---------- */

    private enqueue(step: () => Promise<void>) {
        this.queue = this.queue.then(async () => { if (!this.disposed) await step(); }).catch((error: unknown) => {
            this.context.log('error', 'room_step_failed', { room: this.id, error: errorName(error) });
        });
    }

    /** Waits for what is already queued; used by tests and by the shutdown. */
    settled(): Promise<void> { return this.queue; }

    private async play(seat: Seat, connection: Connection | null, message: Extract<ClientMessage, { type: 'action' }>, automatic = false) {
        const reply = (status: 'accepted' | 'duplicate' | 'rejected', seq: number, reason?: Extract<ServerMessage, { type: 'result' }>['reason']) => {
            this.context.count(status === 'rejected' ? `rejected_${reason}` : status);
            connection?.send({ type: 'result', actionId: message.actionId, status, seq, ...(reason ? { reason } : {}) });
        };
        if (!this.table || message.matchId !== this.match.id) return reply('rejected', this.table?.seq ?? 0, 'stale');

        const submission: Submission = { actionId: message.actionId, expectedSeq: message.expectedSeq, action: message.action };
        const prepared = this.table.prepare(seat, submission);
        if (!automatic && prepared.status === 'rejected' && FORGED.has(prepared.reason)) this.player(seat).refused += 1;
        if (prepared.status === 'duplicate') return reply('duplicate', prepared.seq);
        if (prepared.status === 'rejected') return reply('rejected', prepared.seq, prepared.reason);
        // Ended by absence or by an administrator: the engine does not know about it.
        if (this.match.status !== 'playing') return reply('rejected', prepared.seq - 1, 'matchOver');

        const { entry, result } = prepared;
        const finish: CommitItem['finish'] = result ? { reason: 'completed', winner: result.winner, score: result.score, ...this.refused() } : undefined;
        const stored = await this.context.portal.commit({
            match: this.match.id,
            entry: { seq: entry.seq, seat, action_id: entry.actionId, automatic, action: entry.action, events: entry.events },
            ...(finish ? { finish } : {}),
        });
        if (stored !== 'ok') {
            reply('rejected', prepared.seq - 1, stored === 'closed' ? 'matchOver' : 'stale');
            return this.reload(stored);
        }

        prepared.commit();
        const player = this.player(seat);
        if (!isPause(entry.action)) {
            player.missed = automatic ? { row: player.missed.row + 1, total: player.missed.total + 1 } : { ...player.missed, row: 0 };
        }
        if (finish) this.end('completed', finish.winner, finish.score, null);
        else this.startClock(Date.now());
        this.saveClock();
        reply('accepted', prepared.seq);
        this.broadcast();
    }

    private async begin(rematch: boolean) {
        const agreed = () => this.full && this.players.every(player => player.connection && (rematch ? player.wantsRematch : player.ready));
        if (!agreed() || (rematch ? this.match.status === 'waiting' || this.match.status === 'playing' : this.match.status !== 'waiting')) return;
        const answer = await this.context.portal.start({
            room: this.id, match: this.match.id, rematch, seed: newSeed(), module_version: gameModule(this.data.game).version,
            // Drawn for the first match; the rematch gives the first hand to the next seat.
            first_seat: rematch && this.match.first_seat !== null ? (this.match.first_seat + 1) % this.seatCount : randomInt(this.seatCount),
            players: this.players.map(player => player.key),
        });
        if (typeof answer === 'string') {
            for (const player of this.players) {
                player.ready = false;
                player.wantsRematch = false;
                if (answer !== 'changed') player.connection?.send({ type: 'notice', code: answer });
            }
            this.broadcast();
            if (answer === 'changed') this.refresh();
            return;
        }
        this.load(answer);
        this.context.count('matches');
        this.context.log('info', 'match_started', { room: this.id, match: this.match.id, number: this.match.number });
        const now = Date.now();
        for (const player of this.players) {
            player.seen = 0;
            // Someone may have left while the match was being created.
            player.returnBy = player.connection ? null : now + this.context.times.reconnectMs;
        }
        this.startClock(now);
        this.saveClock();
        this.broadcast();
        this.context.changed(this, true);
    }

    /** Ends the match outside the rules of the game. */
    private async finish(reason: EndReason, winner: Team | null, left: Seat | null) {
        const score = this.table ? scoreOf(this.table, FORMATS[this.data.format].teams.length) : null;
        const stored = await this.context.portal.commit({ match: this.match.id, finish: { reason, winner, score, left, ...this.refused() } });
        if (stored !== 'ok') return this.reload(stored);
        this.end(reason, winner, score, left);
        this.saveClock();
        this.broadcast();
    }

    /** For Laravel to take note of; only when there is something to tell. */
    private refused(): { refused?: number[] } {
        if (this.players.every(player => player.refused === 0)) return {};
        return { refused: Array.from({ length: this.seatCount }, (_, seat) => this.players.find(player => player.seat === seat)?.refused ?? 0) };
    }

    private end(reason: EndReason, winner: Team | null, score: readonly number[] | null, left: Seat | null) {
        this.match = { ...this.match, status: reason === 'completed' ? 'finished' : 'abandoned', end_reason: reason, winner, left, score: score ? [...score] : null };
        this.stopClock();
        this.context.count(`ended_${reason}`);
        this.context.log('info', 'match_ended', { room: this.id, match: this.match.id, reason });
        this.context.changed(this, true);
    }

    /** The database does not agree with what is in memory: the database is right. */
    private async reload(cause: string) {
        this.context.log('warn', 'room_reload', { room: this.id, cause });
        const data = await this.read();
        if (data) this.apply(data);
        else this.close();
    }

    /**
     * Takes what changed in the database: a match closed from the portal, a player removed. Read inside the
     * queue, so it can never bring back a state older than an action stored meanwhile.
     */
    refresh() {
        this.enqueue(async () => {
            const data = await this.read();
            if (data) this.apply(data);
            else this.close();
        });
    }

    private async read(): Promise<RoomData | null> {
        for (;;) {
            try { return await this.context.portal.room(this.id); } catch { await new Promise(resolve => { setTimeout(resolve, 500); }); }
        }
    }

    private apply(data: RoomData) {
        const seq = this.table?.seq ?? 0;
        const changed = data.match.id !== this.match.id || data.match.status !== this.match.status || data.match.entries.length !== seq;
        if (changed) {
            this.load(data);
            if (this.match.status === 'playing') this.startClock(Date.now());
            else this.stopClock();
            this.saveClock();
        } else {
            this.seatPlayers(data);
        }
        this.broadcast();
        this.context.changed(this, false);
        if (data.closed) this.close();
    }

    /** Who is no longer at the table goes away, and who changed places goes along: the connection belongs to the person, not to the seat. */
    private release(data: RoomData) {
        const gone = this.players.filter(player => !data.players.some(({ key }) => key === player.key));
        let moved = false;
        for (const player of this.players) {
            const seat = data.players.find(({ key }) => key === player.key)?.seat ?? player.seat;
            moved ||= seat !== player.seat;
            player.seat = seat;
        }
        if (gone.length === 0 && !moved) return;
        this.players = this.players.filter(player => !gone.includes(player));
        this.players.sort((a, b) => a.seat - b.seat);
        this.readyBy = null;
        // Being ready was for those people in those places.
        for (const player of this.players) player.ready = false;
        for (const player of gone) player.connection?.close(CLOSE.released);
    }

    /** People who arrived, left or changed their nickname, with nothing else changed. */
    private seatPlayers(data: RoomData) {
        this.release(data);
        for (const { seat, key, nickname, kind } of data.players) {
            const current = this.players.find(player => player.seat === seat);
            if (current) {
                current.nickname = nickname;
                continue;
            }
            this.players.push({ seat, key, nickname, kind, connection: null, seen: 0, ready: false, wantsRematch: false, returnBy: null, missed: { row: 0, total: 0 }, refused: 0, lastExpression: 0 });
        }
        this.players.sort((a, b) => a.seat - b.seat);
        this.data = { ...this.data, players: data.players, kept: data.kept, series: data.series };
    }

    /** The hall gives everybody a time to get ready. */
    waitReady(until: number | null) {
        if (this.readyBy === until || this.match.status !== 'waiting') return;
        this.readyBy = until;
        this.broadcast();
    }

    /* ---------- Clocks ---------- */

    private startClock(now: number) {
        const seats = this.table?.waitingFor ?? [];
        if (seats.length === 0) return this.stopClock();
        // In pairs two seats may answer a bet, so the number of seats does not tell a pause from a turn.
        const pause = this.table?.fallbackFor(seats[0]);
        const kind = pause && isPause(pause) ? 'between' : 'turn';
        const total = kind === 'between' ? this.context.times.betweenMs : this.context.times.actionMs;
        this.clock = { seats: [...seats], kind, deadline: now + total, total };
        this.arm();
    }

    private stopClock() {
        this.clock = null;
        for (const player of this.players) player.returnBy = null;
        this.arm();
    }

    /** One timer per room, for the nearest limit. */
    private arm() {
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        if (this.disposed || this.match.status !== 'playing' || this.context.paused()) return;
        const limits = [this.clock?.deadline, ...this.players.map(player => player.returnBy)].filter(limit => typeof limit === 'number');
        if (limits.length === 0) return;
        this.timer = setTimeout(() => this.enqueue(() => this.timeUp()), Math.max(0, Math.min(...limits) - Date.now()) + 5);
    }

    private async timeUp() {
        const due = () => this.match.status === 'playing' && !this.context.paused()
            && [this.clock?.deadline, ...this.players.map(player => player.returnBy)].some(limit => typeof limit === 'number' && limit <= Date.now());
        // Never at the cost of a failure of the service: if Laravel does not answer, the clocks stop instead.
        if (!due() || !(await this.context.confirmPortal()) || !due() || !this.table) return this.arm();
        const now = Date.now();

        const gone = this.players.find(player => player.returnBy !== null && player.returnBy <= now);
        if (gone) return this.leave('disconnected', gone.seat);

        // When either partner could have answered, the time was first of who is away, then of the first in order.
        const { seats } = this.clock!;
        const seat = seats.find(item => !this.player(item).connection) ?? seats[0];
        const { row, total } = this.player(seat).missed;
        if (this.clock!.kind === 'turn') {
            this.context.count('timeouts');
            if (row + 1 >= this.context.times.maxConsecutiveTimeouts || total + 1 >= this.context.times.maxTimeouts) return this.leave('inactivity', seat);
        }
        const action = this.table.fallbackFor(seat);
        if (action === null) return this.arm();
        // Browsers send 32 hexadecimal digits, so they can never take one of these ids.
        await this.play(seat, null, { type: 'action', matchId: this.match.id, actionId: `auto-${this.table.seq + 1}`, expectedSeq: this.table.seq, action }, true);
    }

    /** `seat` abandoned the match, and the team loses with it. With nobody of the other team there, nobody wins. */
    private leave(reason: 'disconnected' | 'inactivity', seat: Seat) {
        const rivals = this.rivals(seat);
        return this.players.some(player => player.connection && this.team(player.seat) === rivals) ? this.finish(reason, rivals, seat) : this.finish('both_absent', null, null);
    }

    /** The service was away for `duration`: no one loses that time. */
    recover(duration: number) {
        const floor = Date.now() + this.context.times.recoveryMs;
        if (this.clock) this.clock.deadline = Math.max(this.clock.deadline + duration, floor);
        for (const player of this.players) if (player.returnBy !== null) player.returnBy = Math.max(player.returnBy + duration, floor);
        this.arm();
        this.saveClock();
        this.broadcast();
    }

    /** Laravel stopped answering. */
    pause() {
        this.arm();
        this.broadcast();
    }

    private saveClock() {
        const { store } = this.context;
        void store.saveClock(this.id, this.match.status === 'playing' && this.table ? {
            match: this.match.id, seq: this.table.seq, deadline: this.clock?.deadline ?? null, returnBy: this.players.map(player => player.returnBy), // in the order of the seats, all taken during a match
        } : null);
    }

    /* ---------- Output ---------- */

    private snapshot(): RoomSnapshot {
        const { id, number, status, end_reason, winner, score, left } = this.match;
        return {
            room: this.id, game: this.data.game, format: this.data.format, rules: this.data.rules, config: this.data.config,
            public: this.isPublic, series: this.series(), readyBy: status === 'waiting' ? this.readyBy : null, kept: status === 'waiting' ? this.data.kept : null,
            match: { id, number, status, endReason: end_reason, winner, score, left },
            players: this.players.map(player => ({
                seat: player.seat, nickname: player.nickname, kind: player.kind, online: player.connection !== null,
                ready: player.ready, wantsRematch: player.wantsRematch, returnBy: player.returnBy,
            })),
            clock: this.clock,
            paused: this.context.paused(),
        };
    }

    private series(): RoomSnapshot['series'] {
        const series = this.data.series;
        return series ? { title: series.title, bestOf: series.best_of, wins: series.wins, over: series.over, suspended: series.suspended, readyBy: this.match.status === 'playing' ? null : series.deadline } : null;
    }

    private sendState(player: Player, room = this.snapshot()) {
        if (!player.connection) return;
        // The only place where a table leaves the server: always the view of the seat that receives it.
        player.connection.send({ type: 'state', seat: player.seat, now: Date.now(), room, table: this.table?.updateFor(player.seat, player.seen) ?? null });
        player.seen = this.table?.seq ?? 0;
    }

    private broadcast() {
        const room = this.snapshot();
        for (const player of this.players) this.sendState(player, room);
    }

    private player(seat: Seat): Player {
        const player = this.players.find(item => item.seat === seat);
        if (!player) throw new Error('Assento vazio.');
        return player;
    }

    private rivals(seat: Seat): Team { return 1 - this.team(seat); }

    /** Sends everyone away: the room no longer exists. */
    close(code: number = CLOSE.closed) {
        const connections = this.players.map(player => player.connection);
        this.dispose();
        for (const player of this.players) player.connection = null;
        for (const connection of connections) connection?.close(code);
    }

    get closed(): boolean { return this.disposed; }

    dispose() {
        this.disposed = true;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
    }
}

/** Advancing to the next hand is not a decision: letting it happen by itself is not inactivity. */
const isPause = (action: { type: string }) => action.type === 'nextHand';

const scoreOf = (table: AnyTable, teams: number): number[] | null => {
    const { score } = table.updateFor(0).view as { score?: unknown };
    return Array.isArray(score) && score.length === teams ? score.map(Number) : null;
};
