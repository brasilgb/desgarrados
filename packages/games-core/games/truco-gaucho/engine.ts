/*
 * Truco Gaúcho rules engine, 1×1 and 2×2 (pairs). Pure and deterministic: `apply(state, action, rng)` validates the
 * intention against `legalActions` and returns a new state plus the events it produced; randomness is
 * used only to deal, through the injected `rng`. No React, no DOM, no storage: the same module runs
 * in the browser and in Node.js.
 *
 * State machine (phase → actions → phase):
 *   playing    → canto round first: envido/real/falta | flor | passo | ir ao baralho (from the mão to the pé)
 *                then: play | truco/retruco/vale-quatro | envido/real/falta | flor | ir ao baralho
 *   responding → quero | não quero | raise | envido/flor first ("o envido está primeiro")
 *   handOver   → nextHand → playing
 *   matchOver  → (nothing; start a new match)
 *
 * Seats act, teams score. In 1×1 each seat is its own team with the same number, so both formats share every
 * rule below. What only exists in 2×2 (docs/truco-gaucho.md, section 4): either partner answers for the pair,
 * a seat may go to the deck and leave the partner playing, and every flor of the table counts.
 */
import { defaultRng, shuffle, type Rng } from '../../core/random.ts';
import { GameRuleError } from '../../core/contracts.ts';
import { clone } from '../../core/runtime.ts';
import { DECK, envidoPoints, envidoTiebreak, florPoints, hasFlor, strength } from './cards.ts';
import type {
    CardId, EnvidoCall, HandState, PlayerAction, PlayerView, Seat, Team, Trick, TrickResult, TrucoAction, TrucoCall, TrucoConfig, TrucoEvent, TrucoFormat, TrucoState,
} from './types.ts';

export class TrucoError extends GameRuleError {}

export const DEFAULT_CONFIG: TrucoConfig = { target: 12, flor: true };

/** Hand value by accepted truco level. */
export const HAND_VALUES = [1, 2, 3, 4] as const;
export const TRUCO_CALLS: readonly TrucoCall[] = ['truco', 'retruco', 'valeQuatro'];
const ENVIDO_VALUES: Record<Exclude<EnvidoCall, 'faltaEnvido'>, number> = { envido: 2, realEnvido: 3 };
export const FLOR_POINTS = 3;

export const SEATS: Readonly<Record<TrucoFormat, number>> = { individual: 2, duplas: 4 };
export const teamOf = (seat: Seat): Team => (seat % 2) as Team;
/** The other team; in 1×1, also the other seat. */
export const other = (team: Seat): Team => (team % 2 === 0 ? 1 : 0);
const sameTeam = (a: Seat, b: Seat) => teamOf(a) === teamOf(b);
const next = (seat: Seat, seats: number, steps = 1) => ((seat + steps) % seats) as Seat;
/** Every seat, starting at `first` and going to the right. */
const around = (first: Seat, seats: number): Seat[] => Array.from({ length: seats }, (_, i) => next(first, seats, i));
export const sameAction = (a: TrucoAction, b: TrucoAction) => a.type === b.type && (a.type !== 'play' || (b.type === 'play' && a.card === b.card));

/* ---------- Dealing ---------- */

function deal(number: number, mao: Seat, seats: number, rng: Rng): HandState {
    const deck = shuffle(DECK, rng);
    const hands: CardId[][] = Array.from({ length: seats }, () => []);
    for (let i = 0; i < seats * 3; i += 1) hands[next(mao, seats, i)].push(deck[i]);
    return {
        number, mao, dealt: hands.map(cards => [...cards]), hands, tricks: [hands.map(() => null)], results: [], folded: hands.map(() => false), leader: mao,
        trucoLevel: 0, raiseRight: null, envidoDone: false, canto: mao, florDone: hands.map(() => false), suspended: null, winner: null,
    };
}

