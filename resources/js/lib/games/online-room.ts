/*
 * The browser's side of an online table: one connection that reconnects by itself, the last state the
 * server sent and the action waiting for its answer. It never changes the table on its own: what is on the
 * screen is always what the server confirmed. No React here, so it runs in the tests with a fake socket.
 */
import type { GameAction, GameEvent, PlayerView } from '#games-core/core/contracts.ts';
import type { Rejection } from '#games-core/core/table.ts';
import { CLOSE, HEARTBEAT_MS, PROTOCOL_VERSION, type ClientMessage, type ExpressionId, type NoticeCode, type RoomSnapshot, type ServerMessage } from '#games-core/transports/protocol.ts';
import type { GameTransport } from '#games-core/transports/transport.ts';
import { portalPost } from './portal-post.ts';

export type ConnectionState =
    | 'connecting'
    | 'online'
    | 'reconnecting'
    /** The same seat was opened somewhere else. */
    | 'replaced'
    /** The seat was freed before the match started. */
    | 'released'
    /** The room ended: nothing more to receive. */
    | 'closed'
    /** The portal refused a new ticket: the session of this browser no longer has the seat. */
    | 'refused';

export type OnlineState<View> = {
    connection: ConnectionState;
    room: RoomSnapshot | null;
    /** Where the server says this person sits: in pairs, people change places before the match. */
    seat: number | null;
    view: View | null;
    seq: number;
    /** Server time minus the time of this device: clocks are counted with the server's. */
    offset: number;
    /** Sent and not yet confirmed. */
    pending: GameAction | null;
    rejection: { reason: Rejection; action: GameAction | null } | null;
    notice: NoticeCode | null;
    expression: { seat: number; id: ExpressionId; at: number } | null;
    /** While the connection is lost: since when, and how many times it was tried. */
    lost: { since: number; attempts: number } | null;
    /** When the last loss ended, to say that everything is back. */
    restoredAt: number | null;
    /** How long the server keeps the seat of someone who lost the connection. */
    reconnectMs: number | null;
};

/** The portal says that this browser may not connect. */
export class TicketRefused extends Error {}

type Ticket = { ticket: string; url: string };
type SocketLike = Pick<WebSocket, 'send' | 'close' | 'readyState'> & {
    onopen: (() => void) | null;
    onmessage: ((event: { data: unknown }) => void) | null;
    onclose: ((event: { code: number }) => void) | null;
};
export type OnlineRoomOptions = { seat: number; ticket: () => Promise<Ticket>; socket?: (url: string) => SocketLike; firstDelay?: number };

const MAX_DELAY = 8000;
const CONNECT_TIMEOUT = 10_000;
/** With an action waiting, silence says sooner that the connection is dead: the clock of the turn is running. */
const ANSWER_TIMEOUT = HEARTBEAT_MS + 2000;

/** 32 hexadecimal digits. `crypto.randomUUID` does not exist on plain http, which the local network uses. */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');

export class OnlineRoom<View extends PlayerView = PlayerView, Action extends GameAction = GameAction, Event extends GameEvent = GameEvent> implements GameTransport<View, Action, Event> {
    readonly seat: number;
    private readonly options: Required<OnlineRoomOptions>;
    private state: OnlineState<View> = { connection: 'connecting', room: null, seat: null, view: null, seq: 0, offset: 0, pending: null, rejection: null, notice: null, expression: null, lost: null, restoredAt: null, reconnectMs: null };
    private readonly watchers = new Set<() => void>();
    private readonly listeners = new Set<(view: View, events: Event[]) => void>();
    private socket: SocketLike | null = null;
    private resume: { key: string; url: string } | null = null;
    private waiting: Extract<ClientMessage, { type: 'action' }> | null = null;
    private attempts = 0;
    private retry: ReturnType<typeof setTimeout> | null = null;
    private silence: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;
    /** Grows with each attempt, so answers of an abandoned one are ignored. */
    private generation = 0;

