import { pick, type Rng, defaultRng } from '#games-core/core/random.ts';

export type Mark = 'X' | 'O';
export type Cell = Mark | null;
export type Board = Cell[];
export type Difficulty = 'easy' | 'medium' | 'hard';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;

export const emptyBoard = (): Board => Array<Cell>(9).fill(null);

export function winner(board: Board): { mark: Mark; line: readonly number[] } | null {
    for (const line of LINES) {
        const [a, b, c] = line;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) return { mark: board[a]!, line };
    }
    return null;
}

export const isDraw = (board: Board) => !winner(board) && board.every(Boolean);
export const freeCells = (board: Board) => board.flatMap((cell, index) => (cell ? [] : [index]));
export const other = (mark: Mark): Mark => (mark === 'X' ? 'O' : 'X');

export function play(board: Board, index: number, mark: Mark): Board {
    if (index < 0 || index > 8 || board[index] || winner(board)) throw new Error('Jogada inválida.');
    const next = [...board];
    next[index] = mark;
    return next;
}

/** Minimax with depth: wins sooner and loses later. Perfect play: never loses. */
function minimax(board: Board, turn: Mark, me: Mark, depth: number): number {
    const won = winner(board);
    if (won) return won.mark === me ? 10 - depth : depth - 10;
    if (board.every(Boolean)) return 0;
    const scores = freeCells(board).map(index => minimax(play(board, index, turn), other(turn), me, depth + 1));
    return turn === me ? Math.max(...scores) : Math.min(...scores);
}

export function bestMove(board: Board, me: Mark, rng: Rng = defaultRng): number {
    const moves = freeCells(board).map(index => ({ index, score: minimax(play(board, index, me), other(me), me, 1) }));
    const top = Math.max(...moves.map(move => move.score));
    return pick(moves.filter(move => move.score === top).map(move => move.index), rng);
}

/** Easy plays at random; medium blends random and perfect moves; hard is perfect. */
export function computerMove(board: Board, me: Mark, difficulty: Difficulty, rng: Rng = defaultRng): number {
    const free = freeCells(board);
    if (free.length === 0) throw new Error('Não há casas livres.');
    if (difficulty === 'easy' || (difficulty === 'medium' && rng() < 0.4)) return pick(free, rng);
    return bestMove(board, me, rng);
}
