import { useEffect, useState } from 'react';
import { ChoiceGroup } from '@/components/features/games/game-ui';
import { moment, type Entry, type Pairing, type Round } from '@/lib/games/tournaments';

type View = 'rounds' | 'bracket';

/** The bracket in two ways: one round at a time, for phones, and the whole tree, where there is room for it. */
export default function Bracket({ rounds, mine }: { rounds: Round[]; /** Nickname of who looks, to find the own way. */ mine: string | null }) {
    const current = rounds.find(round => round.pairings.some(pairing => pairing.status !== 'finished' && pairing.status !== 'cancelled')) ?? rounds.at(-1)!;
    const [view, setView] = useState<View>('rounds');
    const [chosen, setChosen] = useState<string | null>(null);
    useEffect(() => { if (window.matchMedia('(min-width: 1024px)').matches) setView('bracket'); }, []);
    const round = rounds.find(item => String(item.round) === chosen) ?? current;

    return <div>
        <ChoiceGroup<View> label="Como ver as chaves" value={view} onChange={setView} options={[{ value: 'rounds', label: 'Por rodada' }, { value: 'bracket', label: 'Chave inteira' }]} />
        {view === 'rounds' ? <div className="mt-4">
            {rounds.length > 1 && <ChoiceGroup label="Rodada" value={String(round.round)} onChange={setChosen} options={rounds.map(item => ({ value: String(item.round), label: item.name }))} />}
            <h3 className="mt-4 font-serif text-xl font-bold text-[#31453b]">{round.name}</h3>
            <p className="text-sm text-[#5c5a50]">A partir de {moment(round.startsAt)}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">{round.pairings.map(pairing => <li key={pairing.id}><PairingCard pairing={pairing} mine={mine} details /></li>)}</ul>
        </div> : <div role="region" aria-label="Chave inteira. Role para os lados para ver todas as rodadas." tabIndex={0} className="mt-4 overflow-x-auto rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e]">
            <ol className="flex w-max gap-0">{rounds.map((item, index) => <li key={item.round} className="flex w-64 flex-col">
                <h3 className="pr-6 font-serif text-lg font-bold text-[#31453b]">{item.name}</h3>
                <p className="pr-6 text-xs text-[#5c5a50]">{moment(item.startsAt)}</p>
                <ol className="mt-2 flex flex-1 flex-col">{item.pairings.map(pairing => <li key={pairing.id} className="relative flex flex-1 items-center py-2">
                    <div className="w-58 min-w-0"><PairingCard pairing={pairing} mine={mine} /></div>
                    {index < rounds.length - 1 && <span aria-hidden="true" className={`absolute right-0 w-6 border-r-2 border-[#cfc4b2] ${pairing.position % 2 === 0 ? 'top-1/2 h-1/2 border-t-2' : 'bottom-1/2 h-1/2 border-b-2'}`} />}
                </li>)}</ol>
            </li>)}</ol>
        </div>}
    </div>;
}

const isMine = (entry: Entry | null, mine: string | null) => mine !== null && entry?.players.some(player => player.nickname === mine) === true;

function situation(pairing: Pairing): string {
    if (pairing.status === 'live') return 'Na mesa agora';
    if (pairing.status === 'cancelled') return 'Não disputado';
    if (pairing.status === 'finished') return pairing.outcome ?? 'Encerrado';
    if (pairing.status === 'scheduled') return moment(pairing.scheduledAt);
    return 'A definir';
}

export function PairingCard({ pairing, mine, details = false }: { pairing: Pairing; mine: string | null; details?: boolean }) {
    const own = isMine(pairing.home, mine) || isMine(pairing.away, mine);
    const played = pairing.games.length > 0;
    const single = pairing.games.length === 1 ? pairing.games[0].score : null;
    const side = (entry: Entry | null, index: 0 | 1) => {
        const won = pairing.winner === index;
        const missing = pairing.outcome === 'Folga' ? 'Folga' : pairing.status === 'finished' ? 'Ninguém' : 'A definir';
        return <div className={`flex min-h-9 items-center gap-2 px-3 py-1 ${won ? 'bg-[#eef2ea] font-bold text-[#31453b]' : pairing.winner !== null ? 'text-[#5c5a50]' : 'text-[#3c3a31]'}`}>
            <span className={`min-w-0 flex-1 break-words text-sm leading-5 ${entry ? '' : 'italic text-[#5c5a50]'}`}>{entry?.label ?? missing}{won && <span className="sr-only"> (avançou)</span>}</span>
            {played && entry && <span className="shrink-0 tabular-nums">{single && pairing.wins[0] + pairing.wins[1] === 1 ? single[index] : pairing.wins[index]}</span>}
        </div>;
    };
    return <div className={`overflow-hidden rounded-xl border bg-white ${own ? 'border-2 border-[#31453b]' : 'border-[#ded5c5]'}`}>
        <div className="divide-y divide-[#ece4d6]">{side(pairing.home, 0)}{side(pairing.away, 1)}</div>
        <p className={`border-t border-[#ece4d6] px-3 py-1 text-xs ${pairing.status === 'live' ? 'bg-[#31453b] font-semibold text-white' : 'bg-[#f3ede1] text-[#5c5a50]'}`}>{situation(pairing)}{own && ' · seu confronto'}</p>
        {details && played && (pairing.games.length > 1 || pairing.games[0].note) && <ol className="border-t border-[#ece4d6] px-3 py-2 text-xs leading-5 text-[#5c5a50]">{pairing.games.map((game, index) => <li key={game.number}>{index + 1}ª partida: {game.score ? `${game.score[0]} × ${game.score[1]}` : 'sem placar'}{game.note && ` · ${game.note}`}{game.winner === null && ' · jogada de novo'}</li>)}</ol>}
    </div>;
}
