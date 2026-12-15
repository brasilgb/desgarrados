import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminPagination from '@/components/admin-pagination';
import { Badge } from '@/components/ui/badge';
import { moment, phaseLabel, titleOf, type TournamentCard } from '@/lib/games/tournaments';

type Props = {
    filters: { status?: string };
    tournaments: { data: (TournamentCard & { incidents: number })[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
};

const STATUSES = { draft: 'Rascunho', published: 'Publicado', drawn: 'Chaves geradas', running: 'Em andamento', finished: 'Encerrado', cancelled: 'Cancelado' };

export default function AdminTournaments() {
    const { tournaments, filters } = usePage<Props>().props;
    return <>
        <Head title="Campeonatos" />
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Comunidade</p>
                <h1 className="mt-1 text-3xl font-semibold">Campeonatos</h1>
                <p className="mt-1 text-muted-foreground">Um campeonato só aparece no portal depois de publicado.</p>
            </div>
            <Link href="/admin/campeonatos/novo" className="admin-button">Novo campeonato</Link>
        </header>
        <div className="mt-6 max-w-xs"><label htmlFor="tournament-status" className="text-sm font-medium">Situação</label>
            <select id="tournament-status" value={filters.status ?? ''} onChange={event => router.get('/admin/campeonatos', event.target.value ? { status: event.target.value } : {}, { preserveState: true })} className="mt-1 min-h-10 w-full rounded-lg border-input"><option value="">Todas</option>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        {tournaments.data.length === 0 ? <p className="mt-3 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">{filters.status ? 'Nenhum campeonato nesta situação.' : 'Nenhum campeonato ainda.'}</p>
            : <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">{tournaments.data.map(item => <li key={item.slug} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 text-sm"><h2 className="break-words text-base font-semibold"><Link href={`/admin/campeonatos/${item.slug}`} className="underline underline-offset-4">{titleOf(item)}</Link></h2><p className="mt-1 text-muted-foreground">{item.formatLabel} · {item.confirmed} de {item.capacity} {item.pairs ? 'duplas' : 'inscritos'} · início em {moment(item.startsAt)}</p></div>
                <div className="flex flex-wrap gap-2">{item.incidents > 0 && <Badge variant="destructive">{item.incidents} {item.incidents === 1 ? 'ocorrência' : 'ocorrências'}</Badge>}<Badge variant={item.phase === 'running' || item.phase === 'open' ? 'default' : 'secondary'}>{phaseLabel(item)}</Badge></div>
            </li>)}</ul>}
        <AdminPagination links={tournaments.links.length > 3 ? tournaments.links : []} />
    </>;
}
