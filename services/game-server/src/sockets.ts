/* The public door: WebSocket only, from the allowed pages, with limits before and after authentication. */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { CLOSE, HEARTBEAT_MS, MAX_CLIENT_MESSAGE, PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '../../../packages/games-core/transports/protocol.ts';
import type { Config } from './config.ts';
import { RoomTaken, type Hub } from './hub.ts';
import type { Lobby } from './lobby.ts';
import { errorName, type Log } from './log.ts';
import { parseClientMessage } from './messages.ts';
import type { Portal } from './portal.ts';
import type { Connection, Room } from './room.ts';
import { readPass } from './signature.ts';
import type { Session, Store } from './store.ts';

const AUTH_TIMEOUT_MS = 8000;
/** Messages per connection: a short burst, then this many per second. */
const BURST = 20;
const PER_SECOND = 4;
/** A client that stopped reading is dropped instead of filling the memory. */
const MAX_BUFFER = 512 * 1024;

type Options = { config: Pick<Config, 'secret' | 'origins' | 'publicPath' | 'trustedProxies' | 'maxConnectionsPerIp' | 'maxNewConnectionsPerMinute'>; hub: Hub; lobby: Lobby; portal: Portal; store: Store; log: Log };

export class Sockets {
    readonly server: Server;
    private readonly sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_CLIENT_MESSAGE, perMessageDeflate: false, clientTracking: true });
    private readonly options: Options;
    private readonly perAddress = new Map<string, number>();
    private readonly recent = new Map<string, number>();
    private readonly jobs: NodeJS.Timeout[];
    private readonly alive = new WeakSet<WebSocket>();
    refused = 0;

    constructor(options: Options) {
        this.options = options;
        this.server = createServer((_request, response) => { response.writeHead(404).end(); });
        this.server.headersTimeout = 10_000;
        this.server.on('upgrade', (request, socket, head) => this.upgrade(request, socket, head));
        this.jobs = [
            setInterval(() => this.beat(), HEARTBEAT_MS),
            setInterval(() => this.recent.clear(), 60_000),
        ];
    }

    get connections(): number { return this.sockets.clients.size; }

    private upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
        const { config } = this.options;
        const refuse = (status: string) => {
            this.refused += 1;
            socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
        };
        socket.on('error', () => socket.destroy());
        if (request.url?.split('?')[0] !== config.publicPath) return refuse('404 Not Found');
        // Browsers always send the origin, and other sites cannot change theirs.
        if (!config.origins.has(request.headers.origin ?? '')) return refuse('403 Forbidden');
        const address = addressOf(request, config.trustedProxies);
        const recent = (this.recent.get(address) ?? 0) + 1;
        this.recent.set(address, recent);
        if (recent > config.maxNewConnectionsPerMinute || (this.perAddress.get(address) ?? 0) >= config.maxConnectionsPerIp) return refuse('429 Too Many Requests');

        this.sockets.handleUpgrade(request, socket, head, webSocket => {
            this.perAddress.set(address, (this.perAddress.get(address) ?? 0) + 1);
            webSocket.on('close', () => {
                const left = (this.perAddress.get(address) ?? 1) - 1;
                if (left > 0) this.perAddress.set(address, left);
                else this.perAddress.delete(address);
            });
            this.accept(webSocket);
        });
    }

    private accept(socket: WebSocket) {
        let place: { room: Room } | null = null;
        let authenticating = false;
        let watching = false;
        let tokens = BURST;
        let refilled = Date.now();

        const connection: Connection = {
            send: (message: ServerMessage) => {
                if (socket.readyState !== socket.OPEN) return;
                if (socket.bufferedAmount > MAX_BUFFER) return socket.terminate();
                socket.send(JSON.stringify(message));
            },
            close: code => socket.close(code),
        };
        const limit = setTimeout(() => { if (!place && !watching) socket.close(CLOSE.unauthorized); }, AUTH_TIMEOUT_MS);

        this.alive.add(socket);
        socket.on('pong', () => this.alive.add(socket));
        socket.on('error', () => socket.terminate());
        socket.on('close', () => {
            clearTimeout(limit);
            place?.room.detach(connection);
            if (watching) this.options.lobby.leave(connection);
        });
        socket.on('message', (data, binary) => {
            const now = Date.now();
            tokens = Math.min(BURST, tokens + (now - refilled) / 1000 * PER_SECOND) - 1;
            refilled = now;
            if (tokens < 0) return socket.close(CLOSE.tooFast);
            const message = binary ? null : parseClientMessage(data.toString());
            if (!message) return socket.close(CLOSE.protocol);

            // A page that looks at the hall has nothing else to say.
            if (watching) return socket.close(CLOSE.protocol);
            if (message.type === 'lobby') {
                if (place || authenticating || message.version !== PROTOCOL_VERSION) return socket.close(CLOSE.protocol);
                const player = message.pass === null ? null : readPass(this.options.config.secret, message.pass);
                if (message.pass !== null && player === null) return socket.close(CLOSE.unauthorized);
                clearTimeout(limit);
                watching = true;
                return this.options.lobby.enter(connection, player);
            }
            if (message.type !== 'auth') {
                if (!place) return socket.close(CLOSE.unauthorized);
                return place.room.receive(connection, message);
            }
            if (place || authenticating) return socket.close(CLOSE.protocol);
            authenticating = true;
            void this.authenticate(message).then(result => {
                clearTimeout(limit);
                if (typeof result === 'number') return socket.close(result);
                if (socket.readyState !== socket.OPEN) return;
                if (result.room.closed) return socket.close(CLOSE.closed);
                // The seat may have been freed or changed while the session was being saved.
                const seat = result.room.seatOf(result.player);
                if (seat === null) return socket.close(CLOSE.unauthorized);
                place = result;
                result.room.attach(seat, connection, result.resume);
            }).catch((error: unknown) => {
                this.options.log('warn', 'auth_failed', { error: errorName(error) });
                socket.close(CLOSE.unavailable);
            });
        });
    }

    /** The place this connection may take, or the code to close it with. */
    private async authenticate(message: Extract<ClientMessage, { type: 'auth' }>): Promise<{ room: Room; player: string; resume: string | null } | number> {
        const { hub, portal, store } = this.options;
        if (message.version !== PROTOCOL_VERSION) return CLOSE.protocol;
        try {
            const found = 'ticket' in message ? await portal.redeem(message.ticket) : await store.takeSession(message.resume);
            if (!found) return CLOSE.unauthorized;
            const room = typeof found.room === 'string' ? await hub.open(found.room) : await hub.open(found.room.room, found.room);
            if (!room) return CLOSE.closed;
            const player = typeof found.room === 'string' ? (found as Session).player : found.room.players.find(({ seat }) => seat === found.seat)?.key;
            const seat = player ? room.seatOf(player) : null;
            if (!player || seat === null) return CLOSE.unauthorized;
            return { room, player, resume: await store.openSession({ room: room.id, seat, player }) };
        } catch (error) {
            if (error instanceof RoomTaken) return CLOSE.unavailable;
            throw error;
        }
    }

    /** Finds connections that died without saying so. */
    private beat() {
        const message = JSON.stringify({ type: 'heartbeat', now: Date.now() } satisfies ServerMessage);
        for (const socket of this.sockets.clients) {
            if (!this.alive.has(socket)) { socket.terminate(); continue; }
            this.alive.delete(socket);
            socket.ping();
            if (socket.readyState === socket.OPEN) socket.send(message);
        }
    }

    async stop() {
        this.jobs.forEach(clearInterval);
        this.server.close();
        for (const socket of this.sockets.clients) socket.close(CLOSE.unavailable);
        await new Promise(resolve => { setTimeout(resolve, 300); });
        for (const socket of this.sockets.clients) socket.terminate();
        this.server.closeAllConnections();
    }
}

/** With proxies in front, the address each of them saw is at the end of the list; the rest can be forged. */
function addressOf(request: IncomingMessage, trustedProxies: number): string {
    const direct = request.socket.remoteAddress ?? 'unknown';
    if (trustedProxies === 0) return direct;
    const chain = String(request.headers['x-forwarded-for'] ?? '').split(',').map(item => item.trim()).filter(Boolean);
    return chain.at(-trustedProxies) ?? direct;
}
