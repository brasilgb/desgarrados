/*
 * Truco Gaúcho rules engine (1 × 1). Pure and deterministic: `apply(state, action, rng)` validates the
 * intention against `legalActions` and returns a new state plus the events it produced; randomness is
 * used only to deal, through the injected `rng`. No React, no DOM, no storage: the same module runs
 * in the browser and in Node.js.
 *
 * State machine (phase → actions → phase):
 *   playing    → canto round first: envido/real/falta | flor | passo | ir ao baralho (mão, then pé)
 *                then: play | truco/retruco/vale-quatro | envido/real/falta | flor | ir ao baralho
 *   responding → quero | não quero | raise | envido/flor first ("o envido está primeiro")
 *   handOver   → nextHand → playing
 *   matchOver  → (nothing; start a new match)
 */
import { defaultRng, shuffle, type Rng } from '../../core/random.ts';
import { GameRuleError } from '../../core/contracts.ts';
import { clone } from '../../core/runtime.ts';
import { DECK, envidoPoints, envidoTiebreak, florPoints, hasFlor, strength } from './cards.ts';
import type {
    CardId, EnvidoCall, HandState, PlayerAction, PlayerView, Seat, TrickResult, TrucoAction, TrucoCall, TrucoConfig, TrucoEvent, TrucoState,
} from './types.ts';

export class TrucoError extends GameRuleError {}

export const DEFAULT_CONFIG: TrucoConfig = { target: 12, flor: true };

/** Hand value by accepted truco level. */
export const HAND_VALUES = [1, 2, 3, 4] as const;
export const TRUCO_CALLS: readonly TrucoCall[] = ['truco', 'retruco', 'valeQuatro'];
const ENVIDO_VALUES: Record<Exclude<EnvidoCall, 'faltaEnvido'>, number> = { envido: 2, realEnvido: 3 };
export const FLOR_POINTS = 3;

export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
export const sameAction = (a: TrucoAction, b: TrucoAction) => a.type === b.type && (a.type !== 'play' || (b.type === 'play' && a.card === b.card));

/* ---------- Dealing ---------- */

function deal(number: number, mao: Seat, rng: Rng): HandState {
    const deck = shuffle(DECK, rng);
    const hands: [CardId[], CardId[]] = [[], []];
    for (let i = 0; i < 6; i += 1) hands[i % 2 === 0 ? mao : other(mao)].push(deck[i]);
    return {
        number, mao, dealt: [[...hands[0]], [...hands[1]]], hands, tricks: [[null, null]], results: [], leader: mao,
        trucoLevel: 0, raiseRight: null, envidoDone: false, canto: mao, florDone: [false, false], suspended: null, winner: null,
    };
}

export function newMatch(config: TrucoConfig = DEFAULT_CONFIG, rng: Rng = defaultRng, firstMao: Seat = 0): TrucoState {
    return {
        version: 1, config: { ...config }, score: [0, 0], phase: 'playing', turn: firstMao, pending: null,
        hand: deal(1, firstMao, rng), log: [{ type: 'dealt', hand: 1, mao: firstMao }], matchWinner: null,
    };
}

/* ---------- Tricks ---------- */

/** Stronger card wins; equal strength is a tie ("parda"). */
export function trickResult(cards: [CardId, CardId]): TrickResult {
    const diff = strength(cards[0]) - strength(cards[1]);
    return diff === 0 ? 'parda' : diff > 0 ? 0 : 1;
}

/**
 * Winner of the hand from the trick results so far, or null if it goes on. Two tricks win. With a tie,
 * the first trick won by someone decides ("a primeira vale dobrado"); three ties: the mão wins.
 */
export function handWinner(results: readonly TrickResult[], mao: Seat): Seat | null {
    for (const seat of [0, 1] as Seat[]) if (results.filter(result => result === seat).length >= 2) return seat;
    const decided = results.find((result): result is Seat => result !== 'parda');
    if (results.includes('parda') && decided !== undefined) return decided;
    if (results.length === 3) return decided ?? mao;
    return null;
}

/* ---------- Availability ---------- */

