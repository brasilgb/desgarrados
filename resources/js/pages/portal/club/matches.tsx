import { Link } from '@inertiajs/react';
import AdminPagination from '@/components/admin-pagination';
import ClubShell, { ClubSection } from '@/components/club/club-shell';
import { formatDateTime } from '@/components/club/player-status';
import { signed } from '@/lib/games/ranking';

type Match = {
    id: number; ended_at: string; format: string; partner: string | null; opponents: string[]; won: boolean; score: [number, number] | null;
    /** How it ended, when not by the rules of the game. */ note: string | null;
    before: number; change: number; status: 'counted' | 'limited' | 'invalidated';
};
type Props = { nickname: string; historyDays: number; matches: { data: Match[]; total: number; links: { url: string | null; label: string; active: boolean }[] } };

const WORTH_NOTHING = { limited: 'Não valeu pontos: limite de partidas contra o mesmo adversário.', invalidated: 'Resultado anulado pela administração. Não vale pontos.' };

/** The player's matches that were worth points, and what each one changed. */
export default function ClubMatches({ nickname, historyDays, matches }: Props) {
    return <ClubShell title="Minhas partidas" nickname={nickname}>
        <ClubSection id="matches-title" title="Partidas valendo pontos" description={`Últimos ${historyDays} dias. Só você vê esta página. Depois desse prazo, os detalhes são apagados e ficam a pontuação e os totais.`}>
            {matches.data.length === 0 ? <p className="text-sm leading-6 text-stone-700">Nenhuma partida nos últimos {historyDays} dias. Valem pontos as partidas públicas do <Link href="/jogos/salao" className="font-semibold text-mate underline">salão</Link>, com a <Link href="/jogos/classificacao" className="font-semibold text-mate underline">classificação</Link> aberta.</p>
                : <ul className="grid gap-3">{matches.data.map(match => <li key={match.id} className="flex items-start justify-between gap-4 rounded-xl border border-[#e2d9c9] bg-white p-4">
                    <div className="min-w-0 text-sm leading-6 text-stone-600">
                        <p className="font-semibold text-mate"><span className={match.won ? '' : 'text-terracota-escura'}>{match.won ? 'Vitória' : 'Derrota'}</span>{match.score && !match.note && <span className="tabular-nums"> por {match.score[0]} a {match.score[1]}</span>}</p>
                        <p className="break-words">Contra {match.opponents.join(' e ')}{match.partner && `, em dupla com ${match.partner}`}</p>
                        <p>{match.format} · <time dateTime={match.ended_at}>{formatDateTime(match.ended_at)}</time>{match.note && ` · ${match.note}`}</p>
                        {match.status !== 'counted' && <p className="font-semibold text-terracota-escura">{WORTH_NOTHING[match.status]}</p>}
                    </div>
                    <p className="shrink-0 text-right tabular-nums"><span className={`block font-serif text-2xl font-bold ${match.change < 0 ? 'text-terracota-escura' : 'text-mate'}`}>{signed(match.change)}<span className="sr-only"> pontos</span></span><span className="block text-xs text-stone-600">tinha {match.before}</span></p>
                </li>)}</ul>}
            {matches.links.length > 3 && <AdminPagination links={matches.links} label="Páginas das suas partidas" />}
        </ClubSection>
    </ClubShell>;
}
