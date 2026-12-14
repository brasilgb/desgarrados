import { Head, Link, usePage } from '@inertiajs/react';
import AdminPagination from '@/components/admin-pagination';
import PlayerAvatar from '@/components/club/player-avatar';
import { PlayerStatusBadge, formatDate, formatDateTime, type PlayerStatus } from '@/components/club/player-status';

type PlayerRow = {
    id: number;
    nickname: string;
    name: string;
    email: string;
    status: PlayerStatus;
    created_at: string | null;
    last_seen_at: string | null;
};
type Props = {
    players: { data: PlayerRow[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
    filters: { q?: string; status?: string; sort: string };
    counts: { total: number; suspended: number };
};

/** "Jogadores": player accounts of the games club. Search, filter and open a player to moderate. */
export default function PlayersIndex() {
    const { players, filters, counts } = usePage<Props>().props;
    const filtered = Boolean(filters.q || filters.status);

    return <>
        <Head title="Jogadores" />
        <header>
            <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Comunidade</p>
            <h1 className="mt-1 text-3xl font-semibold">Jogadores</h1>
            <p className="mt-1 text-muted-foreground">Contas do Clube Desgarrados: {counts.total} no total{counts.suspended > 0 ? `, ${counts.suspended} suspensa${counts.suspended > 1 ? 's' : ''}` : ''}.</p>
        </header>

        <form method="get" action="/admin/jogadores" className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_auto_auto]">
            <label className="sr-only" htmlFor="players-search">Buscar jogador</label>
            <input id="players-search" type="search" name="q" defaultValue={filters.q} placeholder="Apelido, nome ou e-mail" className="min-h-10 rounded-lg border-input sm:col-span-2 xl:col-span-1" />
            <label className="sr-only" htmlFor="players-status">Filtrar por situação</label>
            <select id="players-status" name="status" defaultValue={filters.status ?? ''} className="min-h-10 rounded-lg border-input">
                <option value="">Todas as situações</option>
                <option value="active">Ativas</option>
                <option value="unverified">E-mail não confirmado</option>
                <option value="suspended">Suspensas</option>
            </select>
            <label className="sr-only" htmlFor="players-sort">Ordenar</label>
            <select id="players-sort" name="sort" defaultValue={filters.sort} className="min-h-10 rounded-lg border-input">
                <option value="recent">Cadastro mais recente</option>
                <option value="oldest">Cadastro mais antigo</option>
                <option value="nickname">Apelido (A–Z)</option>
                <option value="activity">Atividade recente</option>
            </select>
            <button className="admin-button">Buscar</button>
            <Link href="/admin/jogadores" className="admin-button-secondary">Limpar</Link>
        </form>

        <p role="status" className="mt-4 text-sm text-muted-foreground">{players.total} {players.total === 1 ? 'jogador encontrado' : 'jogadores encontrados'}{filtered ? ' com esses filtros' : ''}.</p>

        {players.data.length === 0 ? <div className="mt-3 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">
            {filtered ? 'Nenhum jogador corresponde a esses filtros.' : 'Ainda não há jogadores cadastrados. As contas criadas em /clube/cadastro aparecem aqui.'}
        </div> : <>
            {/* Cards below lg (the sidebar leaves little room on tablets), table from lg up: same data. */}
            <ul className="mt-3 grid gap-3 lg:hidden">
                {players.data.map(player => <li key={player.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start gap-3">
                        <PlayerAvatar nickname={player.nickname} size="sm" />
                        <div className="min-w-0 flex-1">
                            <Link href={`/admin/jogadores/${player.id}`} className="break-all font-semibold text-primary underline underline-offset-2">{player.nickname}</Link>
                            <p className="break-words text-sm">{player.name}</p>
                            <p className="break-all text-sm text-muted-foreground">{player.email}</p>
                        </div>
                        <PlayerStatusBadge status={player.status} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <div><dt className="font-semibold">Cadastro</dt><dd>{formatDate(player.created_at)}</dd></div>
                        <div><dt className="font-semibold">Última atividade</dt><dd>{formatDateTime(player.last_seen_at)}</dd></div>
                    </dl>
                </li>)}
            </ul>
            <div className="mt-3 hidden overflow-x-auto rounded-xl border border-border bg-card lg:block">
                <table className="w-full text-left text-sm">
                    <caption className="sr-only">Jogadores do Clube Desgarrados</caption>
                    <thead className="border-b border-border bg-muted text-muted-foreground">
                        <tr>
                            <th scope="col" className="px-4 py-3">Apelido</th>
                            <th scope="col" className="px-4 py-3">Nome</th>
                            <th scope="col" className="px-4 py-3">E-mail</th>
                            <th scope="col" className="px-4 py-3">Cadastro</th>
                            <th scope="col" className="px-4 py-3">Situação</th>
                            <th scope="col" className="px-4 py-3">Última atividade</th>
                        </tr>
                    </thead>
                    <tbody>
                        {players.data.map(player => <tr key={player.id} className="border-b border-border last:border-0">
                            <td className="px-4 py-3"><Link href={`/admin/jogadores/${player.id}`} className="inline-flex items-center gap-2 font-semibold text-primary underline underline-offset-2"><PlayerAvatar nickname={player.nickname} size="sm" />{player.nickname}</Link></td>
                            <td className="max-w-48 px-4 py-3 break-words">{player.name}</td>
                            <td className="max-w-64 px-4 py-3 break-all">{player.email}</td>
                            <td className="whitespace-nowrap px-4 py-3">{formatDate(player.created_at)}</td>
                            <td className="px-4 py-3"><PlayerStatusBadge status={player.status} /></td>
                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(player.last_seen_at)}</td>
                        </tr>)}
                    </tbody>
                </table>
            </div>
        </>}
        <div className="mt-5"><AdminPagination links={players.links} label="Paginação de jogadores" /></div>
    </>;
}
