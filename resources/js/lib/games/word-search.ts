import { baseLetter } from './hangman.ts';
import { defaultRng, randomInt, shuffle, type Rng } from '#games-core/core/random.ts';

/** Original themed word lists. Words are placed without accents, as is usual in printed word searches. */
export const WORD_SEARCH_THEMES: Record<string, string[]> = {
    'Lida campeira': ['LACO', 'TROPA', 'GALPAO', 'ESTANCIA', 'PEAO', 'CAVALO', 'ARREIO', 'POTREIRO', 'CERCA', 'GADO', 'BOMBACHA', 'ESPORA'],
    'Mesa gaúcha': ['CHIMARRAO', 'CHURRASCO', 'CUCA', 'CHARQUE', 'SAGU', 'AMBROSIA', 'POLENTA', 'ERVA', 'CARRETEIRO', 'PINHAO', 'LINGUICA', 'SALSICHAO'],
    'Natureza do Sul': ['PAMPA', 'COXILHA', 'MINUANO', 'GEADA', 'ARAUCARIA', 'BUTIA', 'CAPIVARA', 'SANGA', 'LAGOA', 'SERRA', 'BANHADO', 'GRAXAIM'],
};

export type Point = { row: number; col: number };
export type Placement = { word: string; start: Point; end: Point };
export type WordSearch = { size: number; grid: string[][]; words: Placement[] };

/** Right, down, the two diagonals going down, and (in hard mode) their reverses. */
const FORWARD = [[0, 1], [1, 0], [1, 1], [-1, 1]] as const;
const ALL = [...FORWARD, [0, -1], [-1, 0], [-1, -1], [1, -1]] as const;
const LETTERS = 'ABCDEFGHIJLMNOPQRSTUVXZ';

const normalizeWord = (word: string) => [...word].map(baseLetter).join('').replace(/[^A-Z]/g, '');

export function buildWordSearch(words: string[], size: number, reverse = false, rng: Rng = defaultRng): WordSearch {
    const grid: string[][] = Array.from({ length: size }, () => Array<string>(size).fill(''));
    const placed: Placement[] = [];
    const directions = reverse ? ALL : FORWARD;
    for (const original of [...words].sort((a, b) => b.length - a.length)) {
        const word = normalizeWord(original);
        if (word.length > size) continue;
        const tries = shuffle(directions.flatMap(([dr, dc]) => Array.from({ length: size * size }, (_, cell) => ({ dr, dc, row: Math.floor(cell / size), col: cell % size }))), rng);
        const fit = tries.find(({ dr, dc, row, col }) => {
            const endRow = row + dr * (word.length - 1);
            const endCol = col + dc * (word.length - 1);
            if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) return false;
            return [...word].every((letter, i) => [letter, ''].includes(grid[row + dr * i][col + dc * i]));
        });
        if (!fit) continue;
        [...word].forEach((letter, i) => { grid[fit.row + fit.dr * i][fit.col + fit.dc * i] = letter; });
        placed.push({ word, start: { row: fit.row, col: fit.col }, end: { row: fit.row + fit.dr * (word.length - 1), col: fit.col + fit.dc * (word.length - 1) } });
    }
    for (const row of grid) for (let col = 0; col < size; col += 1) if (!row[col]) row[col] = LETTERS[randomInt(0, LETTERS.length - 1, rng)];
    return { size, grid, words: placed };
}

/** Cells of a straight line (horizontal, vertical or 45°) between two points; null otherwise. */
export function lineCells(start: Point, end: Point): Point[] | null {
    const dr = Math.sign(end.row - start.row);
    const dc = Math.sign(end.col - start.col);
    const steps = Math.max(Math.abs(end.row - start.row), Math.abs(end.col - start.col));
    if ((dr !== 0 && dc !== 0 && Math.abs(end.row - start.row) !== Math.abs(end.col - start.col)) || steps === 0) return null;
    return Array.from({ length: steps + 1 }, (_, i) => ({ row: start.row + dr * i, col: start.col + dc * i }));
}

/** The placed word selected between two cells, read in either direction. */
export function findSelection(puzzle: WordSearch, start: Point, end: Point): Placement | null {
    const same = (a: Point, b: Point) => a.row === b.row && a.col === b.col;
    return puzzle.words.find(item => (same(item.start, start) && same(item.end, end)) || (same(item.start, end) && same(item.end, start))) ?? null;
}
