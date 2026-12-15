/*
 * The browser's side of the hall: one connection that receives the whole list whenever it changes and
 * reconnects by itself. The page never asks for the list. No React here, so it runs in the tests.
 */
import { CLOSE, HEARTBEAT_MS, PROTOCOL_VERSION, type ClientMessage, type LobbySnapshot, type ServerMessage } from '#games-core/transports/protocol.ts';
import { portalPost } from './portal-post.ts';

export type LobbyState = {
    connection: 'connecting' | 'online' | 'reconnecting' | 'closed';
    /** The last list received; it stays on the screen while the page reconnects. */
    hall: LobbySnapshot | null;
    /** Server time minus the time of this device. */
    offset: number;
    /** Failed attempts in a row. */
    attempts: number;
};
export type LobbyAccess = { url: string; pass: string | null; expiresIn: number };
/** The portal says that the hall is closed. */
export class LobbyClosed extends Error {}

type SocketLike = Pick<WebSocket, 'send' | 'close' | 'readyState'> & {
    onopen: (() => void) | null;
    onmessage: ((event: { data: unknown }) => void) | null;
    onclose: ((event: { code: number }) => void) | null;
};
type Options = { access: () => Promise<LobbyAccess>; socket?: (url: string) => SocketLike; firstDelay?: number };

const MAX_DELAY = 15_000;
const CONNECT_TIMEOUT = 10_000;

export class LobbyFeed {
    private readonly options: Required<Options>;
    private state: LobbyState = { connection: 'connecting', hall: null, offset: 0, attempts: 0 };
    private readonly watchers = new Set<() => void>();
    private socket: SocketLike | null = null;
    /** Reused while it is valid, so a restarted game server does not send everyone to the portal. */
    private access: (LobbyAccess & { until: number }) | null = null;
    private retry: ReturnType<typeof setTimeout> | null = null;
    private silence: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;
    /** Grows with each attempt, so answers of an abandoned one are ignored. */
    private generation = 0;

    constructor(options: Options) {
        this.options = { socket: url => new WebSocket(url) as unknown as SocketLike, firstDelay: 500, ...options };
    }

    getState = (): LobbyState => this.state;

    watch = (listener: () => void): (() => void) => {
        this.watchers.add(listener);
        return () => { this.watchers.delete(listener); };
    };

    start(): void {
        this.disposed = false;
        this.connect();
    }

    /** Connects now, unless it already is. */
    connect = (): void => {
        if (this.disposed || (this.state.connection === 'online' && this.socket?.readyState === 1)) return;
        this.drop();
        this.generation += 1;
        void this.open(this.generation);
    };

    dispose(): void {
        this.disposed = true;
        this.generation += 1;
        this.drop();
        if (this.state.connection === 'online') this.state = { ...this.state, connection: 'reconnecting' };
    }

    private async open(generation: number) {
        const stale = () => this.disposed || generation !== this.generation;
        this.update({ connection: this.state.hall ? 'reconnecting' : 'connecting' });
        if (!this.access || this.access.until < Date.now()) {
            try {
                const access = await this.options.access();
                if (stale()) return;
                // Some seconds less, because the clocks of the two sides differ.
                this.access = { ...access, until: Date.now() + (access.expiresIn - 30) * 1000 };
            } catch (error) {
                if (stale()) return;
                if (error instanceof LobbyClosed) return this.update({ connection: 'closed' });
                return this.again();
            }
        }
        const { url, pass } = this.access;
        const socket = this.options.socket(url);
        this.socket = socket;
        this.listen(CONNECT_TIMEOUT);
        socket.onopen = () => socket.send(JSON.stringify({ type: 'lobby', version: PROTOCOL_VERSION, pass } satisfies ClientMessage));
        socket.onmessage = ({ data }) => {
            if (stale()) return;
            this.listen(HEARTBEAT_MS * 3);
            const message = JSON.parse(String(data)) as ServerMessage;
            if (message.type === 'heartbeat') return this.update({ offset: message.now - Date.now() });
            if (message.type !== 'lobby') return;
            const { type: _type, now, ...hall } = message;
            this.update({ connection: 'online', hall, offset: now - Date.now(), attempts: 0 });
        };
        socket.onclose = ({ code }) => {
            if (stale()) return;
            this.socket = null;
            if (code === CLOSE.unauthorized) this.access = null;
            this.again();
        };
    }

    private again() {
        if (this.silence) clearTimeout(this.silence);
        const delay = Math.min(MAX_DELAY, this.options.firstDelay * 2 ** this.state.attempts);
        this.update({ connection: this.state.hall ? 'reconnecting' : 'connecting', attempts: this.state.attempts + 1 });
        // Spread, so a restarted server does not receive everyone in the same instant.
        this.retry = setTimeout(this.connect, delay * (0.7 + Math.random() * 0.6));
    }

    private listen(limit: number) {
        if (this.silence) clearTimeout(this.silence);
        this.silence = setTimeout(() => {
            this.drop();
            this.generation += 1;
            this.again();
        }, limit);
    }

    private drop() {
        if (this.silence) clearTimeout(this.silence);
        if (this.retry) clearTimeout(this.retry);
        this.silence = this.retry = null;
        const { socket } = this;
        this.socket = null;
        if (!socket) return;
        socket.onmessage = null;
        socket.onclose = null;
        // Closing before the opening ends only prints a warning in the console.
        if (socket.readyState === 0) socket.onopen = () => socket.close();
        else socket.close();
    }

    private update(change: Partial<LobbyState>) {
        this.state = { ...this.state, ...change };
        for (const watcher of this.watchers) watcher();
    }
}

export async function requestLobbyAccess(): Promise<LobbyAccess> {
    const response = await portalPost('/jogos/salao/conexao');
    if (response.ok) return await response.json() as LobbyAccess;
    if (response.status === 410) throw new LobbyClosed();
    throw new Error(`HTTP ${response.status}`);
}

/** "agora", "há 3 min", "há 2 h". */
export function since(moment: number, now: number): string {
    const minutes = Math.floor((now - moment) / 60_000);
    return minutes < 1 ? 'agora' : minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h`;
}
