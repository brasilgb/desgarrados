/* Spanish 40-card deck, the fixed Truco Gaúcho ranking and the envido/flor counts. */
import type { Card, CardId, Rank, Suit } from './types.ts';

export const SUITS: readonly Suit[] = ['espadas', 'paus', 'copas', 'ouros'];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const cardId = (card: Card): CardId => `${card.rank}-${card.suit}`;

export function parseCard(id: CardId): Card {
    const [rank, suit] = id.split('-');
    return { rank: Number(rank) as Rank, suit: suit as Suit };
}

export const DECK: readonly CardId[] = SUITS.flatMap(suit => RANKS.map(rank => cardId({ rank, suit })));

export const isCardId = (value: unknown): value is CardId => typeof value === 'string' && (DECK as readonly string[]).includes(value);

/**
 * Strength of each card, 14 = strongest. Fixed manilhas (no "vira"): espadão (1 de espadas),
 * bastião (1 de paus), 7 de espadas, 7 de ouros; then 3s, 2s, the false aces (1 de copas e de ouros),
 * 12s, 11s, 10s, the false sevens (7 de copas e de paus), 6s, 5s and 4s.
 */
export function strength(id: CardId): number {
    const { rank, suit } = parseCard(id);
    if (rank === 1 && suit === 'espadas') return 14;
    if (rank === 1 && suit === 'paus') return 13;
    if (rank === 7 && suit === 'espadas') return 12;
    if (rank === 7 && suit === 'ouros') return 11;
    const plain: Record<Rank, number> = { 3: 10, 2: 9, 1: 8, 12: 7, 11: 6, 10: 5, 7: 4, 6: 3, 5: 2, 4: 1 };
    return plain[rank];
}

export const compareCards = (a: CardId, b: CardId) => strength(a) - strength(b);

/** Envido value of one card: figures (10, 11, 12) are worth zero. */
export const envidoValue = (id: CardId) => {
    const { rank } = parseCard(id);
    return rank >= 10 ? 0 : rank;
};

/** Best two cards of one suit plus 20; without a pair, the highest single card (max. 33). */
export function envidoPoints(cards: readonly CardId[]): number {
    let best = Math.max(0, ...cards.map(envidoValue));
    for (let i = 0; i < cards.length; i += 1) {
        for (let j = i + 1; j < cards.length; j += 1) {
            if (parseCard(cards[i]).suit === parseCard(cards[j]).suit) best = Math.max(best, 20 + envidoValue(cards[i]) + envidoValue(cards[j]));
        }
    }
    return best;
}

/**
 * Tiebreak between envido counts that are equal (MTG 2024, art. 23): without a pair and with only figures,
 * the rei beats the cavalo, which beats the sota. Returns 0 for any other hand, so equal counts tie (the mão wins).
 */
export function envidoTiebreak(cards: readonly CardId[]): number {
    if (envidoPoints(cards) !== 0) return 0;
    return Math.max(0, ...cards.map(card => parseCard(card).rank - 9));
}

export const hasFlor = (cards: readonly CardId[]) => cards.length === 3 && cards.every(card => parseCard(card).suit === parseCard(cards[0]).suit);

/** Flor value: the three cards plus 20 (max. 38). */
export const florPoints = (cards: readonly CardId[]) => 20 + cards.reduce((sum, card) => sum + envidoValue(card), 0);

const RANK_NAMES: Record<Rank, string> = { 1: 'Ás', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 10: 'Sota', 11: 'Cavalo', 12: 'Rei' };
export const SUIT_NAMES: Record<Suit, string> = { espadas: 'espadas', paus: 'paus', copas: 'copas', ouros: 'ouros' };

const NICKNAMES: Partial<Record<CardId, string>> = { '1-espadas': 'espadão', '1-paus': 'bastião', '7-espadas': 'sete de espadas', '7-ouros': 'sete de ouros' };

/** Readable name, e.g. "Ás de espadas (espadão)". */
export function cardName(id: CardId): string {
    const { rank, suit } = parseCard(id);
    const base = `${RANK_NAMES[rank]} de ${SUIT_NAMES[suit]}`;
    const nickname = NICKNAMES[id];
    return nickname && rank === 1 ? `${base} (${nickname})` : base;
}

export const isManilha = (id: CardId) => strength(id) >= 11;
