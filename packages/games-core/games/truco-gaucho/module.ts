/* Truco Gaúcho as a module of the platform. The rules live in engine.ts; this file only adapts them to the contract. */
import type { GameModule, GameRules } from '../../core/contracts.ts';
import { isCardId, strength } from './cards.ts';
import { actingSeats, apply, DEFAULT_CONFIG, legalActions, newMatch, SEATS, viewFor } from './engine.ts';
import type { ActionType, PlayerView, Seat, TrucoAction, TrucoConfig, TrucoEvent, TrucoFormat, TrucoState } from './types.ts';

export const TRUCO_RULES: readonly GameRules<TrucoConfig>[] = [
    { id: 'truco-gaucho-1x1', version: '2024.1', name: 'Truco Gaúcho 1×1, adaptado do Truco Cego do MTG (2024)', defaults: DEFAULT_CONFIG, formats: ['individual'] },
    { id: 'truco-gaucho-2x2', version: '2024.1', name: 'Truco Gaúcho em duplas, adaptado da roda do Truco Cego do MTG (2024)', defaults: DEFAULT_CONFIG, formats: ['duplas'] },
];

const SIMPLE_ACTIONS: Readonly<Record<Exclude<ActionType, 'play'>, true>> = {
    truco: true, retruco: true, valeQuatro: true, envido: true, realEnvido: true, faltaEnvido: true, flor: true,
    quero: true, naoQuero: true, irAoBaralho: true, passo: true, nextHand: true,
};

/**
 * Every event of today is spoken or shown at the table (an envido that loses is already null in `points`).
 * A new event type does not compile until it is classified here; `false` keeps it on the server.
 */
const PUBLIC_EVENTS: Readonly<Record<TrucoEvent['type'], boolean>> = {
    dealt: true, played: true, called: true, answered: true, trick: true, envido: true, flor: true, fold: true, passed: true, hand: true, match: true,
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export const trucoGaucho: GameModule<TrucoConfig, TrucoState, TrucoAction, TrucoEvent, PlayerView> = {
    id: 'truco-gaucho',
    // Pairs arrived without changing any 1×1 match, so the records of before can still be replayed.
    version: '1.0.0',
    formats: ['individual', 'duplas'],
    rules: TRUCO_RULES,

    parseConfig(input) {
        if (!isObject(input) || (input.target !== 12 && input.target !== 24) || typeof input.flor !== 'boolean') return null;
        return { target: input.target, flor: input.flor };
    },
    parseAction(input) {
        if (!isObject(input) || typeof input.type !== 'string') return null;
        if (input.type === 'play') return isCardId(input.card) ? { type: 'play', card: input.card } : null;
        return Object.hasOwn(SIMPLE_ACTIONS, input.type) ? { type: input.type as Exclude<ActionType, 'play'> } : null;
    },

    newMatch: (config, format, firstSeat, rng) => newMatch(config, rng, firstSeat as Seat, format as TrucoFormat),
    waitingFor(state) {
        return state.phase === 'handOver' ? Array.from({ length: SEATS[state.format] }, (_, seat) => seat) : actingSeats(state);
    },
    legalActions: (state, seat) => legalActions(state, seat as Seat),
    apply: (state, { seat, action }, rng) => apply(state, { seat: seat as Seat, action }, rng),
    result: state => (state.matchWinner === null ? null : { winner: state.matchWinner, winners: Array.from({ length: SEATS[state.format] }, (_, seat) => seat).filter(seat => seat % 2 === state.matchWinner), score: [...state.score] }),

    /** Passes, refuses, or plays the weakest card: it never raises and never gives the hand away. */
    fallbackAction(view) {
        const simple = (['nextHand', 'passo', 'naoQuero'] as const).find(type => view.legal.some(action => action.type === type));
        if (simple) return { type: simple };
        const cards = view.legal.flatMap(action => (action.type === 'play' ? [action.card] : []));
        return cards.length === 0 ? null : { type: 'play', card: cards.reduce((weakest, card) => (strength(card) < strength(weakest) ? card : weakest)) };
    },

    // Between people, cards that were never played stay hidden after the hand too.
    viewFor: (state, seat) => viewFor(state, seat as Seat, { revealAfterHand: false }),
    publicEvent: event => (PUBLIC_EVENTS[event.type] ? event : null),
};
