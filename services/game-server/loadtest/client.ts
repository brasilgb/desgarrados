/*
 * Simulated players: two or four per table, thinking 0.5 to 2 s, far faster than people. Besides playing, they
 * repeat actions, send stale ones, talk and lose the connection, so the numbers include the rough edges.
 * In pairs, the partners often answer a call in the same instant: one answer must count and the other be refused.
 * One more person per table only watches the hall, where half of the tables are.
 *   node loadtest/client.ts <seconds>      reads /out/rooms.json and talks to run.sh through files in /out
 */
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { WebSocket } from 'ws';
import { GameTable } from '../../../packages/games-core/core/table.ts';
import { chooseAction } from '../../../packages/games-core/games/truco-gaucho/bot.ts';
import type { PlayerView } from '../../../packages/games-core/games/truco-gaucho/types.ts';
import { PROTOCOL_VERSION, type ClientMessage, type RoomSnapshot, type ServerMessage } from '../../../packages/games-core/transports/protocol.ts';
import { gameModule } from '../src/games.ts';
import { HttpPortal } from '../src/portal.ts';
import { opensslRng } from '../src/rng.ts';
import { SIGNATURE_HEADER, sign, TIMESTAMP_HEADER } from '../src/signature.ts';

const PORTAL = process.env.PORTAL_INTERNAL_URL!;
const SERVER = 'ws://game-server:8090/mesa';
const rooms = JSON.parse(readFileSync('/out/rooms.json', 'utf8')) as string[];
const SEATS = process.env.BENCH_FORMAT === 'duplas' ? 4 : 2;
const seconds = Number(process.argv[2] ?? 60);
const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
const loop = monitorEventLoopDelay({ resolution: 10 });

let measuring = false;
let stopping = false;
const zero = () => ({ accepted: 0, duplicates: 0, stale_refused: 0, partner_first: 0, refused_unexpected: 0, wrong_answers: 0, drops_on_purpose: 0, drops_by_server: 0, reconnections: 0, matches_finished: 0, errors: 0 });
let counts = zero();
const all = zero();
const count = (name: keyof typeof all) => { all[name] += 1; if (measuring) counts[name] += 1; };
let ack: number[] = [];
let seen: number[] = [];
let back: number[] = [];
const refusals: Record<string, number> = {};
const closes: Record<string, number> = {};
const acceptedIds: string[] = [];

