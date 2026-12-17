import { Link, usePage } from '@inertiajs/react';
import { CalendarClock, Trophy, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import TableShell, { secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/games/ranking';
import { day, moment, phaseLabel, seriesLabel, titleOf, type TournamentCard } from '@/lib/games/tournaments';

type Props = { current: TournamentCard[]; past: (TournamentCard & { champion: string | null })[] };

const PATH = '/jogos/campeonatos';

/** Every championship the administration published, by what one can do with it now. */
export default function Tournaments() {
    const { current, past } = usePage<Props>().props;
    const groups = [
        { id: 'open', title: 'Inscrições abertas', items: current.filter(item => item.phase === 'open') },
        { id: 'running', title: 'Em andamento', items: current.filter(item => item.phase === 'running') },
        { id: 'scheduled', title: 'Próximos', items: current.filter(item => item.phase === 'scheduled' || item.phase === 'closed') },
    ].filter(group => group.items.length > 0);

    return <TableShell title="Campeonatos de Truco" eyebrow="Truco Gaúcho" crumb="Campeonatos" path={PATH} indexable={current.length + past.length > 0} description="Campeonatos gratuitos de Truco Gaúcho do Clube Desgarrados: inscrições, chaves e resultados." intro="Eliminatórias gratuitas, individuais e em duplas, valendo só a glória.">
        <div className="space-y-8">
            {groups.map(group => <section key={group.id} aria-labelledby={`${group.id}-title`}>
                <h2 id={`${group.id}-title`} className="font-serif text-2xl font-bold text-mate">{group.title}</h2>
                <ul className="mt-3 grid gap-4 md:grid-cols-2">{group.items.map(item => <Card key={item.slug} item={item} />)}</ul>
            </section>)}
            {groups.length === 0 && <div className="rounded-2xl border border-linha bg-papel p-6 text-center"><h2 className="font-serif text-xl font-bold text-mate">Nenhum campeonato marcado agora</h2><p className="mt-2 text-[#5c5a50]">Quando um for aberto, ele aparece aqui. Enquanto isso, dá para treinar.</p><Button asChild variant="outline" className={`mt-4 ${secondaryButton}`}><Link href="/jogos/truco-gaucho">Jogar Truco</Link></Button></div>}
            {past.length > 0 && <section aria-labelledby="past-title">
                <h2 id="past-title" className="font-serif text-2xl font-bold text-mate">Encerrados</h2>
                <ul className="mt-3 grid gap-4 md:grid-cols-2">{past.map(item => <Card key={item.slug} item={item}>
                    <p className="flex items-center gap-2"><Trophy aria-hidden="true" className="h-4 w-4 shrink-0 text-terracota-escura" />{item.phase === 'cancelled' ? 'Cancelado pela organização' : item.champion ? <span className="min-w-0 break-words">{item.pairs ? 'Campeões' : 'Campeão'}: <strong>{item.champion}</strong></span> : 'Terminou sem campeão'}</p>
                </Card>)}</ul>
            </section>}
        </div>
    </TableShell>;
}

function Card({ item, children }: { item: TournamentCard; children?: ReactNode }) {
    const free = item.capacity - item.confirmed;
    const when = item.phase === 'open' ? `Inscrições até ${moment(item.registrationClosesAt)}` : item.phase === 'scheduled' ? `Inscrições a partir de ${moment(item.registrationOpensAt)}` : item.finishedAt ? day(item.finishedAt) : `Início: ${moment(item.startsAt)}`;
    return <li className="relative flex flex-col gap-2 rounded-2xl border border-linha bg-white p-5 text-sm text-[#3c3a31] hover:border-mate">
        <p><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${item.phase === 'open' && !item.suspended ? 'bg-mate text-white' : 'bg-areia text-mate'}`}>{phaseLabel(item)}</span></p>
        <h3 className="break-words font-serif text-xl font-bold text-mate"><Link href={`${PATH}/${item.slug}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-terracota">{titleOf(item)}</Link></h3>
        <p>{item.formatLabel} · {item.config} {seriesLabel(item.bestOf).replace(/^./, letter => letter.toUpperCase())}.</p>
        <p className="flex items-center gap-2"><CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0 text-terracota-escura" />{when}</p>
        {children ?? <p className="flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4 shrink-0 text-terracota-escura" />{item.confirmed} de {item.capacity} {item.pairs ? 'duplas' : 'vagas'}{item.phase === 'open' && ` · ${free > 0 ? plural(free, 'livre', 'livres') : 'lotado'}`}</p>}
    </li>;
}
