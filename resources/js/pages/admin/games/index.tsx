import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import { formatDateTime } from '@/components/club/player-status';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type MatchRow = {
    id: string; room: string; game: string; number: number; target: number | null; flor: boolean | null;
    players: { nickname: string; guest: boolean; winner: boolean }[];
    status: string; status_label: string; end_reason: string | null; score: number[] | null;
    created_at: string | null; last_action_at: string | null; ended_at: string | null; can_close: boolean;
};
type Props = {
    matches: { data: MatchRow[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
    filters: { q?: string; status?: string };
    counts: { waiting: number; playing: number; finished: number; abandoned: number };
    multiplayer: { enabled: boolean; configured: boolean };
    server: { ready: boolean; connections: number; rooms: number; uptime: number; memory_mb: number; redis: boolean; portal: boolean } | null;
};

const uptime = (seconds: number) => (seconds < 3600 ? `${Math.floor(seconds / 60)} min` : `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`);
const names = (match: MatchRow) => match.players.map(player => `${player.nickname}${player.guest ? ' (convidado)' : ''}${player.winner ? ' ★' : ''}`).join(' × ');

/** "Mesas de jogos": state of the online tables. It never shows cards, not even of ended matches. */
export default function GameRoomsIndex() {
    const { matches, filters, counts, multiplayer, server } = usePage<Props>().props;
    const [closing, setClosing] = useState<MatchRow | null>(null);
    const toggle = useForm({ enabled: !multiplayer.enabled });
    const tiles = [
        { label: 'Aguardando jogadores', value: counts.waiting },
        { label: 'Em andamento', value: counts.playing },
        { label: 'Conexões ativas', value: server ? server.connections : '—' },
        { label: 'Concluídas', value: counts.finished },
        { label: 'Abandonadas', value: counts.abandoned },
    ];
    const closeButton = (match: MatchRow) => match.can_close && <button type="button" onClick={() => setClosing(match)} className="admin-button-secondary" aria-label={`Encerrar partida de ${names(match)}`}>Encerrar</button>;

    return <>
        <Head title="Mesas de jogos" />
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Comunidade</p>
                <h1 className="mt-1 text-3xl font-semibold">Mesas de jogos</h1>
                <p className="mt-1 text-muted-foreground">Mesas online privadas do Clube Desgarrados.</p>
            </div>
            <button type="button" onClick={() => router.reload()} className="admin-button-secondary"><RefreshCw aria-hidden="true" className="size-4" />Atualizar</button>
        </header>

        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {tiles.map(tile => <div key={tile.label} className="rounded-xl border border-border bg-card p-4"><dt className="text-sm text-muted-foreground">{tile.label}</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{tile.value}</dd></div>)}
        </dl>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <section aria-labelledby="server-title" className="rounded-xl border border-border bg-card p-4">
                <h2 id="server-title" className="flex flex-wrap items-center gap-2 font-semibold">Servidor de jogos <Badge variant={server?.ready ? 'default' : 'destructive'}>{!server ? 'Sem resposta' : server.ready ? 'Funcionando' : 'Com problema'}</Badge></h2>
                <p className="mt-2 text-sm text-muted-foreground">{server
                    ? `No ar há ${uptime(server.uptime)}, ${server.memory_mb} MB de memória, ${server.rooms} mesa(s) aberta(s). Redis: ${server.redis ? 'ok' : 'sem resposta'}. Comunicação com o portal: ${server.portal ? 'ok' : 'sem resposta'}.`
                    : multiplayer.configured ? 'O servidor está parado ou inacessível. O resto do portal e o jogo contra o computador continuam funcionando.' : 'Falta configurar GAMES_INTERNAL_SECRET. Veja docs/mesas-online.md.'}</p>
            </section>
            <form onSubmit={event => { event.preventDefault(); toggle.transform(() => ({ enabled: !multiplayer.enabled })); toggle.put('/admin/mesas/multiplayer', { preserveScroll: true }); }} className="rounded-xl border border-border bg-card p-4">
                <h2 className="flex flex-wrap items-center gap-2 font-semibold">Mesas online <Badge variant={multiplayer.enabled ? 'default' : 'secondary'}>{multiplayer.enabled ? 'Ativadas' : 'Desativadas'}</Badge></h2>
                <p className="mt-2 text-sm text-muted-foreground">Desativar impede novas mesas, entradas e revanches. As partidas em andamento vão até o fim.</p>
                <button disabled={toggle.processing} className={`mt-3 ${multiplayer.enabled ? 'admin-button-secondary' : 'admin-button'}`}>{toggle.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{multiplayer.enabled ? 'Desativar mesas online' : 'Ativar mesas online'}</button>
            </form>
        </div>

        <form method="get" action="/admin/mesas" className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[1fr_14rem_auto_auto]">
            <label className="sr-only" htmlFor="games-search">Buscar mesa</label>
            <input id="games-search" type="search" name="q" defaultValue={filters.q} placeholder="Apelido ou código da mesa" className="min-h-10 rounded-lg border-input" />
            <label className="sr-only" htmlFor="games-status">Filtrar por situação</label>
            <select id="games-status" name="status" defaultValue={filters.status ?? ''} className="min-h-10 rounded-lg border-input">
                <option value="">Todas as situações</option>
                <option value="waiting">Aguardando</option>
                <option value="playing">Em andamento</option>
                <option value="finished">Concluídas</option>
                <option value="abandoned">Abandonadas</option>
                <option value="cancelled">Canceladas</option>
            </select>
            <button className="admin-button">Buscar</button>
            <Link href="/admin/mesas" className="admin-button-secondary">Limpar</Link>
        </form>
        <p role="status" className="mt-4 text-sm text-muted-foreground">{matches.total} {matches.total === 1 ? 'partida encontrada' : 'partidas encontradas'}.</p>

        {matches.data.length === 0 ? <div className="mt-3 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">{filters.q || filters.status ? 'Nenhuma partida corresponde a esses filtros.' : 'Ainda não há mesas.'}</div> : <>
            <ul className="mt-3 grid gap-3 xl:hidden">
                {matches.data.map(match => <li key={match.id} className="rounded-xl border border-border bg-card p-4 text-sm">
                    <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words font-semibold">{names(match)}</p><StatusBadge match={match} /></div>
                    <p className="mt-1 text-muted-foreground">{match.game}, {match.target} tentos, {match.flor ? 'com' : 'sem'} flor · mesa {match.room.slice(0, 8)} · {match.number}ª partida</p>
                    <p className="mt-1 text-muted-foreground">{match.score ? `Placar ${match.score.join(' × ')}. ` : ''}{match.end_reason ?? `Última jogada: ${formatDateTime(match.last_action_at)}`}</p>
                    <div className="mt-3 empty:hidden">{closeButton(match)}</div>
                </li>)}
            </ul>
            <div className="mt-3 hidden overflow-x-auto rounded-xl border border-border bg-card xl:block">
                <table className="w-full text-left text-sm">
                    <caption className="sr-only">Partidas das mesas online</caption>
                    <thead className="border-b border-border bg-muted text-muted-foreground"><tr>{['Jogadores', 'Mesa', 'Regras', 'Situação', 'Placar', 'Criada', 'Última jogada', ''].map((head, index) => <th key={index} scope="col" className="px-4 py-3">{head || <span className="sr-only">Ações</span>}</th>)}</tr></thead>
                    <tbody>{matches.data.map(match => <tr key={match.id} className="border-b border-border last:border-0">
                        <td className="max-w-72 break-words px-4 py-3 font-semibold">{names(match)}</td>
                        <td className="whitespace-nowrap px-4 py-3"><code>{match.room.slice(0, 8)}</code> · {match.number}ª</td>
                        <td className="whitespace-nowrap px-4 py-3">{match.target} · {match.flor ? 'com flor' : 'sem flor'}</td>
                        <td className="px-4 py-3"><StatusBadge match={match} />{match.end_reason && <span className="mt-1 block text-xs text-muted-foreground">{match.end_reason}</span>}</td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums">{match.score ? match.score.join(' × ') : '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(match.created_at)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(match.last_action_at)}</td>
                        <td className="px-4 py-3 text-right">{closeButton(match)}</td>
                    </tr>)}</tbody>
                </table>
            </div>
        </>}
        <div className="mt-5"><AdminPagination links={matches.links} label="Paginação de partidas" /></div>
        <CloseDialog match={closing} onClose={() => setClosing(null)} />
    </>;
}

function StatusBadge({ match }: { match: MatchRow }) {
    return <Badge variant={match.status === 'playing' ? 'default' : match.status === 'abandoned' ? 'destructive' : 'secondary'} className="shrink-0">{match.status_label}</Badge>;
}

function CloseDialog({ match, onClose }: { match: MatchRow | null; onClose: () => void }) {
    const form = useForm({ reason: '' });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(`/admin/mesas/${match!.room}/encerrar`, { preserveScroll: true, onSuccess: () => { form.reset(); onClose(); } });
    }

    return <Dialog open={match !== null} onOpenChange={open => { if (!open) onClose(); }}>
        {match && <DialogContent>
            <form onSubmit={submit} className="grid gap-4">
                <DialogHeader><DialogTitle>Encerrar esta partida?</DialogTitle><DialogDescription>{names(match)}. A partida termina sem vencedor, e os jogadores são avisados. A ação e o motivo ficam na auditoria.</DialogDescription></DialogHeader>
                <div className="grid gap-2">
                    <label htmlFor="close-reason" className="text-sm font-semibold">Motivo</label>
                    <textarea id="close-reason" rows={3} maxLength={500} value={form.data.reason} onChange={event => form.setData('reason', event.target.value)} aria-invalid={Boolean(form.errors.reason)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm" />
                    {form.errors.reason && <p role="alert" className="text-sm text-destructive">{form.errors.reason}</p>}
                </div>
                <DialogFooter><button type="button" onClick={onClose} className="admin-button-secondary">Voltar</button><button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}Encerrar partida</button></DialogFooter>
            </form>
        </DialogContent>}
    </Dialog>;
}