function summary(values: number[]) {
    const sorted = [...values].sort((a, b) => a - b);
    const at = (share: number) => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0) * 10) / 10;
    return { total: sorted.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

type Pending = { id: string; seq: number; match: string; action: unknown; at: number; stale: boolean; shared: boolean; resent: boolean; seen: Set<number> };

class Player {
    socket: WebSocket | null = null;
    room: RoomSnapshot | null = null;
    view: PlayerView | null = null;
    seq = 0;
    /** Last action sent, kept after the answer to time its arrival at the others. */
    last: Pending | null = null;
    pending: Pending | null = null;
    lostAt: number | null = null;
    others: Player[] = [];
    readonly id: string;
    readonly seat: number;
    private resume: string | null = null;
    private attempts = 0;
    private readyOn: WebSocket | null = null;
    private thinking: NodeJS.Timeout | null = null;

    constructor(id: string, seat: number) {
        this.id = id;
        this.seat = seat;
    }

    async connect() {
        if (stopping) return;
        try {
            // Same policy as resources/js/lib/games/online-room.ts: the session key is spent only when it is sent.
            const { resume } = this;
            const ticket = resume ? null : await (await fetch(`${PORTAL}/bench/ticket?room=${this.id}&seat=${this.seat}`, { signal: AbortSignal.timeout(5000) })).text();
            if (ticket !== null && ticket.length !== 64) throw new Error('ticket');
            const socket = new WebSocket(SERVER, { origin: 'http://bench', perMessageDeflate: false });
            this.socket = socket;
            socket.on('open', () => {
                this.resume = null;
                socket.send(JSON.stringify({ type: 'auth', version: PROTOCOL_VERSION, ...(resume ? { resume } : { ticket }) }));
            });
            socket.on('message', data => { if (this.socket === socket) this.receive(JSON.parse(String(data)) as ServerMessage); });
            socket.on('error', () => undefined);
            socket.on('close', code => { if (this.socket === socket) this.closed(code); });
        } catch {
            this.away(this.delay());
        }
    }

    private closed(code: number) {
        if (stopping) return;
        closes[code] = (closes[code] ?? 0) + 1;
        if (this.lostAt === null) {
            count('drops_by_server');
            this.lostAt = performance.now();
        }
        this.away(this.delay());
    }

    private delay() {
        this.attempts += 1;
        return Math.min(8000, 500 * 2 ** (this.attempts - 1)) * (0.7 + Math.random() * 0.6);
    }

    private away(ms: number) {
        this.socket = null;
        if (this.thinking) clearTimeout(this.thinking);
        this.thinking = null;
        setTimeout(() => void this.connect(), ms);
    }

    get online() { return this.lostAt === null && this.socket?.readyState === WebSocket.OPEN; }

    /** The network of everybody falls: back after the same first pause as the page of the table. */
    fall() {
        if (!this.online) return;
        this.lostAt = performance.now();
        const { socket } = this;
        this.away(this.delay());
        socket!.terminate();
    }

    drop() {
        if (!this.online) return;
        count('drops_on_purpose');
        this.lostAt = performance.now();
        const { socket } = this;
        this.away(Math.random() * 3000);
        socket!.terminate();
    }

    private say(message: ClientMessage) {
        if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
    }

    private receive(message: ServerMessage) {
        if (message.type === 'welcome') {
            this.resume = message.resume;
            this.attempts = 0;
        }
        else if (message.type === 'notice') count('errors');
        else if (message.type === 'result') this.answered(message);
        else if (message.type === 'state') this.updated(message);
    }

    private updated({ room, table }: Extract<ServerMessage, { type: 'state' }>) {
        const sameMatch = this.room?.match.id === room.match.id;
        // A browser never goes back in time nor receives the cards of the other seat.
        if (sameMatch && (table?.seq ?? 0) < this.seq) count('errors');
        this.room = room;
        this.view = table?.view as unknown as PlayerView ?? null;
        this.seq = table?.seq ?? 0;
        if (this.view && this.view.seat !== this.seat) count('errors');
        for (const { last } of this.others) {
            if (!last || last.stale || last.seen.has(this.seat) || last.match !== room.match.id || this.seq <= last.seq) continue;
            last.seen.add(this.seat);
            // Two answers in the same instant: the table moved because of only one of them.
            if (measuring && this.online && !last.resent && !last.shared) seen.push(performance.now() - last.at);
        }
        if (this.lostAt !== null) {
            back.push(performance.now() - this.lostAt);
            this.lostAt = null;
            count('reconnections');
            // The answer may have been lost: the same action again, if the table has not moved.
            if (this.pending && this.seq === this.pending.seq && room.match.id === this.pending.match) {
                this.pending.resent = true;
                this.send(this.pending);
            } else this.pending = null;
        }
        const { match } = room;
        if (match.status === 'waiting') {
            // Once everybody is here and once per connection, as a person would press the button.
            if (room.players.length === SEATS && !room.players[this.seat].ready && this.readyOn !== this.socket) {
                this.readyOn = this.socket;
                this.say({ type: 'ready', ready: true });
            }
            return;
        }
        if (match.status !== 'playing') {
            this.pending = null;
            if (room.players[this.seat].wantsRematch || stopping) return;
            if (this.seat === 0) count('matches_finished');
            if (match.status === 'abandoned') count('errors');
            return this.say({ type: 'rematch', matchId: match.id });
        }
        this.think();
    }

    private get mine() {
        const clock = this.room?.clock;
        // Either seat may ask for the next hand; only one does, so the other is not refused.
        return Boolean(clock?.seats.includes(this.seat) && (clock.kind === 'turn' || this.seat === 0) && this.view?.legal.length);
    }

    private think() {
        if (this.thinking || this.pending || !this.mine || stopping) return;
        // Partners called to answer together share the pause in one of every three calls.
        const shared = this.room!.clock!.seats.length > 1 && this.room!.clock!.kind === 'turn';
        const pause = shared && this.seq % 3 === 0 ? 1000 : 500 + Math.random() * 1500;
        this.thinking = setTimeout(() => {
            this.thinking = null;
            if (this.pending || !this.mine || stopping) return;
            if (Math.random() < 0.02) this.say({ type: 'expression', id: 'masBah' });
            const stale = Math.random() < 0.01 && this.seq > 0;
            const both = this.room!.clock!.kind === 'turn' && this.room!.clock!.seats.length > 1;
            this.pending = {
                id: randomBytes(16).toString('hex'), seq: stale ? this.seq - 1 : this.seq, match: this.room!.match.id,
                action: chooseAction(this.view!, 'easy', Math.random), at: performance.now(), stale, shared: both, resent: false, seen: new Set(),
            };
            this.last = this.pending;
            this.send(this.pending);
            // Double click: the same action twice in the same instant.
            if (!stale && Math.random() < 0.02) this.send(this.pending);
        }, pause);
    }

    private send({ match, id, seq, action }: Pending) { this.say({ type: 'action', matchId: match, actionId: id, expectedSeq: seq, action }); }

    private answered({ actionId, status, reason }: Extract<ServerMessage, { type: 'result' }>) {
        const { pending, last } = this;
        if (status === 'duplicate') count('duplicates');
        if (last?.id !== actionId || last.stale !== (status === 'rejected')) {
            if (status === 'rejected' && reason === 'stale' && last?.id === actionId && last.shared) count('partner_first');
            else if (status === 'rejected') {
                count('refused_unexpected');
                refusals[reason ?? '?'] = (refusals[reason ?? '?'] ?? 0) + 1;
            } else count('wrong_answers');
        } else if (last.stale) count('stale_refused');
        else if (pending) {
            count('accepted');
            acceptedIds.push(actionId);
            if (measuring && !last.resent) ack.push(performance.now() - last.at);
        }
        this.pending = null;
        this.think();
    }
}

/** Someone with the hall open: receives the list whenever it changes. */
const hall = { messages: 0, bytes: 0, largest: 0, closed: 0, stale_seen: 0 };
class Viewer {
    online = false;
    last: Extract<ServerMessage, { type: 'lobby' }> | null = null;
    private readonly pass: string;
    constructor() {
        const payload = `${randomBytes(16).toString('hex')}.${Math.floor(Date.now() / 1000) + 3600}`;
        this.pass = `${payload}.${createHmac('sha256', process.env.GAMES_INTERNAL_SECRET!).update(`lobby-pass\n${payload}`).digest('hex')}`;
    }
    connect() {
        if (stopping) return;
        const socket = new WebSocket(SERVER, { origin: 'http://bench', perMessageDeflate: false });
        socket.on('open', () => socket.send(JSON.stringify({ type: 'lobby', version: PROTOCOL_VERSION, pass: this.pass } satisfies ClientMessage)));
        socket.on('error', () => undefined);
        socket.on('message', data => {
            const text = String(data);
            const message = JSON.parse(text) as ServerMessage;
            if (message.type !== 'lobby') return;
            this.online = true;
            this.last = message;
            if (message.stale) hall.stale_seen += 1;
            if (measuring) { hall.messages += 1; hall.bytes += text.length; hall.largest = Math.max(hall.largest, text.length); }
        });
        socket.on('close', () => {
            this.online = false;
            if (!stopping) hall.closed += 1;
            setTimeout(() => this.connect(), 500 + Math.random() * 2000);
        });
    }
}
const viewers = rooms.map(() => new Viewer());

const players = rooms.flatMap(id => {
    const table = Array.from({ length: SEATS }, (_, seat) => new Player(id, seat));
    for (const player of table) player.others = table.filter(other => other !== player);
    return table;
});
for (const player of players) {
    void player.connect();
    await sleep(15);
}
for (const viewer of viewers) { viewer.connect(); await sleep(5); }
for (const limit = Date.now() + 60_000; players.some(player => player.room?.match.status !== 'playing'); await sleep(100)) {
    if (Date.now() > limit) throw new Error('Nem todas as mesas começaram.');
}
await sleep(2000);

/** What the server says about itself, as the administration sees it. */
async function server() {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const path = '/internal/stats';
    const answer = await fetch(`http://game-server:8091${path}`, { headers: { [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: sign(process.env.GAMES_INTERNAL_SECRET!, timestamp, 'GET', path, '') } });
    const { agreed: _, present: __, ...numbers } = await answer.json() as Record<string, unknown>;
    return numbers;
}

loop.enable();
loop.reset();
const cpu = process.cpuUsage();
const began = performance.now();
measuring = true;
writeFileSync('/out/started', '');
const drops = setInterval(() => { for (const player of players) if (Math.random() < 0.01) player.drop(); }, 10_000);
await sleep(seconds * 1000);
measuring = false;
clearInterval(drops);
const used = process.cpuUsage(cpu);
const normal = {
    seconds: Math.round((performance.now() - began) / 1000), connections: players.filter(player => player.online).length, viewers: viewers.filter(viewer => viewer.online).length, hall: { ...hall, per_viewer: Math.round(hall.messages / viewers.length * 10) / 10, players: viewers[0]?.last?.players, playing: viewers[0]?.last?.playing }, ...counts,
    ack_ms: summary(ack), others_ms: summary(seen), back_ms: summary(back),
    client_cpu_percent: Math.round((used.user + used.system) / 10 / (performance.now() - began)), client_loop_p99_ms: Math.round(loop.percentile(99) / 1e5) / 10,
};
writeFileSync('/out/measured', '');
const stats = await server();

// Everybody loses the connection in the same instant, as when the proxy of the site restarts.
await sleep(3000);
back = [];
const fallen = players.filter(player => player.online).length;
const fell = performance.now();
for (const player of players) player.fall();
while (players.some(player => !player.online) && performance.now() - fell < 60_000) await sleep(20);
const together = { fallen, all_back_ms: Math.round(performance.now() - fell), still_away: players.filter(player => !player.online).length, back_ms: summary(back) };
writeFileSync('/out/regrouped', '');

// Everybody keeps playing while run.sh stops one service after the other.
back = [];
while (!existsSync('/out/release')) await sleep(200);
await sleep(8000);
const failures = { viewers_away: viewers.filter(viewer => !viewer.online || viewer.last?.stale).length, hall_players: viewers[0]?.last?.players, hall_playing: viewers[0]?.last?.playing, still_away: players.filter(player => !player.online).length, back_ms: summary(back) };
stopping = true;
await sleep(3000);

// What the browsers saw against what the database has, and every current match played again from its record.
const portal = new HttpPortal({ url: PORTAL, secret: process.env.GAMES_INTERNAL_SECRET!, parallel: 1, log: () => undefined, onHealth: () => undefined, onCommit: () => undefined });
let replayed = 0;
const broken: string[] = [];
for (const id of rooms) {
    const data = (await portal.room(id))!;
    const { match } = data;
    if (players.some(player => player.id === id && (player.room?.match.id !== match.id || player.seq !== match.entries.length))) broken.push(`${id}: navegador e banco diferem`);
    try {
        GameTable.replay(gameModule(data.game), {
            recordVersion: 1, game: data.game, moduleVersion: match.module_version!, rules: data.rules, config: data.config, format: data.format, firstSeat: match.first_seat!, seed: match.seed!,
            entries: match.entries.map(entry => ({ seq: entry.seq, seat: entry.seat, actionId: entry.action_id, action: entry.action, events: entry.events })),
        }, opensslRng);
        replayed += 1;
    } catch (error) { broken.push(`${id}: ${String(error)}`); }
}
writeFileSync('/out/accepted.txt', `${acceptedIds.join('\n')}\n`);
writeFileSync('/out/client.json', JSON.stringify({ tables: rooms.length, seats: SEATS, normal, server: stats, together, failures, whole_run: all, refusals, closes, replayed, broken }, null, 1));
process.exit(0);