const inFirstTrickBeforePlaying = (hand: HandState, seat: Seat) => hand.tricks.length === 1 && hand.tricks[0][seat] === null;
/** No card has been played in the hand yet. */
const beforeFirstCard = (hand: HandState) => hand.tricks.length === 1 && hand.tricks[0][0] === null && hand.tricks[0][1] === null;

export function canSingFlor(state: TrucoState, seat: Seat): boolean {
    const { hand, config } = state;
    return config.flor && !hand.florDone[seat] && hasFlor(hand.dealt[seat]) && inFirstTrickBeforePlaying(hand, seat);
}

/**
 * Envido: before the first card of the hand (MTG 2024; afterwards only as a raise), no truco accepted yet;
 * whoever holds a flor sings it instead. The pé gets its chance in the canto round or answering a truco.
 */
export function canCallEnvido(state: TrucoState, seat: Seat): boolean {
    const { hand, config } = state;
    return !hand.envidoDone && hand.trucoLevel === 0 && beforeFirstCard(hand) && !(config.flor && hasFlor(hand.dealt[seat]));
}

/** Raises allowed after an envido chain: envido at most twice, then real envido, then falta envido. */
export function envidoRaises(chain: readonly EnvidoCall[]): EnvidoCall[] {
    if (chain.includes('faltaEnvido')) return [];
    if (chain.includes('realEnvido')) return ['faltaEnvido'];
    return chain.length >= 2 ? ['realEnvido', 'faltaEnvido'] : ['envido', 'realEnvido', 'faltaEnvido'];
}

const nextTrucoCall = (hand: HandState): TrucoCall | null => (hand.trucoLevel < 3 ? TRUCO_CALLS[hand.trucoLevel] : null);

export function legalActions(state: TrucoState, seat: Seat): TrucoAction[] {
    const { phase, hand, pending } = state;
    if (phase === 'matchOver') return [];
    if (phase === 'handOver') return [{ type: 'nextHand' }];

    if (phase === 'responding' && pending) {
        if (seat !== other(pending.caller)) return [];
        if (pending.kind === 'flor') return [{ type: 'flor' }, { type: 'naoQuero' }];
        const actions: TrucoAction[] = [{ type: 'quero' }, { type: 'naoQuero' }];
        if (pending.kind === 'truco') {
            const level = TRUCO_CALLS.indexOf(pending.call) + 1;
            if (level < 3) actions.push({ type: TRUCO_CALLS[level] });
            if (canCallEnvido(state, seat)) actions.push({ type: 'envido' }, { type: 'realEnvido' }, { type: 'faltaEnvido' });
        } else {
            for (const raise of envidoRaises(pending.chain)) actions.push({ type: raise });
        }
        if (canSingFlor(state, seat)) actions.push({ type: 'flor' });
        return actions;
    }

    if (phase !== 'playing' || state.turn !== seat) return [];
    if (hand.canto !== null) {
        // Canto round: sing (envido or flor), pass, or give up the hand; no cards and no truco yet.
        const cantos: TrucoAction[] = [];
        if (canCallEnvido(state, seat)) cantos.push({ type: 'envido' }, { type: 'realEnvido' }, { type: 'faltaEnvido' });
        if (canSingFlor(state, seat)) cantos.push({ type: 'flor' });
        cantos.push({ type: 'passo' }, { type: 'irAoBaralho' });
        return cantos;
    }
    const actions: TrucoAction[] = hand.hands[seat].map(card => ({ type: 'play', card }));
    const call = nextTrucoCall(hand);
    if (call && (hand.raiseRight === null || hand.raiseRight === seat)) actions.push({ type: call });
    if (canCallEnvido(state, seat)) actions.push({ type: 'envido' }, { type: 'realEnvido' }, { type: 'faltaEnvido' });
    if (canSingFlor(state, seat)) actions.push({ type: 'flor' });
    actions.push({ type: 'irAoBaralho' });
    return actions;
}

export const isLegal = (state: TrucoState, { seat, action }: PlayerAction) => legalActions(state, seat).some(item => sameAction(item, action));

/** Who must act now: the responder during a bet, otherwise the player on turn (null when the hand or match is over). */
export function actingSeat(state: TrucoState): Seat | null {
    if (state.phase === 'responding' && state.pending) return other(state.pending.caller);
    return state.phase === 'playing' ? state.turn : null;
}

