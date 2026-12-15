/*
 * Messages between the browser and the game server, shared by both sides. The seat always comes from the
 * authenticated connection, never from a message. The server sends whole snapshots: losing one never leaves
 * a wrong screen.
 */
import type { GameEvent, MatchFormat, PlayerView, Seat } from '../core/contracts.ts';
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
    match: { id: string; number: number; status: MatchStatus; endReason: EndReason | null; winner: Seat | null; score: readonly number[] | null };
    players: RoomPlayer[];
    /** Whose time is running and until when, in server time. `between` is the pause between hands. */
    clock: { seats: readonly Seat[]; deadline: number; kind: 'turn' | 'between'; /** Whole length of this clock, in milliseconds, to draw how much is left. */ total?: number } | null;
    /** The service has a failure: clocks are stopped and actions wait. */
    paused: boolean;
};

export type NoticeCode = 'disabled' | 'expired' | 'closed' | 'player_removed';

export type ServerMessage<View extends PlayerView = PlayerView, Event extends GameEvent = GameEvent> =
    /** `reconnectMs`: how long the seat is kept for someone who loses the connection. */
    | { type: 'welcome'; seat: Seat; resume: string | null; reconnectMs?: number }
    | { type: 'state'; now: number; room: RoomSnapshot; table: TableUpdate<View, Event> | null }
    | { type: 'result'; actionId: string; status: 'accepted' | 'duplicate' | 'rejected'; reason?: Rejection; seq: number }
    | { type: 'expression'; seat: Seat; id: ExpressionId }
    /** A request that could not be done (start or rematch). */
    | { type: 'notice'; code: NoticeCode }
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
    /** Temporary problem: try again. */
    unavailable: 4013,
} as const;