    constructor(options: OnlineRoomOptions) {
        this.seat = options.seat;
        this.options = { socket: url => new WebSocket(url) as unknown as SocketLike, firstDelay: 500, ...options };
    }

    /* ---------- For the interface ---------- */

    getState = (): OnlineState<View> => this.state;

    /** Any change of state (connection, players, clock…). */
    watch = (listener: () => void): (() => void) => {
        this.watchers.add(listener);
        return () => { this.watchers.delete(listener); };
    };

    view(): View {
        if (!this.state.view) throw new Error('A partida ainda não começou.');
        return this.state.view;
    }

    subscribe(listener: (view: View, events: Event[]) => void): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    /** One action at a time: ignored while another waits, so a double tap never plays twice. */
    send(action: Action): void {
        const { room, connection, seq } = this.state;
        if (!room || connection !== 'online' || this.state.pending) return;
        this.waiting = { type: 'action', matchId: room.match.id, actionId: newId(), expectedSeq: seq, action };
        this.update({ pending: action, rejection: null, notice: null });
        this.write(this.waiting);
        this.listen(ANSWER_TIMEOUT);
    }

    ready(ready: boolean) { this.update({ notice: null }); this.write({ type: 'ready', ready }); }
    forfeit() { if (this.state.room) this.write({ type: 'forfeit', matchId: this.state.room.match.id }); }
    rematch() { if (this.state.room) { this.update({ notice: null }); this.write({ type: 'rematch', matchId: this.state.room.match.id }); } }
    express(id: ExpressionId) { this.write({ type: 'expression', id }); }

    /** Connects now: at the start, when the network comes back, or to take the seat back from another tab. */
    connect = (): void => {
        if (this.disposed || this.state.connection === 'closed') return;
        if (this.state.connection === 'online') return this.write({ type: 'resync' });
        if (this.retry) clearTimeout(this.retry);
        this.retry = null;
        this.drop();
        this.generation += 1;
        void this.open(this.generation);
    };

    /** The browser says that the network is gone: shows it at once, instead of waiting for the silence. */
    networkLost = (): void => {
        if (this.state.connection === 'online') this.lose();
    };

    /** React may mount, unmount and mount again: starting after `dispose` is allowed. */
    start(): void {
        this.disposed = false;
        this.connect();
    }

    dispose(): void {
        this.disposed = true;
        this.generation += 1;
        if (this.retry) clearTimeout(this.retry);
        this.drop();
        if (this.state.connection === 'online') this.state = { ...this.state, connection: 'reconnecting' };
    }

    /* ---------- Connection ---------- */

    private async open(generation: number) {
        const stale = () => this.disposed || generation !== this.generation;
        this.update({ connection: this.state.room ? 'reconnecting' : 'connecting' });
        // The key of the last session avoids the portal, which may be away. It works once, so it is spent only
        // when it is really sent: while the server is down, the attempts keep it instead of asking for tickets.
        const session = this.resume;
        let auth: ClientMessage;
        let url: string;
        if (session) {
            auth = { type: 'auth', version: PROTOCOL_VERSION, resume: session.key };
            url = session.url;
        } else {
            try {
                const answer = await this.options.ticket();
                if (stale()) return;
                auth = { type: 'auth', version: PROTOCOL_VERSION, ticket: answer.ticket };
                url = answer.url;
            } catch (error) {
                if (stale()) return;
                if (error instanceof TicketRefused) return this.update({ connection: 'refused' });
                return this.again();
            }
        }

        const socket = this.options.socket(url);
        this.socket = socket;
        this.listen(CONNECT_TIMEOUT);
        socket.onopen = () => {
            this.resume = null;
            socket.send(JSON.stringify(auth));
        };
        socket.onmessage = event => { if (!stale()) this.receive(String(event.data), url); };
        socket.onclose = ({ code }) => {
            if (stale()) return;
            this.socket = null;
            if (this.silence) clearTimeout(this.silence);
            if (code === CLOSE.replaced) return this.update({ connection: 'replaced' });
            if (code === CLOSE.released) return this.update({ connection: 'released', room: null, pending: null });
            if (code === CLOSE.closed) return this.update({ connection: 'closed', pending: null });
            // A used or lost session: ask the portal for a ticket at once.
            if (code === CLOSE.unauthorized && session) return this.connect();
            this.again();
        };
    }