/** Points the leader still needs to close the match: the value of an accepted falta envido. */
export const faltaValue = (state: Pick<TrucoState, 'config' | 'score'>) => state.config.target - Math.max(...state.score);

/** Points a refused envido gives the caller: 1 for a single call, otherwise what was already accepted. */
export function refusedEnvidoValue(chain: readonly EnvidoCall[]): number {
    if (chain.length === 1) return 1;
    return chain.slice(0, -1).reduce((sum, call) => sum + (call === 'faltaEnvido' ? 0 : ENVIDO_VALUES[call]), 0);
}

export function acceptedEnvidoValue(state: Pick<TrucoState, 'config' | 'score'>, chain: readonly EnvidoCall[]): number {
    if (chain.includes('faltaEnvido')) return faltaValue(state);
    return chain.reduce((sum, call) => sum + (call === 'faltaEnvido' ? 0 : ENVIDO_VALUES[call]), 0);
}

/**
 * What going to the deck gives the opponent. Normally the current value of the hand. Passing the cards
 * without having played a card or said anything in the hand ("passar as cartas", MTG 2024, art. 23, VIII a)
 * gives two tentos, one for the envido and one for the truco, or four (three for the flor and one for the truco)
 * if the opponent holds a flor that was not scored yet.
 */
export function foldValue(state: TrucoState, seat: Seat): number {
    const { hand, config } = state;
    const value = HAND_VALUES[hand.trucoLevel];
    const spoke = state.log.some(event => (event.type === 'called' || event.type === 'answered' || event.type === 'played') && event.seat === seat);
    if (spoke || hand.tricks[0][seat] !== null) return value;
    const opponent = other(seat);
    const florPending = config.flor && hasFlor(hand.dealt[opponent]) && !hand.florDone[opponent];
    if (florPending) return value + FLOR_POINTS;
    return hand.envidoDone ? value : value + 1;
}

/* ---------- Transitions ---------- */

/** Closes the canto round: the mão (leader of the first trick) plays first. */
function endCanto(state: TrucoState) {
    if (state.hand.canto === null) return;
    state.hand.canto = null;
    state.turn = state.hand.leader;
}

type Draft = { state: TrucoState; events: TrucoEvent[] };

function emit(draft: Draft, event: TrucoEvent) {
    draft.events.push(event);
    draft.state.log.push(event);
}

/**
 * Adds points and closes the match when the target is reached; returns true if it ended. The score stops at the
 * target: no one takes more tentos than they need to finish (MTG 2024). The event keeps the full amount won.
 */
function score(draft: Draft, seat: Seat, amount: number): boolean {
    const { state } = draft;
    state.score[seat] = Math.min(state.config.target, state.score[seat] + amount);
    if (state.score[seat] < state.config.target) return false;
    state.phase = 'matchOver';
    state.pending = null;
    state.hand.suspended = null;
    state.matchWinner = seat;
    emit(draft, { type: 'match', winner: seat });
    return true;
}

function finishHand(draft: Draft, winner: Seat, amount: number) {
    const { state } = draft;
    state.hand.winner = winner;
    state.pending = null;
    state.hand.suspended = null;
    emit(draft, { type: 'hand', winner, amount });
    if (!score(draft, winner, amount)) state.phase = 'handOver';
}

/** After an envido or flor is settled, a truco waiting for its answer comes back. */
function resume(draft: Draft) {
    const { state } = draft;
    if (state.phase === 'matchOver') return;
    state.pending = state.hand.suspended;
    state.hand.suspended = null;
    state.phase = state.pending ? 'responding' : 'playing';
}

