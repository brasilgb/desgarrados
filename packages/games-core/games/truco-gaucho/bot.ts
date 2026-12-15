/*
 * Computer opponent. It decides from a PlayerView only, the same filtered view a human seat gets, so
 * it cannot read the player's hidden cards (tests/truco-gaucho.test.mjs checks this). Randomness comes
 * from the injected rng, which keeps simulations reproducible.
 *
 *   easy   – basic choices: plays almost at random, bets only with very clear hands.
 *   medium – weighs card strength and the score; estimates its chances against random hands,
 *            without remembering which cards have already left the deck.
 *   hard   – remembers every card seen and what the opponent showed (envido points, flor), simulates
 *            the rest of the hand against the hands still possible and bluffs now and then.
 */
import { pick, shuffle, type Rng } from '../../core/random.ts';
import { DECK, envidoPoints, hasFlor, strength } from './cards.ts';
import { faltaValue, handWinner, HAND_VALUES, other, refusedEnvidoValue, teamOf, TRUCO_CALLS, trickResult } from './engine.ts';
import type { CardId, Difficulty, EnvidoCall, PlayerView, Team, TrickResult, TrucoAction, TrucoCall } from './types.ts';

type Knowledge = { unseen: CardId[]; opponentPlayed: CardId[]; opponentEnvido: number | null; opponentFlor: boolean };

const has = (view: PlayerView, type: TrucoAction['type']) => view.legal.some(action => action.type === type);
const find = (view: PlayerView, type: TrucoAction['type']) => view.legal.find(action => action.type === type);

/** What the bot may know: its own cards and everything that is public on the table and in the log. */
function knowledge(view: PlayerView, memory: boolean): Knowledge {
    const opponent = other(view.seat);
    const opponentPlayed = view.tricks.map(trick => trick[opponent]).filter((card): card is CardId => card !== null);
    const current = view.tricks[view.tricks.length - 1]?.[opponent] ?? null;
    // Without memory only the card facing it right now is excluded from the deck.
    const excluded = new Set<CardId>([...view.myDealt, ...(memory ? opponentPlayed : current ? [current] : [])]);
    let opponentEnvido: number | null = null;
    let opponentFlor = false;
    if (memory) {
        for (const event of view.log) {
            if (event.type === 'envido' && event.points) opponentEnvido = event.points[opponent];
            if (event.type === 'called' && event.call === 'flor' && event.seat === opponent) opponentFlor = true;
        }
    }
    return { unseen: DECK.filter(card => !excluded.has(card)), opponentPlayed: memory ? opponentPlayed : current ? [current] : [], opponentEnvido, opponentFlor };
}

/** Random opponent hand (cards still held) consistent with what is known, tried a few times before giving up the constraints. */
function sampleOpponent(view: PlayerView, info: Knowledge, rng: Rng): CardId[] {
    const count = view.opponentCardCount;
    let candidate: CardId[] = [];
    for (let attempt = 0; attempt < 40; attempt += 1) {
        candidate = shuffle(info.unseen, rng).slice(0, count);
        const dealt = [...info.opponentPlayed, ...candidate];
        if (dealt.length === 3 && info.opponentEnvido !== null && envidoPoints(dealt) !== info.opponentEnvido) continue;
        if (dealt.length === 3 && info.opponentFlor && !hasFlor(dealt)) continue;
        return candidate;
    }
    return candidate;
}

/** Perfect-information play of the rest of the hand: who wins if both sides play their best. */
function solve(results: TrickResult[], trick: [CardId | null, CardId | null], toAct: Team, cards: [CardId[], CardId[]], mao: Team): Team {
    const decided = handWinner(results, mao);
    if (decided !== null) return decided;
    if (trick[0] !== null && trick[1] !== null) {
        const result = trickResult([trick[0], trick[1]]);
        const next = [...results, result];
        const winner = handWinner(next, mao);
        if (winner !== null) return winner;
        const leader = result === 'parda' ? mao : result;
        return solve(next, [null, null], leader, cards, mao);
    }
    const options = cards[toAct];
    if (options.length === 0) return mao;
    let sawOther = false;
    for (const card of options) {
        const nextTrick: [CardId | null, CardId | null] = [...trick];
        nextTrick[toAct] = card;
        const nextCards: [CardId[], CardId[]] = [...cards];
        nextCards[toAct] = options.filter(item => item !== card);
        const winner = solve(results, nextTrick, other(toAct), nextCards, mao);
        if (winner === toAct) return toAct;
        sawOther = true;
    }
    return sawOther ? other(toAct) : toAct;
}

