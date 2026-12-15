/*
 * Typed contracts of the Truco Gaúcho engine. Everything here is plain JSON (no classes, no functions),
 * so the same shapes can be stored in localStorage today and sent by an authoritative
 * server later. See docs/truco-gaucho.md for the adopted rules and docs/plataforma-jogos.md for the platform.
 */

export type Suit = 'espadas' | 'paus' | 'copas' | 'ouros';
/** Spanish deck without 8, 9 and jokers: 1–7 and the figures 10 (sota), 11 (cavalo) and 12 (rei). */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;
export type Card = { rank: Rank; suit: Suit };
/** Compact card id, e.g. "1-espadas". */
export type CardId = `${Rank}-${Suit}`;

export type Seat = 0 | 1;
export type Difficulty = 'easy' | 'medium' | 'hard';

export type TrucoConfig = {
    /** Match length: 12 or 24 points ("tentos"). */
    target: 12 | 24;
    /** Flor (three cards of one suit) worth 3 points; when off, a flor counts only for envido. */
    flor: boolean;
};

export type TrucoCall = 'truco' | 'retruco' | 'valeQuatro';
export type EnvidoCall = 'envido' | 'realEnvido' | 'faltaEnvido';

/** Intentions a player can send. The engine validates every one of them against `legalActions`. */
export type TrucoAction =
    | { type: 'play'; card: CardId }
    | { type: TrucoCall }
    | { type: EnvidoCall }
    | { type: 'flor' }
    | { type: 'quero' }
    | { type: 'naoQuero' }
    | { type: 'irAoBaralho' }
    /** "Passo": nothing to sing in the canto round. */
    | { type: 'passo' }
    | { type: 'nextHand' };

export type ActionType = TrucoAction['type'];
export type PlayerAction = { seat: Seat; action: TrucoAction };

/** A bet waiting for an answer from the opponent of `caller`. */
export type PendingBet =
    | { kind: 'truco'; caller: Seat; call: TrucoCall }
    | { kind: 'envido'; caller: Seat; chain: EnvidoCall[] }
    | { kind: 'flor'; caller: Seat };

export type TrickResult = Seat | 'parda';

export type Phase = 'playing' | 'responding' | 'handOver' | 'matchOver';

export type HandState = {
    number: number;
    /** Plays first in the first trick and wins ties; alternates every hand. */
    mao: Seat;
    /** The three cards each player received (used for envido and flor points). */
    dealt: [CardId[], CardId[]];
    /** Cards still held. */
    hands: [CardId[], CardId[]];
    /** One entry per trick: the card of each seat (null while not played). */
    tricks: Array<[CardId | null, CardId | null]>;
    results: TrickResult[];
    /** Who leads the current trick. */
    leader: Seat;
    /** Accepted truco level: 0 = nothing called (hand worth 1), 1 = truco (2), 2 = retruco (3), 3 = vale-quatro (4). */
    trucoLevel: 0 | 1 | 2 | 3;
    /** Only the player who accepted the last raise may raise again; null = anyone. */
    raiseRight: Seat | null;
    envidoDone: boolean;
    /**
     * Canto round before the first card (MTG 2024: the first envido comes before the first card is played):
     * the mão sings or passes, then the pé. The seat still to decide, or null once the round is over.
     */
    canto: Seat | null;
    /** Flor already sung (or the right lost) per seat. */
    florDone: [boolean, boolean];
    /** A truco waiting for its answer while an envido/flor is settled first ("o envido está primeiro"). */
    suspended: PendingBet | null;
    winner: Seat | null;
};

export type TrucoState = {
    version: 1;
    config: TrucoConfig;
    score: [number, number];
    phase: Phase;
    /** Whose move it is in `playing`; during `responding` the answer comes from the opponent of the caller. */
    turn: Seat;
    pending: PendingBet | null;
    hand: HandState;
    /** Events of the current hand, in order (history panel, bot memory, replay). */
    log: TrucoEvent[];
    matchWinner: Seat | null;
};

export type TrucoEvent =
    | { type: 'dealt'; hand: number; mao: Seat }
    | { type: 'played'; seat: Seat; card: CardId; trick: number }
    | { type: 'called'; seat: Seat; call: TrucoCall | EnvidoCall | 'flor' }
    | { type: 'answered'; seat: Seat; answer: 'quero' | 'naoQuero' }
    | { type: 'trick'; trick: number; result: TrickResult }
    /** `points` holds what each player showed: the loser may stay quiet ("são boas"), shown as null. */
    | { type: 'envido'; winner: Seat; amount: number; points: [number | null, number | null] | null }
    | { type: 'flor'; winner: Seat; amount: number; points: [number | null, number | null] | null }
    | { type: 'fold'; seat: Seat }
    | { type: 'passed'; seat: Seat }
    | { type: 'hand'; winner: Seat; amount: number }
    | { type: 'match'; winner: Seat };

/** What one seat is allowed to see: never the opponent's hidden cards. */
export type PlayerView = {
    seat: Seat;
    config: TrucoConfig;
    score: [number, number];
    phase: Phase;
    turn: Seat;
    pending: PendingBet | null;
    myCards: CardId[];
    /** The three cards this seat received, for its own envido/flor count. */
    myDealt: CardId[];
    opponentCardCount: number;
    /** Opponent cards left when the hand is over; always null at authoritative tables. */
    opponentReveal: CardId[] | null;
    mao: Seat;
    handNumber: number;
    tricks: Array<[CardId | null, CardId | null]>;
    results: TrickResult[];
    leader: Seat;
    trucoLevel: 0 | 1 | 2 | 3;
    raiseRight: Seat | null;
    envidoDone: boolean;
    /** Seat still to sing or pass in the canto round (null when it is over). */
    canto: Seat | null;
    florDone: [boolean, boolean];
    suspended: PendingBet | null;
    handWinner: Seat | null;
    matchWinner: Seat | null;
    log: TrucoEvent[];
    legal: TrucoAction[];
};
