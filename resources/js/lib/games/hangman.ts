import { defaultRng, pick, type Rng } from '#games-core/core/random.ts';

/** Original word list of the portal. Accents are revealed by the base letter (guessing A reveals Á, Ã and Â). */
export const HANGMAN_WORDS: Record<string, string[]> = {
    'Vocabulário gaúcho': ['BERGAMOTA', 'PANDORGA', 'CACETINHO', 'SINALEIRA', 'BOLICHO', 'LAGARTEAR', 'CHIMARRÃO', 'BOMBACHA', 'QUERÊNCIA', 'CHURRASCO', 'GALPÃO', 'PILCHA', 'TROPEIRO', 'PAMPA', 'MINUANO', 'CARRETEIRO'],
    'Frutas do Brasil': ['JABUTICABA', 'GOIABA', 'PITANGA', 'MARACUJÁ', 'CAJU', 'AÇAÍ', 'ACEROLA', 'GUABIROBA', 'BUTIÁ', 'CUPUAÇU', 'GRAVIOLA', 'CARAMBOLA'],
    'Animais': ['QUERO-QUERO', 'CAPIVARA', 'TATU', 'ONÇA', 'TAMANDUÁ', 'SERIEMA', 'JOÃO-DE-BARRO', 'BUGIO', 'GRAXAIM', 'EMA', 'TUCANO', 'JACARÉ'],
    'Profissões': ['AGRÔNOMO', 'PROFESSORA', 'CARPINTEIRO', 'ENFERMEIRA', 'PESCADOR', 'PADEIRO', 'VETERINÁRIA', 'MOTORISTA', 'COSTUREIRA', 'FERREIRO'],
};

export const MAX_ERRORS = 6;
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export type HangmanState = { word: string; category: string; guesses: string[] };

export const baseLetter = (char: string) => char.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
const isLetter = (char: string) => /\p{L}/u.test(char);

export function newHangman(category?: string, rng: Rng = defaultRng): HangmanState {
    const chosen = category && HANGMAN_WORDS[category] ? category : pick(Object.keys(HANGMAN_WORDS), rng);
    return { word: pick(HANGMAN_WORDS[chosen], rng), category: chosen, guesses: [] };
}

export function guess(state: HangmanState, letter: string): HangmanState {
    const normalized = baseLetter(letter);
    if (!/^[A-Z]$/.test(normalized) || state.guesses.includes(normalized) || hangmanStatus(state) !== 'playing') return state;
    return { ...state, guesses: [...state.guesses, normalized] };
}

export const errors = (state: HangmanState) => state.guesses.filter(letter => ![...state.word].some(char => baseLetter(char) === letter)).length;

/** Letters shown as typed (with accents); hyphens and spaces are always visible. */
export const maskedWord = (state: HangmanState) => [...state.word].map(char => (!isLetter(char) || state.guesses.includes(baseLetter(char)) ? char : null));

export function hangmanStatus(state: HangmanState): 'playing' | 'won' | 'lost' {
    if (errors(state) >= MAX_ERRORS) return 'lost';
    return maskedWord(state).every(char => char !== null) ? 'won' : 'playing';
}