/** Chance of winning the cards of the hand, optionally after playing `card` now. */
function winChance(view: PlayerView, info: Knowledge, rng: Rng, samples: number, card?: CardId): number {
    const me = teamOf(view.seat);
    const opponent = other(me);
    const trick = [...view.tricks[view.tricks.length - 1]] as [CardId | null, CardId | null];
    let mine = view.myCards;
    let toAct = teamOf(view.turn);
    if (card) {
        trick[me] = card;
        mine = mine.filter(item => item !== card);
        toAct = opponent;
    }
    let wins = 0;
    for (let i = 0; i < samples; i += 1) {
        const cards: [CardId[], CardId[]] = [[], []];
        cards[me] = mine;
        cards[opponent] = sampleOpponent(view, info, rng);
        if (solve(view.results, trick, toAct, cards, teamOf(view.mao)) === me) wins += 1;
    }
    return wins / samples;
}

/** Chance that the bot's envido beats the opponent's (the mão wins ties). */
function envidoChance(view: PlayerView, info: Knowledge, rng: Rng, samples: number): number {
    const mine = envidoPoints(view.myDealt);
    const iAmMao = view.mao === view.seat;
    let wins = 0;
    for (let i = 0; i < samples; i += 1) {
        const theirs = envidoPoints([...info.opponentPlayed, ...sampleOpponent(view, info, rng)]);
        if (mine > theirs || (mine === theirs && iAmMao)) wins += 1;
    }
    return wins / samples;
}

/** Rough strength without simulation (easy level): average of the cards still held, 0–1. */
const roughPower = (cards: CardId[]) => (cards.length ? cards.reduce((sum, card) => sum + strength(card), 0) / cards.length / 14 : 0);

/** Lowest card that wins the trick already led by the opponent, or the lowest card when nothing wins. */
function cheapestAnswer(view: PlayerView): CardId {
    const sorted = [...view.myCards].sort((a, b) => strength(a) - strength(b));
    const led = view.tricks[view.tricks.length - 1][other(view.seat)];
    if (!led) return sorted[Math.floor(sorted.length / 2)];
    const winner = sorted.find(card => strength(card) > strength(led));
    if (winner) return winner;
    // A tie is enough after winning the first trick.
    const tie = sorted.find(card => strength(card) === strength(led));
    if (tie && view.results[0] === view.seat) return tie;
    return sorted[0];
}

/** Score pressure: refusing a bet that would give the opponent the match is never worth it. */
function mustAccept(view: PlayerView, refusedValue: number) {
    return view.score[other(view.seat)] + refusedValue >= view.config.target;
}

function chooseEasy(view: PlayerView, rng: Rng): TrucoAction {
    const pending = view.pending;
    if (has(view, 'flor')) return { type: 'flor' };
    if (view.phase === 'responding' && pending) {
        if (pending.kind === 'flor') return { type: 'naoQuero' };
        if (pending.kind === 'envido') return envidoPoints(view.myDealt) >= 26 ? { type: 'quero' } : { type: 'naoQuero' };
        return roughPower(view.myCards) > 0.6 || rng() < 0.25 ? { type: 'quero' } : { type: 'naoQuero' };
    }
    if (has(view, 'envido') && view.canto !== null && envidoPoints(view.myDealt) >= 29 && rng() < 0.6) return { type: 'envido' };
    if (has(view, 'passo')) return { type: 'passo' };
    const call = view.legal.find(action => (TRUCO_CALLS as readonly string[]).includes(action.type));
    if (call && view.myCards.filter(card => strength(card) >= 11).length >= 2 && rng() < 0.5) return call;
    const plays = view.legal.filter((action): action is { type: 'play'; card: CardId } => action.type === 'play');
    if (rng() < 0.5) return pick(plays, rng);
    return { type: 'play', card: [...view.myCards].sort((a, b) => strength(b) - strength(a))[0] };
}

type Profile = { samples: number; memory: boolean; bluff: number; callTruco: number; acceptTruco: number; raiseTruco: number; callEnvido: number; acceptEnvido: number; raiseEnvido: number };

const PROFILES: Record<Exclude<Difficulty, 'easy'>, Profile> = {
    medium: { samples: 40, memory: false, bluff: 0, callTruco: 0.72, acceptTruco: 0.45, raiseTruco: 0.85, callEnvido: 0.62, acceptEnvido: 0.5, raiseEnvido: 0.85 },
    hard: { samples: 160, memory: true, bluff: 0.16, callTruco: 0.66, acceptTruco: 0.42, raiseTruco: 0.8, callEnvido: 0.6, acceptEnvido: 0.45, raiseEnvido: 0.8 },
};

