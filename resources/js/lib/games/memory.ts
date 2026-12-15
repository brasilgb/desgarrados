import { defaultRng, shuffle, type Rng } from '#games-core/core/random.ts';

/** Pairs of the regional memory game: each card shows a word used in Rio Grande do Sul or its meaning elsewhere in Brazil. */
export const REGIONAL_PAIRS: { term: string; meaning: string }[] = [
    { term: 'Bergamota', meaning: 'Tangerina' },
    { term: 'Guri', meaning: 'Menino' },
    { term: 'Pandorga', meaning: 'Pipa' },
    { term: 'Cacetinho', meaning: 'Pão francês' },
    { term: 'Sinaleira', meaning: 'Semáforo' },
    { term: 'Bolicho', meaning: 'Armazém pequeno' },
    { term: 'Lagartear', meaning: 'Tomar sol' },
    { term: 'Cusco', meaning: 'Cachorro pequeno' },
    { term: 'Negrinho', meaning: 'Brigadeiro' },
    { term: 'Pila', meaning: 'Dinheiro' },
    { term: 'Abombado', meaning: 'Muito cansado' },
    { term: 'Cuia', meaning: 'Recipiente do chimarrão' },
];

export type MemoryCard = { id: number; pair: number; text: string; kind: 'term' | 'meaning' };
export type MemoryState = { cards: MemoryCard[]; open: number[]; matched: number[]; moves: number };

export function newMemoryGame(pairs = 8, rng: Rng = defaultRng): MemoryState {
    const chosen = shuffle(REGIONAL_PAIRS.map((pair, index) => ({ ...pair, index })), rng).slice(0, pairs);
    const cards = chosen.flatMap(pair => [
        { pair: pair.index, text: pair.term, kind: 'term' as const },
        { pair: pair.index, text: pair.meaning, kind: 'meaning' as const },
    ]);
    return { cards: shuffle(cards, rng).map((card, id) => ({ ...card, id })), open: [], matched: [], moves: 0 };
}

/** Two open cards that do not match stay visible until `hideMismatch` (the UI waits a moment so the visitor can read them). */
export const needsHide = (state: MemoryState) => state.open.length === 2;

export function flip(state: MemoryState, id: number): MemoryState {
    if (needsHide(state) || state.open.includes(id) || state.matched.includes(id) || !state.cards[id]) return state;
    const open = [...state.open, id];
    if (open.length < 2) return { ...state, open };
    const [a, b] = open.map(index => state.cards[index]);
    const moves = state.moves + 1;
    return a.pair === b.pair ? { ...state, open: [], matched: [...state.matched, a.id, b.id], moves } : { ...state, open, moves };
}

export const hideMismatch = (state: MemoryState): MemoryState => ({ ...state, open: [] });
export const memoryWon = (state: MemoryState) => state.matched.length === state.cards.length;