export function newMatch(config: TrucoConfig = DEFAULT_CONFIG, rng: Rng = defaultRng, firstMao: Seat = 0, format: TrucoFormat = 'individual'): TrucoState {
    return {
        version: 1, format, config: { ...config }, score: [0, 0], phase: 'playing', turn: firstMao, pending: null,
        hand: deal(1, firstMao, SEATS[format], rng), log: [{ type: 'dealt', hand: 1, mao: firstMao }], matchWinner: null,
    };
}

/* ---------- Tricks ---------- */

/** Seats whose card is the strongest of the trick. */
export function strongest(trick: Trick): Seat[] {
    const best = Math.max(...trick.map(card => (card ? strength(card) : 0)));
    return trick.flatMap((card, seat) => (card && strength(card) === best ? [seat as Seat] : []));
}

/** The team of the strongest card wins; equal strength between the teams is a tie ("parda"). */
export function trickResult(trick: Trick): TrickResult {
    const teams = new Set(strongest(trick).map(teamOf));
    return teams.size === 1 ? [...teams][0] : 'parda';
}

/**
 * Winner of the hand from the trick results so far, or null if it goes on. Two tricks win. With a tie,
 * the first trick won by someone decides ("a primeira vale dobrado"); three ties: the mão wins.
 */
export function handWinner(results: readonly TrickResult[], mao: Seat): Team | null {
    for (const team of [0, 1] as const) if (results.filter(result => result === team).length >= 2) return team;
    const decided = results.find((result): result is Team => result !== 'parda');
    if (results.includes('parda') && decided !== undefined) return decided;
    if (results.length === 3) return decided ?? teamOf(mao);
    return null;
}

/* ---------- Availability ---------- */

const inFirstTrickBeforePlaying = (hand: HandState, seat: Seat) => hand.tricks.length === 1 && hand.tricks[0][seat] === null;
/** No card has been played in the hand yet. */
const beforeFirstCard = (hand: HandState) => hand.tricks.length === 1 && hand.tricks[0].every(card => card === null);