    private again() {
        const { room, lost } = this.state;
        this.update({ connection: room ? 'reconnecting' : 'connecting', lost: room ? { since: lost?.since ?? Date.now(), attempts: (lost?.attempts ?? 0) + 1 } : null });
        const delay = Math.min(MAX_DELAY, this.options.firstDelay * 2 ** this.attempts);
        this.attempts += 1;
        // Spread, so a restarted server does not receive everyone in the same instant.
        this.retry = setTimeout(this.connect, delay * (0.7 + Math.random() * 0.6));
    }

    /** A connection that says nothing for too long is dead, even if the browser has not noticed. */
    private listen(limit: number) {
        if (this.silence) clearTimeout(this.silence);
        this.silence = setTimeout(() => this.lose(), limit);
    }

    private lose() {
        this.drop();
        this.generation += 1;
        this.again();
    }

    private drop() {
        if (this.silence) clearTimeout(this.silence);
        this.silence = null;
        const socket = this.socket;
        this.socket = null;
        if (!socket) return;
        socket.onmessage = null;
        socket.onclose = null;
        // Closing before the opening ends only prints a warning in the console.
        if (socket.readyState === 0) socket.onopen = () => socket.close();
        else socket.close();
    }

    private write(message: ClientMessage) {
        if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
    }

    private receive(text: string, url: string) {
        this.listen(HEARTBEAT_MS * 3);
        const message = JSON.parse(text) as ServerMessage<View, Event>;
        switch (message.type) {
            case 'welcome':
                this.attempts = 0;
                this.resume = message.resume ? { key: message.resume, url } : null;
                this.update({ reconnectMs: message.reconnectMs ?? null });
                return;
            case 'state': {
                const arrived = this.state.connection !== 'online';
                const sameMatch = this.state.room?.match.id === message.room.match.id;
                this.update({
                    connection: 'online', room: message.room, seat: message.seat, view: message.table?.view ?? null, seq: message.table?.seq ?? 0, offset: message.now - Date.now(),
                    ...(arrived ? { lost: null, restoredAt: this.state.lost ? Date.now() : null } : {}),
                    ...(sameMatch ? {} : { rejection: null }),
                    ...(sameMatch && this.waiting ? {} : { pending: null }),
                });
                if (!sameMatch) this.waiting = null;
                // The answer may have been lost with the connection: the same id makes repeating harmless.
                if (arrived && this.waiting) this.write(this.waiting);
                if (message.table) for (const listener of this.listeners) listener(message.table.view, message.table.events.map(({ event }) => event));
                return;
            }
            case 'result':
                if (message.actionId !== this.waiting?.actionId) return;
                this.waiting = null;
                if (message.status === 'rejected') return this.update({ pending: null, rejection: { reason: message.reason ?? 'illegal', action: this.state.pending } });
                // Confirmed, but the new table is still on its way: nothing can be played on the old one.
                if (this.state.seq >= message.seq) this.update({ pending: null });
                return;
            case 'expression':
                return this.update({ expression: { seat: message.seat, id: message.id, at: Date.now() } });
            case 'notice':
                return this.update({ notice: message.code });
            case 'heartbeat':
                return this.update({ offset: message.now - Date.now() });
        }
    }

    private update(change: Partial<OnlineState<View>>) {
        this.state = { ...this.state, ...change };
        for (const watcher of this.watchers) watcher();
    }
}

/** Asks the portal for the ticket of one connection. */
export async function requestTicket(room: string): Promise<Ticket> {
    const response = await portalPost(`/jogos/mesas/${room}/conexao`);
    if (response.ok) return await response.json() as Ticket;
    if ([401, 403, 404, 410, 419].includes(response.status)) throw new TicketRefused();
    throw new Error(`HTTP ${response.status}`);
}