function chooseSmart(view: PlayerView, difficulty: Exclude<Difficulty, 'easy'>, rng: Rng): TrucoAction {
    const profile = PROFILES[difficulty];
    const info = knowledge(view, profile.memory);
    const pending = view.pending;
    const chance = () => winChance(view, info, rng, profile.samples);

    // A flor must be sung; facing an opponent's flor, compare it ("contraflor") unless clearly beaten.
    if (pending?.kind === 'flor') return { type: 'flor' };
    if (has(view, 'flor')) return { type: 'flor' };

    if (view.phase === 'responding' && pending?.kind === 'envido') {
        const p = envidoChance(view, info, rng, profile.samples);
        const refused = refusedEnvidoValue(pending.chain);
        const raise = view.legal.find((action): action is { type: EnvidoCall } => action.type === 'realEnvido' || (action.type === 'faltaEnvido' && p > 0.92));
        if (p >= profile.raiseEnvido && raise) return raise;
        const falta = pending.chain.includes('faltaEnvido');
        const threshold = falta ? profile.acceptEnvido + 0.2 * (faltaValue(view) / view.config.target) : profile.acceptEnvido;
        return p >= threshold || mustAccept(view, refused) ? { type: 'quero' } : { type: 'naoQuero' };
    }

    if (view.phase === 'responding' && pending?.kind === 'truco') {
        // "O envido está primeiro": settle a good envido before answering the truco.
        const envido = find(view, 'envido');
        if (envido && envidoChance(view, info, rng, profile.samples) >= profile.callEnvido) return envido;
        const p = chance();
        const raise = view.legal.find(action => action.type === 'retruco' || action.type === 'valeQuatro');
        if (raise && (p >= profile.raiseTruco || (p > 0.3 && rng() < profile.bluff / 2))) return raise;
        const refused = HAND_VALUES[view.trucoLevel];
        return p >= profile.acceptTruco || mustAccept(view, refused) ? { type: 'quero' } : { type: 'naoQuero' };
    }

    // Own turn. The envido is decided in the canto round (before the first card).
    const envido = view.canto !== null ? find(view, 'envido') : undefined;
    if (envido) {
        const p = envidoChance(view, info, rng, profile.samples);
        if (p >= profile.raiseEnvido && has(view, 'realEnvido')) return { type: 'realEnvido' };
        if (p >= profile.callEnvido || (view.mao !== view.seat && rng() < profile.bluff / 2)) return envido;
    }
    if (has(view, 'passo')) return { type: 'passo' };
    const plays = view.legal.filter((action): action is { type: 'play'; card: CardId } => action.type === 'play');
    let best = plays[0].card;
    let bestChance = -1;
    if (profile.memory) {
        // Pick the card with the best simulated outcome; on equal chances keep the strongest cards.
        for (const action of plays) {
            const p = winChance(view, info, rng, Math.ceil(profile.samples / 2), action.card);
            if (p > bestChance + 1e-9 || (Math.abs(p - bestChance) < 1e-9 && strength(action.card) < strength(best))) {
                best = action.card;
                bestChance = p;
            }
        }
    } else {
        best = cheapestAnswer(view);
    }
    const call = view.legal.find((action): action is { type: TrucoCall } => (TRUCO_CALLS as readonly string[]).includes(action.type));
    if (call) {
        const p = bestChance >= 0 ? bestChance : chance();
        const nearEnd = view.score[teamOf(view.seat)] + HAND_VALUES[Math.min(view.trucoLevel + 1, 3)] >= view.config.target;
        if (p >= profile.callTruco || (nearEnd && p >= 0.55) || (p < 0.35 && rng() < profile.bluff)) return call;
    }
    return { type: 'play', card: best };
}

/** Chooses one of `view.legal`. Always returns a legal action while the bot has something to do. */
export function chooseAction(view: PlayerView, difficulty: Difficulty, rng: Rng): TrucoAction {
    if (view.legal.length === 0) throw new Error('O computador não tem jogada disponível.');
    if (view.legal.length === 1) return view.legal[0];
    // Only the basic level knows how to sit with a partner (tests and load tests; the portal offers it in 1×1 only).
    const action = difficulty === 'easy' || view.format === 'duplas' ? chooseEasy(view, rng) : chooseSmart(view, difficulty, rng);
    return view.legal.some(item => item.type === action.type && (item.type !== 'play' || (action.type === 'play' && item.card === action.card))) ? action : view.legal[0];
}