export function canSingFlor(state: TrucoState, seat: Seat): boolean {
    const { hand, config } = state;
    return config.flor && !hand.folded[seat] && !hand.florDone[seat] && hasFlor(hand.dealt[seat]) && inFirstTrickBeforePlaying(hand, seat);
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

/** Who may answer the bet on the table, from the right of who made it: a flor only whoever holds another one. */
export function responders(state: TrucoState): Seat[] {
    const { hand, pending } = state;
    if (!pending) return [];
    return around(pending.caller, hand.hands.length).filter(seat => !sameTeam(seat, pending.caller) && !hand.folded[seat] && (pending.kind !== 'flor' || canSingFlor(state, seat)));
}

const nextTrucoCall = (hand: HandState): TrucoCall | null => (hand.trucoLevel < 3 ? TRUCO_CALLS[hand.trucoLevel] : null);

export function legalActions(state: TrucoState, seat: Seat): TrucoAction[] {
    const { phase, hand, pending } = state;
    if (phase === 'matchOver') return [];
    if (phase === 'handOver') return [{ type: 'nextHand' }];

    if (phase === 'responding' && pending) {
        if (!responders(state).includes(seat)) return [];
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
    if (call && (hand.raiseRight === null || hand.raiseRight === teamOf(seat))) actions.push({ type: call });
    if (canCallEnvido(state, seat)) actions.push({ type: 'envido' }, { type: 'realEnvido' }, { type: 'faltaEnvido' });
    if (canSingFlor(state, seat)) actions.push({ type: 'flor' });
    actions.push({ type: 'irAoBaralho' });
    return actions;
}

export const isLegal = (state: TrucoState, { seat, action }: PlayerAction) => legalActions(state, seat).some(item => sameAction(item, action));

/** Who may act now: either partner during a bet, otherwise the player on turn (nobody when the hand or match is over). */
export function actingSeats(state: TrucoState): Seat[] {
    if (state.phase === 'responding') return responders(state);
    return state.phase === 'playing' ? [state.turn] : [];
}

/** The first of them, or null. */
export const actingSeat = (state: TrucoState): Seat | null => actingSeats(state)[0] ?? null;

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
 * In 2×2 it counts when the second partner leaves: what either of them did counts, and each flor of the winners gives three.
 */
export function foldValue(state: TrucoState, seat: Seat): number {
    const { hand, config } = state;
    const value = HAND_VALUES[hand.trucoLevel];
    const spoke = state.log.some(event => (event.type === 'called' || event.type === 'answered' || event.type === 'played') && sameTeam(event.seat, seat));
    if (spoke) return value;
    const flores = hand.dealt.filter((cards, owner) => config.flor && !sameTeam(owner as Seat, seat) && !hand.folded[owner] && !hand.florDone[owner] && hasFlor(cards)).length;
    if (flores > 0) return value + FLOR_POINTS * flores;
    return hand.envidoDone ? value : value + 1;
}

/* ---------- Transitions ---------- */

/** The first seat from `seat` on that is still in the hand. */
const active = (hand: HandState, seat: Seat): Seat => around(seat, hand.hands.length).find(item => !hand.folded[item])!;

/** Closes the canto round: the mão (leader of the first trick) plays first, or who follows if the mão left. */
function endCanto(state: TrucoState) {
    if (state.hand.canto === null) return;
    state.hand.canto = null;
    state.hand.leader = active(state.hand, state.hand.leader);
    state.turn = state.hand.leader;
}

/** The canto goes to the next seat still in the hand; after the pé, the cards begin. */
function nextCanto(state: TrucoState, seat: Seat) {
    const { hand } = state;
    const order = around(hand.mao, hand.hands.length);
    const following = order.slice(order.indexOf(seat) + 1).find(item => !hand.folded[item]);
    if (following === undefined) return endCanto(state);
    hand.canto = following;
    state.turn = following;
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
function score(draft: Draft, team: Team, amount: number): boolean {
    const { state } = draft;
    state.score[team] = Math.min(state.config.target, state.score[team] + amount);
    if (state.score[team] < state.config.target) return false;
    state.phase = 'matchOver';
    state.pending = null;
    state.hand.suspended = null;
    state.matchWinner = team;
    emit(draft, { type: 'match', winner: team });
    return true;
}

function finishHand(draft: Draft, winner: Team, amount: number) {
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
    // From the mão on, each one shows only what beats everything shown before ("são boas" otherwise), so equal
    // counts stay with who is nearer to the mão. Only-figure hands compare rei > cavalo > sota.
    const shown: (number | null)[] = hand.dealt.map(() => null);
    let best: Seat | null = null;
    for (const seat of around(hand.mao, hand.dealt.length)) {
        if (hand.folded[seat]) continue;
        const points = envidoPoints(hand.dealt[seat]);
        const beats = best === null || points > shown[best]! || (points === shown[best]! && envidoTiebreak(hand.dealt[seat]) > envidoTiebreak(hand.dealt[best]));
        if (!beats) continue;
        shown[seat] = points;
        best = seat;
    }
    const winner = teamOf(best!);
    const amount = acceptedEnvidoValue(state, chain);
    hand.envidoDone = true;
    emit(draft, { type: 'envido', winner, amount, points: shown });
    score(draft, winner, amount);
}

/** Every flor of the table against each other: the best one (from the mão on) takes three for each. */
function settleFlorDuel(draft: Draft, flores: Seat[]) {
    const { hand } = draft.state;
    const points = hand.dealt.map((cards, seat) => (flores.includes(seat as Seat) ? florPoints(cards) : null));
    const best = around(hand.mao, hand.dealt.length).filter(seat => flores.includes(seat)).reduce((a, b) => (points[b]! > points[a]! ? b : a));
    const amount = FLOR_POINTS * flores.length;
    emit(draft, { type: 'flor', winner: teamOf(best), amount, points });
    score(draft, teamOf(best), amount);
}

/** After a card, or after a seat left: the next one plays, or the trick is decided. */
function advance(draft: Draft, seat: Seat) {
    const { state } = draft;
    const { hand } = state;
    const trick = hand.tricks[hand.tricks.length - 1];
    const following = around(seat, hand.hands.length).find(item => !hand.folded[item] && trick[item] === null);
    if (following !== undefined) {
        if (trick.every(card => card === null)) hand.leader = following;
        state.turn = following;
        return;
    }
    const result = trickResult(trick);
    hand.results.push(result);
    emit(draft, { type: 'trick', trick: hand.tricks.length - 1, result });
    const winner = handWinner(hand.results, hand.mao);
    if (winner !== null) {
        finishHand(draft, winner, HAND_VALUES[hand.trucoLevel]);
        return;
    }
    // The winning card leads (between partners, the one that was played first); after a parda, who led this trick.
    const winners = strongest(trick);
    const leads = result === 'parda' ? hand.leader : around(hand.leader, hand.hands.length).find(item => winners.includes(item))!;
    hand.tricks.push(trick.map(() => null));
    hand.leader = active(hand, leads);
    state.turn = hand.leader;
}

function play(draft: Draft, seat: Seat, card: CardId) {
    const { hand } = draft.state;
    const index = hand.tricks.length - 1;
    // A flor not sung before the first card is lost.
    if (index === 0) hand.florDone[seat] = true;
    hand.hands[seat] = hand.hands[seat].filter(item => item !== card);
    hand.tricks[index][seat] = card;
    emit(draft, { type: 'played', seat, card, trick: index });
    advance(draft, seat);
}

/** Going to the deck: the partner goes on alone, and the hand ends when nobody of the team is left. */
function fold(draft: Draft, seat: Seat, value: number) {
    const { state } = draft;
    const { hand } = state;
    emit(draft, { type: 'fold', seat });
    hand.folded[seat] = true;
    if (hand.folded.every((gone, item) => gone || !sameTeam(item as Seat, seat))) finishHand(draft, other(seat), value);
    else if (hand.canto !== null) nextCanto(state, seat);
    else advance(draft, seat);
}

/** The partners who also hold a flor sing it at once: there is nothing to decide, and all of them count. */
function singWithPartner(draft: Draft, seat: Seat): Seat[] {
    const { state } = draft;
    const singers = around(seat, state.hand.hands.length).filter(item => item === seat || (sameTeam(item, seat) && canSingFlor(state, item)));
    for (const singer of singers) emit(draft, { type: 'called', seat: singer, call: 'flor' });
    return singers;
}

/** Flores sung in this hand by one team. */
const sung = (state: TrucoState, team: Team): Seat[] => state.log.flatMap(event => (event.type === 'called' && event.call === 'flor' && teamOf(event.seat) === team ? [event.seat] : []));

function singFlor(draft: Draft, seat: Seat) {
    const { state } = draft;
    const { hand, pending } = state;
    if (pending?.kind === 'flor') {
        const singers = [...sung(state, teamOf(pending.caller)), ...singWithPartner(draft, seat)];
        for (const singer of singers) hand.florDone[singer] = true;
        state.pending = null;
        settleFlorDuel(draft, singers);
        resume(draft);
        return;
    }
    const singers = singWithPartner(draft, seat);
    for (const singer of singers) hand.florDone[singer] = true;
    hand.envidoDone = true; // a flor cancels the envido of the hand
    if (pending?.kind === 'truco') hand.suspended = pending;
    state.pending = { kind: 'flor', caller: seat };
    if (responders(state).length > 0) {
        state.phase = 'responding';
        return;
    }
    state.pending = null;
    const amount = FLOR_POINTS * singers.length;
    emit(draft, { type: 'flor', winner: teamOf(seat), amount, points: null });
    if (!score(draft, teamOf(seat), amount)) resume(draft);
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
            if (state.format === 'duplas') {
                // The flor comes first and is compulsory (MTG): whoever holds one sings it at once, before any
                // answer. Waiting for that person would tell the table about the flor; in 1×1 it is the answer itself.
                const holder = around(seat, state.hand.hands.length).find(item => canSingFlor(state, item));
                if (holder !== undefined) {
                    state.pending = null;
                    state.phase = 'playing';
                    singFlor(draft, holder);
                }
            }
            break;
        case 'flor':
            endCanto(state);
            singFlor(draft, seat);
            break;
        case 'passo':
            emit(draft, { type: 'passed', seat });
            nextCanto(state, seat);
            break;
        case 'quero':
            emit(draft, { type: 'answered', seat, answer: 'quero' });
            state.pending = null;
            if (pending?.kind === 'truco') {
                state.hand.trucoLevel = (TRUCO_CALLS.indexOf(pending.call) + 1) as 1 | 2 | 3;
                state.hand.raiseRight = teamOf(seat);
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
                finishHand(draft, teamOf(pending.caller), HAND_VALUES[state.hand.trucoLevel]);
            } else if (pending?.kind === 'envido') {
                state.hand.envidoDone = true;
                const amount = refusedEnvidoValue(pending.chain);
                emit(draft, { type: 'envido', winner: teamOf(pending.caller), amount, points: null });
                if (!score(draft, teamOf(pending.caller), amount)) resume(draft);
            } else if (pending?.kind === 'flor') {
                // "Com flor me achico": the flores of the winners plus one point for each one that gave up.
                const winner = teamOf(pending.caller);
                const shy = responders(current);
                for (const item of shy) state.hand.florDone[item] = true;
                const amount = FLOR_POINTS * sung(state, winner).length + shy.length;
                emit(draft, { type: 'flor', winner, amount, points: null });
                if (!score(draft, winner, amount)) resume(draft);
            }
            break;
        case 'irAoBaralho':
            fold(draft, seat, foldValue(current, seat));
            break;
        case 'nextHand': {
            const seats = SEATS[state.format];
            const mao = next(state.hand.mao, seats);
            state.hand = deal(state.hand.number + 1, mao, seats, rng);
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
 * The state as one seat may see it: own cards, table, score and history; every other hand, the partner's too, only as a count.
 * Against the computer, the cards it did not play are shown when the hand is over (`revealAfterHand`).
 */
export function viewFor(state: TrucoState, seat: Seat, { revealAfterHand = true } = {}): PlayerView {
    const { hand } = state;
    const opponent = other(seat);
    const reveal = revealAfterHand && state.format === 'individual' && (state.phase === 'handOver' || state.phase === 'matchOver');
    return clone({
        seat, format: state.format, config: state.config, score: state.score, phase: state.phase, turn: state.turn, pending: state.pending,
        myCards: hand.hands[seat], myDealt: hand.dealt[seat], cardCounts: hand.hands.map(cards => cards.length), folded: hand.folded, opponentCardCount: hand.hands[opponent].length,
        opponentReveal: reveal ? hand.hands[opponent] : null, mao: hand.mao, handNumber: hand.number,
        tricks: hand.tricks, results: hand.results, leader: hand.leader, trucoLevel: hand.trucoLevel, raiseRight: hand.raiseRight,
        envidoDone: hand.envidoDone, canto: hand.canto, florDone: hand.florDone, suspended: hand.suspended, handWinner: hand.winner,
        matchWinner: state.matchWinner, log: state.log, legal: legalActions(state, seat),
    });
}

/** Hand value now, counting a truco that is on the table but not yet answered as not accepted. */
export const handValue = (state: Pick<TrucoState, 'hand'> | PlayerView) => HAND_VALUES['hand' in state ? state.hand.trucoLevel : state.trucoLevel];

