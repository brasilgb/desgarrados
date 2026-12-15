/* Check of a match that comes from outside the engine (a saved file, a message): never trust its shape. */
import { DECK, isCardId } from './cards.ts';
import { actingSeat, legalActions } from './engine.ts';
import type { CardId, TrucoState } from './types.ts';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isSeat = (value: unknown) => value === 0 || value === 1;
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1_000_000;
const isCardList = (value: unknown, max: number): value is CardId[] => Array.isArray(value) && value.length <= max && value.every(isCardId);

/** Structural and logical check of a stored 1×1 match (the only kind kept outside the server): cards are real and unique, the phase has someone to act. */
export function isValidState(value: unknown): value is TrucoState {
    try {
        if (!isObject(value) || value.version !== 1 || !isObject(value.config) || !isObject(value.hand)) return false;
        const { config, hand } = value;
        if ((config.target !== 12 && config.target !== 24) || typeof config.flor !== 'boolean') return false;
        if (!Array.isArray(value.score) || value.score.length !== 2 || !value.score.every(isCount)) return false;
        if (!['playing', 'responding', 'handOver', 'matchOver'].includes(value.phase as string) || !isSeat(value.turn)) return false;
        if (!Array.isArray(hand.dealt) || hand.dealt.length !== 2 || !hand.dealt.every(cards => isCardList(cards, 3) && cards.length === 3)) return false;
        if (!Array.isArray(hand.hands) || hand.hands.length !== 2 || !hand.hands.every(cards => isCardList(cards, 3))) return false;
        if (!Array.isArray(hand.tricks) || hand.tricks.length < 1 || hand.tricks.length > 3) return false;
        if (!hand.tricks.every(trick => Array.isArray(trick) && trick.length === 2 && trick.every(card => card === null || isCardId(card)))) return false;
        if (!Array.isArray(hand.results) || !Array.isArray(value.log) || !isSeat(hand.mao) || !isSeat(hand.leader)) return false;
        if (![0, 1, 2, 3].includes(hand.trucoLevel as number)) return false;
        // Saves made before the canto round (DESG-07.1) have no `canto`: the round is considered over.
        if (hand.canto === undefined) hand.canto = null;
        if (hand.canto !== null && (!isSeat(hand.canto) || value.phase === 'handOver' || value.phase === 'matchOver')) return false;
        // Nor do the ones made before the pairs (DESG-13) say the format or who went to the deck.
        value.format ??= 'individual';
        hand.folded ??= [false, false];
        if (value.format !== 'individual' || !Array.isArray(hand.folded) || hand.folded.length !== 2) return false;
        const dealt = (hand.dealt as CardId[][]).flat();
        if (new Set(dealt).size !== 6 || !dealt.every(card => DECK.includes(card))) return false;
        // Every held or played card must come from the seat's own deal, and nothing can be both.
        for (const seat of [0, 1] as const) {
            const own = (hand.dealt as CardId[][])[seat];
            const played = (hand.tricks as (CardId | null)[][]).map(trick => trick[seat]).filter((card): card is CardId => card !== null);
            const held = (hand.hands as CardId[][])[seat];
            if (![...played, ...held].every(card => own.includes(card)) || played.length + held.length !== 3 || played.some(card => held.includes(card))) return false;
        }
        const state = value as unknown as TrucoState;
        if (state.phase === 'matchOver') return isSeat(state.matchWinner);
        if (state.phase === 'responding' && !isObject(state.pending)) return false;
        const seat = actingSeat(state) ?? 0;
        return legalActions(state, seat).length > 0;
    } catch {
        return false;
    }
}