function settleEnvido(draft: Draft, chain: EnvidoCall[]) {
    const { state } = draft;
    const { hand } = state;
    const mao = hand.mao;
    const pe = other(mao);
    const points = [envidoPoints(hand.dealt[0]), envidoPoints(hand.dealt[1])];
    // Equal counts: only-figure hands compare rei > cavalo > sota; otherwise the mão wins.
    const beats = points[pe] > points[mao] || (points[pe] === points[mao] && envidoTiebreak(hand.dealt[pe]) > envidoTiebreak(hand.dealt[mao]));
    const winner = beats ? pe : mao;
    // The mão shows first; the pé only shows a winning score ("são boas" otherwise).
    const shown: [number | null, number | null] = [null, null];
    shown[mao] = points[mao];
    if (winner === pe) shown[pe] = points[pe];
    const amount = acceptedEnvidoValue(state, chain);
    hand.envidoDone = true;
    emit(draft, { type: 'envido', winner, amount, points: shown });
    score(draft, winner, amount);
}

function settleFlorDuel(draft: Draft) {
    const { hand } = draft.state;
    const points: [number, number] = [florPoints(hand.dealt[0]), florPoints(hand.dealt[1])];
    const winner = points[0] === points[1] ? hand.mao : points[0] > points[1] ? 0 : 1;
    hand.florDone = [true, true];
    emit(draft, { type: 'flor', winner, amount: FLOR_POINTS * 2, points });
    score(draft, winner, FLOR_POINTS * 2);
}

function play(draft: Draft, seat: Seat, card: CardId) {
    const { state } = draft;
    const { hand } = state;
    const index = hand.tricks.length - 1;
    // A flor not sung before the first card is lost.
    if (index === 0) hand.florDone[seat] = true;
    hand.hands[seat] = hand.hands[seat].filter(item => item !== card);
    hand.tricks[index][seat] = card;
    emit(draft, { type: 'played', seat, card, trick: index });

    const [a, b] = hand.tricks[index];
    if (a === null || b === null) {
        state.turn = other(seat);
        return;
    }
    const result = trickResult([a, b]);
    hand.results.push(result);
    emit(draft, { type: 'trick', trick: index, result });
    const winner = handWinner(hand.results, hand.mao);
    if (winner !== null) {
        finishHand(draft, winner, HAND_VALUES[hand.trucoLevel]);
        return;
    }
    hand.tricks.push([null, null]);
    hand.leader = result === 'parda' ? hand.mao : result;
    state.turn = hand.leader;
}

function singFlor(draft: Draft, seat: Seat) {
    const { state } = draft;
    const { hand, pending } = state;
    if (pending?.kind === 'flor') {
        emit(draft, { type: 'called', seat, call: 'flor' });
        state.pending = null;
        settleFlorDuel(draft);
        resume(draft);
        return;
    }
    hand.florDone[seat] = true;
    hand.envidoDone = true; // a flor cancels the envido of the hand
    emit(draft, { type: 'called', seat, call: 'flor' });
    if (pending?.kind === 'truco') hand.suspended = pending;
    state.pending = null;
    const opponent = other(seat);
    if (canSingFlor(state, opponent)) {
        state.pending = { kind: 'flor', caller: seat };
        state.phase = 'responding';
        return;
    }
    emit(draft, { type: 'flor', winner: seat, amount: FLOR_POINTS, points: null });
    if (!score(draft, seat, FLOR_POINTS)) resume(draft);
}

/**
 * Applies one intention. Throws TrucoError for anything outside `legalActions` (wrong turn, a card the
 * player does not hold, a bet out of order…), leaving the given state untouched.
 */
