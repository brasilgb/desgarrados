import { useEffect, useState } from 'react';
import { computerMove, emptyBoard, isDraw, play, winner, type Board, type Difficulty, type Mark } from '@/lib/games/tic-tac-toe';
import SupportNudge from '@/components/support-nudge';
import { ChoiceGroup, GameBar, GameStatus } from './game-ui';

type Mode = 'computer' | 'local';
const COMPUTER: Mark = 'O';

export default function TicTacToeGame() {
    const [mode, setMode] = useState<Mode>('computer');
    const [difficulty, setDifficulty] = useState<Difficulty>('medium');
    const [board, setBoard] = useState<Board>(emptyBoard);
    const [turn, setTurn] = useState<Mark>('X');
    const [starter, setStarter] = useState<Mark>('X');
    const [score, setScore] = useState({ X: 0, O: 0, draws: 0 });
    const won = winner(board);
    const draw = isDraw(board);
    const over = Boolean(won) || draw;
    const computerTurn = mode === 'computer' && turn === COMPUTER && !over;

    useEffect(() => {
        if (!computerTurn) return;
        const timer = window.setTimeout(() => {
            setBoard(current => play(current, computerMove(current, COMPUTER, difficulty), COMPUTER));
            setTurn('X');
        }, 350);
        return () => window.clearTimeout(timer);
    }, [computerTurn, difficulty]);

    // A primitive key: `winner()` returns a new object on every render.
    const outcome = won ? won.mark : draw ? 'draws' : null;
    useEffect(() => {
        if (outcome) setScore(current => ({ ...current, [outcome]: current[outcome] + 1 }));
    }, [outcome]);

    function choose(index: number) {
        if (over || board[index] || computerTurn) return;
        setBoard(play(board, index, turn));
        setTurn(turn === 'X' ? 'O' : 'X');
    }

    /** Players alternate who opens each round. */
    function newRound(next: Mark = starter === 'X' ? 'O' : 'X') {
        setBoard(emptyBoard()); setStarter(next); setTurn(next);
    }

    function reset(nextMode: Mode, nextDifficulty: Difficulty) {
        setMode(nextMode); setDifficulty(nextDifficulty); setScore({ X: 0, O: 0, draws: 0 }); newRound('X');
    }

    const name = (mark: Mark) => (mode === 'computer' ? (mark === 'X' ? 'Você' : 'Computador') : `Jogador ${mark}`);
    const message = won ? (mode === 'computer' ? (won.mark === 'X' ? 'Você venceu!' : 'O computador venceu.') : `Jogador ${won.mark} venceu!`)
        : draw ? 'Deu velha: empate.'
        : computerTurn ? 'O computador está pensando…' : `Vez de ${mode === 'computer' ? 'você (X)' : `Jogador ${turn}`}.`;

    return <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ChoiceGroup label="Modo de jogo" value={mode} onChange={value => reset(value, difficulty)} options={[{ value: 'computer', label: 'Contra o computador' }, { value: 'local', label: 'Duas pessoas' }]} />
            {mode === 'computer' && <ChoiceGroup label="Nível" value={difficulty} onChange={value => reset(mode, value)} options={[{ value: 'easy', label: 'Fácil' }, { value: 'medium', label: 'Médio' }, { value: 'hard', label: 'Difícil' }]} />}
        </div>
        <GameBar stats={[{ label: name('X'), value: score.X }, { label: name('O'), value: score.O }, { label: 'Empates', value: score.draws }]} onRestart={() => newRound()} restartLabel="Nova rodada" />
        <GameStatus tone={won ? (mode === 'computer' && won.mark === COMPUTER ? 'lose' : 'win') : 'info'}>{message}</GameStatus>
        <SupportNudge show={over} />
        <div role="grid" aria-label="Tabuleiro" className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
            {board.map((cell, index) => {
                const highlight = won?.line.includes(index);
                return <button key={index} type="button" role="gridcell" onClick={() => choose(index)} disabled={over || Boolean(cell) || computerTurn}
                    aria-label={`Linha ${Math.floor(index / 3) + 1}, coluna ${(index % 3) + 1}: ${cell ?? 'vazia'}`}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 font-serif text-5xl font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e] ${highlight ? 'border-[#a4532f] bg-[#f1d6c1]' : 'border-[#cfc4b2] bg-white'} ${cell === 'X' ? 'text-[#31453b]' : 'text-[#a4532f]'} ${!cell && !over ? 'hover:bg-[#f3ede1]' : ''}`}>
                    {cell}
                </button>;
            })}
        </div>
    </div>;
}
