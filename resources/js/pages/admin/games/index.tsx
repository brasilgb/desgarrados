import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import { formatDateTime } from '@/components/club/player-status';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type MatchRow = {
    id: string; room: string; game: string; format: string; seats: number; visibility: string; number: number; target: number | null; flor: boolean | null;
    players: { nickname: string; guest: boolean; team: number; winner: boolean; /** Ended the match by leaving. */ left: boolean; online: boolean }[];
    status: string; status_label: string; end_reason: string | null; score: number[] | null;
    created_at: string | null; last_action_at: string | null; ended_at: string | null; can_close: boolean;
};
type ReportRow = { id: number; nickname: string; /** Nickname now, or null for a guest. */ current: string | null; player: number | null; suspended: boolean; reasons: { label: string; total: number }[]; since: string | null };
type Props = {
    matches: { data: MatchRow[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
    filters: { q?: string; status?: string; visibility?: string; format?: string };
    counts: Record<'waiting_public' | 'waiting_private' | 'playing_public' | 'playing_private' | 'playing_tournament' | 'finished' | 'abandoned' | 'active_individual' | 'active_pairs', number>;
    /** Ended matches older than this are deleted, so the totals are of this period. */
    historyDays: number;
    reports: { total: number; items: ReportRow[] };
    multiplayer: { enabled: boolean; lobby: boolean; configured: boolean };
    server: { ready: boolean; connections: number; players: number; rooms: number; uptime: number; memory_mb: number; redis: boolean; portal: boolean } | null;
};

const uptime = (seconds: number) => (seconds < 3600 ? `${Math.floor(seconds / 60)} min` : `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`);
/** Partners together: "ana e bia ★ × caio e davi". */
const names = (match: MatchRow) => [0, 1].map(team => match.players.filter(player => player.team === team)).filter(side => side.length > 0)
    .map(side => `${side.map(player => `${player.nickname}${player.guest ? ' (convidado)' : ''}${player.left ? ' (saiu)' : ''}`).join(' e ')}${side.some(player => player.winner) ? ' ★' : ''}`).join(' × ');
/** Of a table still open: places taken and who is really there. */
const presence = (match: MatchRow) => (match.can_close ? `${match.players.length} de ${match.seats} lugares · ${match.players.filter(player => player.online).length} conectado(s)` : null);

/** "Mesas de jogos": state of the online tables. It never shows cards, not even of ended matches. */
export default function GameRoomsIndex() {
    const { matches, filters, counts, historyDays, reports, multiplayer, server } = usePage<Props>().props;
    const [closing, setClosing] = useState<MatchRow | null>(null);
    const tiles = [
        { label: 'Jogadores conectados', value: server ? server.players : '—', note: server ? `${server.connections} conexão(ões) no total` : 'Servidor sem resposta' },
        { label: 'Públicas aguardando', value: counts.waiting_public, note: `${counts.waiting_private} privada(s) aguardando` },
        { label: 'Públicas em andamento', value: counts.playing_public, note: `${counts.playing_tournament} de campeonato` },
        { label: 'Privadas em andamento', value: counts.playing_private },
        { label: 'Mesas em duplas', value: counts.active_pairs, note: `Abertas agora · ${counts.active_individual} individual(is)` },
        { label: 'Partidas finalizadas', value: counts.finished, note: `Últimos ${historyDays} dias · ${counts.abandoned} abandonada(s)` },
        { label: 'Denúncias pendentes', value: reports.total },
    ];
    const closeButton = (match: MatchRow) => match.can_close && <button type="button" onClick={() => setClosing(match)} className="admin-button-secondary" aria-label={`Encerrar partida de ${names(match)}`}>Encerrar</button>;

    return <>
        <Head title="Mesas de jogos" />
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Comunidade</p>
                <h1 className="mt-1 text-3xl font-semibold">Mesas de jogos</h1>
                <p className="mt-1 text-muted-foreground">Salão e mesas privadas do Clube Desgarrados.</p>
            </div>
            <button type="button" onClick={() => router.reload()} className="admin-button-secondary"><RefreshCw aria-hidden="true" className="size-4" />Atualizar</button>
        </header>

        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
            {tiles.map(tile => <div key={tile.label} className="rounded-xl border border-border bg-card p-4"><dt className="text-sm text-muted-foreground">{tile.label}</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{tile.value}</dd>{tile.note && <dd className="mt-1 text-xs text-muted-foreground">{tile.note}</dd>}</div>)}
        </dl>

        <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <section aria-labelledby="server-title" className="rounded-xl border border-border bg-card p-4">
                <h2 id="server-title" className="flex flex-wrap items-center gap-2 font-semibold">Servidor de jogos <Badge variant={server?.ready ? 'default' : 'destructive'}>{!server ? 'Sem resposta' : server.ready ? 'Funcionando' : 'Com problema'}</Badge></h2>
                <p className="mt-2 text-sm text-muted-foreground">{server
                    ? `No ar há ${uptime(server.uptime)}, ${server.memory_mb} MB de memória, ${server.rooms} mesa(s) aberta(s). Redis: ${server.redis ? 'ok' : 'sem resposta'}. Comunicação com o portal: ${server.portal ? 'ok' : 'sem resposta'}.`
                    : multiplayer.configured ? 'O servidor está parado ou inacessível. O resto do portal e o jogo contra o computador continuam funcionando.' : 'Falta configurar GAMES_INTERNAL_SECRET. Veja docs/mesas-online.md.'}</p>
            </section>
            <Switch title="Mesas online" path="/admin/mesas/multiplayer" enabled={multiplayer.enabled} on="Ativadas" off="Desativadas" action={multiplayer.enabled ? 'Desativar mesas online' : 'Ativar mesas online'} text="Desativar impede novas mesas, entradas e revanches. As partidas em andamento vão até o fim." />
            <Switch title="Salão público" path="/admin/mesas/salao" enabled={multiplayer.lobby} on="Aberto" off="Fechado" action={multiplayer.lobby ? 'Fechar o salão' : 'Abrir o salão'} text={`Fechar encerra as mesas públicas que aguardam. Mesas privadas continuam funcionando.${multiplayer.lobby && !multiplayer.enabled ? ' Com as mesas online desativadas, o salão também aparece fechado.' : ''}`} />
        </div>
        <Reports reports={reports} />

        <form method="get" action="/admin/mesas" className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_12rem_auto_auto]">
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
            <label className="sr-only" htmlFor="games-visibility">Filtrar por tipo de mesa</label>
            <select id="games-visibility" name="visibility" defaultValue={filters.visibility ?? ''} className="min-h-10 rounded-lg border-input">
                <option value="">Públicas e privadas</option>
                <option value="public">Públicas</option>
                <option value="tournament">De campeonato</option>
                <option value="private">Privadas</option>
            </select>
            <label className="sr-only" htmlFor="games-format">Filtrar por modalidade</label>
            <select id="games-format" name="format" defaultValue={filters.format ?? ''} className="min-h-10 rounded-lg border-input">
                <option value="">Todas as modalidades</option>
                <option value="individual">Individual</option>
                <option value="duplas">Em duplas</option>
            </select>
            <button className="admin-button">Buscar</button>
            <Link href="/admin/mesas" className="admin-button-secondary">Limpar</Link>
        </form>
        <p role="status" className="mt-4 text-sm text-muted-foreground">{matches.total} {matches.total === 1 ? 'partida encontrada' : 'partidas encontradas'}.</p>

        {matches.data.length === 0 ? <div className="mt-3 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center text-muted-foreground">{filters.q || filters.status || filters.visibility || filters.format ? 'Nenhuma partida corresponde a esses filtros.' : 'Ainda não há mesas.'}</div> : <>
            <ul className="mt-3 grid gap-3 xl:hidden">
                {matches.data.map(match => <li key={match.id} className="rounded-xl border border-border bg-card p-4 text-sm">
                    <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words font-semibold">{names(match)}</p><StatusBadge match={match} /></div>
                    <p className="mt-1 text-muted-foreground">{match.game} · {match.format.toLowerCase()}, {match.target} tentos, {match.flor ? 'com' : 'sem'} flor · {match.visibility.toLowerCase()} · mesa {match.room.slice(0, 8)} · {match.number}ª partida</p>
                    {presence(match) && <p className="mt-1 text-muted-foreground">{presence(match)}</p>}
                    <p className="mt-1 text-muted-foreground">{match.score ? `Placar ${match.score.join(' × ')}. ` : ''}{match.end_reason ?? `Última jogada: ${formatDateTime(match.last_action_at)}`}</p>
                    <div className="mt-3 empty:hidden">{closeButton(match)}</div>
                </li>)}
            </ul>
            <div className="mt-3 hidden overflow-x-auto rounded-xl border border-border bg-card xl:block">
                <table className="w-full text-left text-sm">
                    <caption className="sr-only">Partidas das mesas online</caption>
                    <thead className="border-b border-border bg-muted text-muted-foreground"><tr>{['Jogadores', 'Mesa', 'Regras', 'Situação', 'Placar', 'Criada', 'Última jogada', ''].map((head, index) => <th key={index} scope="col" className="px-4 py-3">{head || <span className="sr-only">Ações</span>}</th>)}</tr></thead>
                    <tbody>{matches.data.map(match => <tr key={match.id} className="border-b border-border last:border-0">
                        <td className="max-w-72 break-words px-4 py-3 font-semibold">{names(match)}{presence(match) && <span className="block text-xs font-normal text-muted-foreground">{presence(match)}</span>}</td>
                        <td className="whitespace-nowrap px-4 py-3"><code>{match.room.slice(0, 8)}</code> · {match.number}ª<span className="block text-xs text-muted-foreground">{match.visibility}</span></td>
                        <td className="whitespace-nowrap px-4 py-3">{match.target} · {match.flor ? 'com flor' : 'sem flor'}<span className="block text-xs text-muted-foreground">{match.format}</span></td>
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

function Switch({ title, path, enabled, on, off, action, text }: { title: string; path: string; enabled: boolean; on: string; off: string; action: string; text: string }) {
    const form = useForm({});
    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(() => ({ enabled: !enabled }));
        form.put(path, { preserveScroll: true });
    }
    return <form onSubmit={submit} className="rounded-xl border border-border bg-card p-4">
        <h2 className="flex flex-wrap items-center gap-2 font-semibold">{title} <Badge variant={enabled ? 'default' : 'secondary'}>{enabled ? on : off}</Badge></h2>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        <button disabled={form.processing} className={`mt-3 ${enabled ? 'admin-button-secondary' : 'admin-button'}`}>{form.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{action}</button>
    </form>;
}

type Decision = 'dismissed' | 'renamed' | 'suspended';
const DECISIONS: Record<Decision, { title: string; text: string; button: string }> = {
    dismissed: { title: 'Descartar as denúncias?', text: 'O apelido continua como está.', button: 'Descartar' },
    renamed: { title: 'Trocar o apelido?', text: 'A pessoa recebe um apelido neutro, inclusive nas mesas, e pode escolher outro. O apelido recusado não pode mais ser usado.', button: 'Trocar apelido' },
    suspended: { title: 'Suspender a conta?', text: 'A pessoa sai das mesas e não entra mais no portal até ser reativada em Jogadores. O apelido continua como está.', button: 'Suspender conta' },
};

/** Reported nicknames, one line each. Who reported is never shown. */
function Reports({ reports }: { reports: Props['reports'] }) {
    const [deciding, setDeciding] = useState<{ report: ReportRow; decision: Decision } | null>(null);
    if (reports.total === 0) return null;
    return <section aria-labelledby="reports-title" className="mt-3 rounded-xl border border-border bg-card p-4">
        <h2 id="reports-title" className="font-semibold">Denúncias de apelido</h2>
        {reports.total > reports.items.length && <p className="mt-1 text-sm text-muted-foreground">As {reports.items.length} mais antigas de {reports.total}.</p>}
        <ul className="mt-3 divide-y divide-border">
            {reports.items.map(report => <li key={report.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 text-sm">
                    <p className="break-words font-semibold">{report.player ? <Link href={`/admin/jogadores/${report.player}`} className="underline underline-offset-4">{report.nickname}</Link> : `${report.nickname} (convidado)`}{report.current && report.current !== report.nickname && <span className="font-normal text-muted-foreground"> · agora {report.current}</span>}{report.suspended && <Badge variant="destructive" className="ml-2">Conta suspensa</Badge>}</p>
                    <p className="mt-1 text-muted-foreground">{report.reasons.map(reason => `${reason.label} (${reason.total})`).join(', ')} · desde {formatDateTime(report.since)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(['dismissed', 'renamed', ...(report.player && !report.suspended ? ['suspended'] : [])] as Decision[]).map(decision => <button key={decision} type="button" className="admin-button-secondary" aria-label={`${DECISIONS[decision].button}: ${report.nickname}`} onClick={() => setDeciding({ report, decision })}>{DECISIONS[decision].button}</button>)}
                </div>
            </li>)}
        </ul>
        <DecisionDialog deciding={deciding} onClose={() => setDeciding(null)} />
    </section>;
}

function DecisionDialog({ deciding, onClose }: { deciding: { report: ReportRow; decision: Decision } | null; onClose: () => void }) {
    const form = useForm({ reason: '' });
    const text = deciding && DECISIONS[deciding.decision];

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(({ reason }) => ({ decision: deciding!.decision, reason: reason || null }));
        form.post(`/admin/mesas/denuncias/${deciding!.report.id}`, { preserveScroll: true, onSuccess: () => { form.reset(); onClose(); } });
    }

    return <Dialog open={deciding !== null} onOpenChange={open => { if (!open) onClose(); }}>
        {deciding && text && <DialogContent>
            <form onSubmit={submit} className="grid gap-4">
                <DialogHeader><DialogTitle>{text.title}</DialogTitle><DialogDescription className="break-words">“{deciding.report.nickname}”. {text.text} A decisão fica na auditoria.</DialogDescription></DialogHeader>
                {deciding.decision === 'suspended' && <div className="grid gap-2">
                    <label htmlFor="decision-reason" className="text-sm font-semibold">Motivo</label>
                    <textarea id="decision-reason" rows={3} maxLength={500} value={form.data.reason} onChange={event => form.setData('reason', event.target.value)} aria-invalid={Boolean(form.errors.reason)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm" />
                    {form.errors.reason && <p role="alert" className="text-sm text-destructive">{form.errors.reason}</p>}
                </div>}
                <DialogFooter><button type="button" onClick={onClose} className="admin-button-secondary">Voltar</button><button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{text.button}</button></DialogFooter>
            </form>
        </DialogContent>}
    </Dialog>;
}