export function apply(current: TrucoState, input: PlayerAction, rng: Rng = defaultRng): { state: TrucoState; events: TrucoEvent[] } {
    if (!isLegal(current, input)) throw new TrucoError(`Ação não permitida: ${input.action.type}.`);
    const draft: Draft = { state: clone(current), events: [] };
    const { state } = draft;
    const { seat, action } = input;
    const pending = state.pending;

    switch (action.type) {
        case 'play':
            play(draft, seat, action.card);
            break;
        case 'truco':
        case 'retruco':
        case 'valeQuatro':
            // Raising while answering accepts the bet on the table.
            if (pending?.kind === 'truco') state.hand.trucoLevel = (TRUCO_CALLS.indexOf(pending.call) + 1) as 1 | 2;
            state.pending = { kind: 'truco', caller: seat, call: action.type };
            state.phase = 'responding';
            emit(draft, { type: 'called', seat, call: action.type });
            break;
        case 'envido':
        case 'realEnvido':
        case 'faltaEnvido':
            endCanto(state);
            if (pending?.kind === 'envido') {
                state.pending = { kind: 'envido', caller: seat, chain: [...pending.chain, action.type] };
            } else {
                if (pending?.kind === 'truco') state.hand.suspended = pending;
                state.pending = { kind: 'envido', caller: seat, chain: [action.type] };
            }
            state.phase = 'responding';
            emit(draft, { type: 'called', seat, call: action.type });
            break;
        case 'flor':
            endCanto(state);
            singFlor(draft, seat);
            break;
        case 'passo':
            emit(draft, { type: 'passed', seat });
            if (seat === state.hand.mao) {
                state.hand.canto = other(seat);
                state.turn = other(seat);
            } else {
                endCanto(state);
            }
            break;
        case 'quero':
            emit(draft, { type: 'answered', seat, answer: 'quero' });
            state.pending = null;
            if (pending?.kind === 'truco') {
                state.hand.trucoLevel = (TRUCO_CALLS.indexOf(pending.call) + 1) as 1 | 2 | 3;
                state.hand.raiseRight = seat;
                state.phase = 'playing';
            } else if (pending?.kind === 'envido') {
                settleEnvido(draft, pending.chain);
                resume(draft);
            }
            break;
        case 'naoQuero':
            emit(draft, { type: 'answered', seat, answer: 'naoQuero' });
            state.pending = null;
            if (pending?.kind === 'truco') {
                finishHand(draft, pending.caller, HAND_VALUES[state.hand.trucoLevel]);
            } else if (pending?.kind === 'envido') {
                state.hand.envidoDone = true;
                const amount = refusedEnvidoValue(pending.chain);
                emit(draft, { type: 'envido', winner: pending.caller, amount, points: null });
                if (!score(draft, pending.caller, amount)) resume(draft);
            } else if (pending?.kind === 'flor') {
                // "Com flor me achico": the opponent's flor plus one point for giving up.
                state.hand.florDone = [true, true];
                emit(draft, { type: 'flor', winner: pending.caller, amount: FLOR_POINTS + 1, points: null });
                if (!score(draft, pending.caller, FLOR_POINTS + 1)) resume(draft);
            }
            break;
        case 'irAoBaralho':
            emit(draft, { type: 'fold', seat });
            finishHand(draft, other(seat), foldValue(current, seat));
            break;
        case 'nextHand': {
            const mao = other(state.hand.mao);
            state.hand = deal(state.hand.number + 1, mao, rng);
            state.turn = mao;
            state.phase = 'playing';
            state.pending = null;
            state.log = [];
            emit(draft, { type: 'dealt', hand: state.hand.number, mao });
            break;
        }
    }
    return draft;
}

/* ---------- Views ---------- */

/**
 * The state as one seat may see it: own cards, table, score and history; the opponent's hand only as a count.
 * Against the computer, the cards it did not play are shown when the hand is over (`revealAfterHand`).
 */
export function viewFor(state: TrucoState, seat: Seat, { revealAfterHand = true } = {}): PlayerView {
    const { hand } = state;
    const opponent = other(seat);
    const reveal = revealAfterHand && (state.phase === 'handOver' || state.phase === 'matchOver');
    return clone({
        seat, config: state.config, score: state.score, phase: state.phase, turn: state.turn, pending: state.pending,
        myCards: hand.hands[seat], myDealt: hand.dealt[seat], opponentCardCount: hand.hands[opponent].length,
        opponentReveal: reveal ? hand.hands[opponent] : null, mao: hand.mao, handNumber: hand.number,
        tricks: hand.tricks, results: hand.results, leader: hand.leader, trucoLevel: hand.trucoLevel, raiseRight: hand.raiseRight,
        envidoDone: hand.envidoDone, canto: hand.canto, florDone: hand.florDone, suspended: hand.suspended, handWinner: hand.winner,
        matchWinner: state.matchWinner, log: state.log, legal: legalActions(state, seat),
    });
}

/** Hand value now, counting a truco that is on the table but not yet answered as not accepted. */
export const handValue = (state: Pick<TrucoState, 'hand'> | PlayerView) => HAND_VALUES['hand' in state ? state.hand.trucoLevel : state.trucoLevel];

