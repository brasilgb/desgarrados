import { useEffect, useState } from 'react';
import { flip, hideMismatch, memoryWon, needsHide, newMemoryGame, type MemoryState } from '@/lib/games/memory';
import { readRecord, saveRecord } from '@/lib/games/records';
import SupportNudge from '@/components/support-nudge';
import { GameBar, GameStatus } from './game-ui';

const RECORD = 'memoria:jogadas';

export default function MemoryGame() {
    const [game, setGame] = useState<MemoryState>(() => newMemoryGame());
    const [record, setRecord] = useState<number | null>(() => readRecord(RECORD));
    const [newRecord, setNewRecord] = useState(false);
    const won = memoryWon(game);

    useEffect(() => {
        if (!needsHide(game)) return;
        const timer = window.setTimeout(() => setGame(hideMismatch), 1100);
        return () => window.clearTimeout(timer);
    }, [game]);

    useEffect(() => {
        if (!won) return;
        if (saveRecord(RECORD, game.moves, 'lower')) { setRecord(game.moves); setNewRecord(true); }
    }, [won, game.moves]);

    function restart() { setGame(newMemoryGame()); setNewRecord(false); }

    const open = game.open.map(id => game.cards[id]);
    const message = won ? `Todos os pares em ${game.moves} jogadas!${newRecord ? ' Novo recorde.' : ''}`
        : open.length === 2 ? `“${open[0].text}” e “${open[1].text}” não formam par.`
        : game.matched.length && !open.length ? `${game.matched.length / 2} de ${game.cards.length / 2} pares encontrados.`
        : 'Vire duas cartas para encontrar a palavra gaúcha e o seu significado.';

    return <div className="space-y-4">
        <GameBar stats={[{ label: 'Jogadas', value: game.moves }, { label: 'Pares', value: `${game.matched.length / 2}/${game.cards.length / 2}` }, { label: 'Recorde', value: record ?? '—' }]} onRestart={restart} restartLabel="Novo jogo" />
        <GameStatus tone={won ? 'win' : 'info'}>{message}</GameStatus>
        <SupportNudge show={won} />
        <ul className="grid grid-cols-4 gap-2 sm:gap-3">
            {game.cards.map(card => {
                const visible = game.open.includes(card.id) || game.matched.includes(card.id);
                const matched = game.matched.includes(card.id);
                return <li key={card.id}>
                    <button type="button" onClick={() => setGame(current => flip(current, card.id))} disabled={matched} aria-label={visible ? `${card.text}${matched ? ', par encontrado' : ''}` : `Carta ${card.id + 1}, fechada`}
                        className={`flex aspect-[3/4] w-full items-center justify-center rounded-xl border-2 p-1 text-center text-xs font-bold leading-tight transition-colors duration-200 sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e] ${matched ? 'border-[#31453b] bg-[#dbe5d6] text-[#31453b]' : visible ? 'border-[#a4532f] bg-white text-[#7e402b]' : 'border-[#31453b] bg-[#31453b] text-[#d4a476] hover:bg-[#3d5649]'}`}>
                        {visible ? <span className="break-words">{card.text}{card.kind === 'meaning' && <span className="mt-1 block text-[10px] font-normal uppercase tracking-wide opacity-70">significado</span>}</span> : <span aria-hidden="true" className="font-serif text-2xl">D</span>}
                    </button>
                </li>;
            })}
        </ul>
    </div>;
}
