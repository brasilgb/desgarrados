/*
 * Messages between the browser and the game server, shared by both sides. The seat always comes from the
 * authenticated connection, never from a message. The server sends whole snapshots: losing one never leaves
 * a wrong screen.
 */
import type { GameEvent, MatchFormat, PlayerView, Seat, Team } from '../core/contracts.ts';
import type { Rejection, TableUpdate } from '../core/table.ts';

export const PROTOCOL_VERSION = 1;

/** Largest message accepted from a browser, in bytes. */
export const MAX_CLIENT_MESSAGE = 2048;

/** Social expressions: fixed texts, with nothing that could pass for a call of the game. */
export const EXPRESSIONS = {
    buenas: 'Buenas, tchê!',
    boaSorte: 'Boa sorte, vivente!',
    bemJogado: 'Bem jogado!',
    masBah: 'Mas bah!',
    barbaridade: 'Barbaridade!',
    triBom: 'Tri legal essa!',
    butias: 'Me caiu os butiá do bolso!',
    teApruma: 'Te apruma, índio velho!',
    naoAfrouxa: 'Não te afrouxa, tchê!',
    mate: 'Vou cevar um mate.',
    jaVolto: 'Só um instante.',
    gracias: 'Gracias pela partida!',
} as const;
export type ExpressionId = keyof typeof EXPRESSIONS;
/** Minimum time between two expressions of the same seat. */
export const EXPRESSION_INTERVAL_MS = 4000;

export type ClientMessage =
    /** First message of every connection: a single-use ticket from the portal, or the key of the last session. */
    | { type: 'auth'; version: number; ticket: string }
    | { type: 'auth'; version: number; resume: string }
    /** First message of a page that only looks at the hall. The pass counts a player account as present. */
    | { type: 'lobby'; version: number; pass: string | null }
    | { type: 'ready'; ready: boolean }
    | { type: 'action'; matchId: string; actionId: string; expectedSeq: number; action: unknown }
    | { type: 'forfeit'; matchId: string }
    | { type: 'rematch'; matchId: string }
    | { type: 'expression'; id: ExpressionId }
    | { type: 'resync' };

export type MatchStatus = 'waiting' | 'playing' | 'finished' | 'abandoned' | 'cancelled';

export type EndReason =
    | 'completed'
    /** The player chose to leave the match. */
    | 'forfeit'
    /** Time ran out repeatedly. */
    | 'inactivity'
    /** The player did not come back in time. */
    | 'disconnected'
    /** Nobody was left at the table: no winner. */
    | 'both_absent'
    /** Cancelled before it started. */
    | 'cancelled'
    | 'expired'
    /** Closed by an administrator: no winner. */
    | 'admin'
    | 'account_removed'
    /** Closed because of a failure of the service: no winner. */
    | 'infrastructure';

export type RoomPlayer = {
    seat: Seat;
    nickname: string;
    kind: 'player' | 'guest';
    online: boolean;
    ready: boolean;
    wantsRematch: boolean;
    /** When the absence becomes a loss, in server time; null while online. */
    returnBy: number | null;
};

export type RoomSnapshot = {
    room: string;
    game: string;
    format: MatchFormat;
    rules: { id: string; version: string };
    config: unknown;
    /** A table of the hall, where a visitor who does not get ready loses the seat. */
    public: boolean;
    /** Until when everybody must be ready, in server time; only at public tables with every seat taken. */
    readyBy: number | null;
    /** Seat only an invited partner may take, at a public table of pairs. */
    kept: number | null;
    /** Only at tables of a championship, where the next game of the pairing takes the place of the rematch. */
    series: { title: string; bestOf: number; /** Per team. */ wins: readonly number[]; /** The pairing is decided. */ over: boolean; suspended: boolean; /** Until when everybody must be ready, in server time. */ readyBy: number | null } | null;
    match: { id: string; number: number; status: MatchStatus; endReason: EndReason | null; winner: Team | null; /** Per team. */ score: readonly number[] | null; /** Who left, when that ended the match. */ left: Seat | null };
    players: RoomPlayer[];
    /** Whose time is running and until when, in server time. `between` is the pause between hands. */
    clock: { seats: readonly Seat[]; deadline: number; kind: 'turn' | 'between'; /** Whole length of this clock, in milliseconds, to draw how much is left. */ total?: number } | null;
    /** The service has a failure: clocks are stopped and actions wait. */
    paused: boolean;
};

/** A public table as anyone sees it in the hall. Nothing from inside the match, nor who the visitors are. */
export type LobbyTable = {
    room: string;
    game: string;
    format: MatchFormat;
    host: string;
    config: unknown;
    seats: number;
    taken: number;
    /** `starting`: no seat is left for who is in the hall, and the match is about to begin. */
    status: 'waiting' | 'starting' | 'playing' | 'ended';
    /** Since when it is in this state (waiting and starting: since it was opened), in server time. */
    since: number;
};

export type LobbySnapshot = {
    /** False when the administration closed the hall. */
    open: boolean;
    /** The portal does not answer: the list may be old. */
    stale: boolean;
    /** Player accounts in the hall or at a public table right now. */
    players: number;
    /** All public matches being played, even the ones that do not fit in the list. */
    playing: number;
    tables: LobbyTable[];
};

export type NoticeCode = 'disabled' | 'expired' | 'closed' | 'player_removed' | 'suspended';

export type ServerMessage<View extends PlayerView = PlayerView, Event extends GameEvent = GameEvent> =
    /** `reconnectMs`: how long the seat is kept for someone who loses the connection. */
    | { type: 'welcome'; seat: Seat; resume: string | null; reconnectMs?: number }
    | { type: 'state'; /** Seat of who receives it; it may change before the match. */ seat: Seat; now: number; room: RoomSnapshot; table: TableUpdate<View, Event> | null }
    | { type: 'result'; actionId: string; status: 'accepted' | 'duplicate' | 'rejected'; reason?: Rejection; seq: number }
    | { type: 'expression'; seat: Seat; id: ExpressionId }
    /** A request that could not be done (start or rematch). */
    | { type: 'notice'; code: NoticeCode }
    | ({ type: 'lobby'; now: number } & LobbySnapshot)
    | { type: 'heartbeat'; now: number };

/** How often the server sends `heartbeat`; a client that hears nothing for three of them reconnects. */
export const HEARTBEAT_MS = 10_000;

/** Reasons the server gives when it closes a connection. */
export const CLOSE = {
    /** Malformed or unexpected message. */
    protocol: 4000,
    /** The same seat connected from another tab or device. */
    replaced: 4001,
    /** Ticket or session refused: ask the portal for a new ticket. */
    unauthorized: 4003,
    tooFast: 4008,
    /** The room no longer exists. */
    closed: 4010,
    /** The seat of this visitor was freed before the match started. */
    released: 4011,
    /** Temporary problem: try again. */
    unavailable: 4013,
} as const;
