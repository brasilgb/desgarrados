import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import AdminPagination from '@/components/admin-pagination';
import { formatDateTime } from '@/components/club/player-status';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { place, plural, signed } from '@/lib/games/ranking';

type Page<T> = { data: T[]; total: number; links: { url: string | null; label: string; active: boolean }[] };
type Player = { id: number; nickname: string; position: number | null; /** Why this person is not on the public list. */ outside: string | null; rating: number; played: number; won: number; lost: number; rate: number };
type Match = { id: number; room: string; ended_at: string; end_reason: string | null; actions: number; players: { nickname: string; team: number; winner: boolean; before: number; change: number }[]; limited: boolean; invalidated_at: string | null; reason: string | null };
type Alert = { id: number; kind: string; label: string; format: string; players: { id: number; nickname: string }[]; room: string | null; details: Record<string, number>; occurrences: number; updated_at: string | null };
type Parameters = { initial_rating: number; k_factor: number; min_matches: number; opponent_limit: number | null };
type Props = {
    enabled: boolean; privacyApproved: boolean; parameters: Parameters; filters: { format: 'individual' | 'duplas'; q: string }; rebuiltAt: string | null; historyDays: number;
    players: Page<Player>; matches: Page<Match>; alerts: { total: number; items: Alert[] };
    log: { id: number; action: string; actor: string | null; reason: string | null; at: string }[];
};

const PATH = '/admin/classificacao';
const FORMATS = { individual: 'Individual', duplas: 'Em duplas' };
const ACTIONS: Record<string, string> = {
    'ranking.enabled': 'Ativou a classificação', 'ranking.disabled': 'Desativou a classificação', 'ranking.parameters_changed': 'Mudou os parâmetros', 'ranking.rebuilt': 'Reprocessou uma classificação',
    'ranking.match_invalidated': 'Anulou um resultado', 'ranking.alert_dismissed': 'Descartou uma ocorrência', 'ranking.alert_confirmed': 'Confirmou uma ocorrência',
};
const DETAILS: Record<string, (value: number) => string> = {
    matches: value => `${plural(value, 'partida', 'partidas')} em 24 horas`, victories: value => `${plural(value, 'vitória', 'vitórias')} em 7 dias, sem derrota`, abandons: value => `${plural(value, 'abandono', 'abandonos')} em 24 horas`,
    actions: value => `${plural(value, 'jogada', 'jogadas')} antes de sair`, refused: value => `${plural(value, 'jogada recusada', 'jogadas recusadas')} na partida`,
};
const card = 'rounded-xl border border-border bg-card p-4';
const sides = (match: Match) => [0, 1].map(team => match.players.filter(player => player.team === team)).map(side => `${side.map(player => player.nickname).join(' e ')}${side[0]?.winner ? ' ★' : ''}`).join(' × ');

/** "Classificação": everything here is on the audit trail, and no account is punished by it. */
export default function RankingIndex() {
    const { enabled, privacyApproved, filters, rebuiltAt, historyDays, players, matches, alerts, log } = usePage<Props>().props;
    const [invalidating, setInvalidating] = useState<Match | null>(null);
    const [reviewing, setReviewing] = useState<{ alert: Alert; decision: 'dismissed' | 'confirmed' } | null>(null);

    return <>
        <Head title="Classificação" />
        <header>
            <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Comunidade</p>
            <h1 className="mt-1 text-3xl font-semibold">Classificação</h1>
            <p className="mt-1 text-muted-foreground">Pontos do Truco Gaúcho nas mesas públicas do salão.</p>
        </header>

        <div className="mt-6 grid gap-3 lg:grid-cols-2">
            <Toggle enabled={enabled} privacyApproved={privacyApproved} />
            <ParametersForm />
        </div>

        <section aria-labelledby="alerts-title" className={`mt-3 ${card}`}>
            <h2 id="alerts-title" className="flex flex-wrap items-center gap-2 font-semibold">Ocorrências para analisar <Badge variant={alerts.total > 0 ? 'default' : 'secondary'}>{alerts.total}</Badge></h2>
            <p className="mt-1 text-sm text-muted-foreground">São só indícios: amigos que jogam toda noite parecem iguais a contas combinadas. Nada é punido sozinho. Somem depois de {historyDays} dias.{alerts.total > alerts.items.length && ` Aqui estão as ${alerts.items.length} mais recentes.`}</p>
            {alerts.items.length > 0 && <ul className="mt-3 divide-y divide-border">{alerts.items.map(alert => <li key={alert.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 text-sm">
                    <p className="font-semibold">{alert.label}</p>
                    <p className="mt-1 break-words text-muted-foreground">{alert.players.map((player, index) => <span key={player.id}>{index > 0 && (alert.kind === 'one_sided' ? ' venceu ' : ' e ')}<Link href={`/admin/jogadores/${player.id}`} className="font-semibold text-foreground underline underline-offset-4">{player.nickname}</Link></span>)}{alert.players.length > 0 && ' · '}{[...Object.entries(alert.details).map(([key, value]) => DETAILS[key]?.(value)), alert.format, alert.room && `mesa ${alert.room.slice(0, 8)}`, alert.occurrences > 1 && `repetiu ${alert.occurrences} vezes`, formatDateTime(alert.updated_at)].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setReviewing({ alert, decision: 'dismissed' })} className="admin-button-secondary">Descartar</button><button type="button" onClick={() => setReviewing({ alert, decision: 'confirmed' })} className="admin-button-secondary">Confirmar</button></div>
            </li>)}</ul>}
        </section>

        <form method="get" action={PATH} className={`mt-6 grid gap-3 sm:grid-cols-[12rem_1fr_auto_auto] ${card}`}>
            <label className="sr-only" htmlFor="ranking-format">Modalidade</label>
            <select id="ranking-format" name="format" defaultValue={filters.format} className="min-h-10 rounded-lg border-input">{Object.entries(FORMATS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <label className="sr-only" htmlFor="ranking-q">Apelido</label>
            <input id="ranking-q" type="search" name="q" maxLength={30} defaultValue={filters.q} placeholder="Apelido" className="min-h-10 rounded-lg border-input" />
            <button className="admin-button">Buscar</button>
            <Link href={PATH} className="admin-button-secondary">Limpar</Link>
        </form>

        <div className="mt-3 grid items-start gap-3 xl:grid-cols-2">
            <section aria-labelledby="players-title" className={`min-w-0 ${card}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h2 id="players-title" className="font-semibold">{FORMATS[filters.format]}: jogadores</h2><p className="text-sm text-muted-foreground">{players.total} com pontos. {rebuiltAt ? `Reprocessada em ${formatDateTime(rebuiltAt)}.` : 'Nunca reprocessada.'}</p></div>
                    <Rebuild format={filters.format} />
                </div>
                {players.data.length === 0 ? <Empty>Ninguém com pontos nesta busca.</Empty> : <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm">
                    <caption className="sr-only">Pontuação por jogador</caption>
                    <thead className="border-b border-border text-muted-foreground"><tr>{['Posição', 'Jogador', 'Pontos', 'V / D'].map(head => <th key={head} scope="col" className="px-2 py-2">{head}</th>)}</tr></thead>
                    <tbody>{players.data.map(player => <tr key={player.id} className="border-b border-border last:border-0">
                        <td className="px-2 py-2 tabular-nums">{player.position === null ? '—' : place(player.position)}</td>
                        <td className="px-2 py-2"><Link href={`/admin/jogadores/${player.id}`} className="font-semibold underline underline-offset-4">{player.nickname}</Link>{player.outside && <span className="block text-xs text-muted-foreground">Fora da lista: {player.outside.toLowerCase()}</span>}</td>
                        <td className="px-2 py-2 font-semibold tabular-nums">{player.rating}</td>
                        <td className="whitespace-nowrap px-2 py-2 tabular-nums">{player.won} / {player.lost} <span className="text-muted-foreground">({player.rate}%)</span></td>
                    </tr>)}</tbody>
                </table></div>}
                {players.links.length > 3 && <AdminPagination links={players.links} label="Páginas de jogadores" />}
            </section>

            <section aria-labelledby="matches-title" className={`min-w-0 ${card}`}>
                <h2 id="matches-title" className="font-semibold">{FORMATS[filters.format]}: partidas</h2>
                <p className="text-sm text-muted-foreground">{matches.total} nos últimos {historyDays} dias. Só estas ainda podem ser anuladas.</p>
                {matches.data.length === 0 ? <Empty>Nenhuma partida nesta busca.</Empty> : <ul className="mt-3 divide-y divide-border">{matches.data.map(match => <li key={match.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                        <p className="break-words font-semibold">{sides(match)}</p>
                        <p className="text-muted-foreground">{formatDateTime(match.ended_at)} · {match.end_reason} · {plural(match.actions, 'jogada', 'jogadas')} · mesa {match.room.slice(0, 8)}</p>
                        <p className="tabular-nums text-muted-foreground">{match.players.map(player => `${player.nickname} ${player.before} ${signed(player.change)}`).join(', ')}</p>
                        {match.limited && <Badge variant="secondary" className="mt-1">Não valeu: limite de adversário</Badge>}
                        {match.invalidated_at && <p className="mt-1 break-words"><Badge variant="destructive">Anulada</Badge> {match.reason}</p>}
                    </div>
                    {!match.invalidated_at && <button type="button" onClick={() => setInvalidating(match)} aria-label={`Anular o resultado de ${sides(match)}`} className="admin-button-secondary shrink-0">Anular</button>}
                </li>)}</ul>}
                {matches.links.length > 3 && <AdminPagination links={matches.links} label="Páginas de partidas" />}
            </section>
        </div>

        {log.length > 0 && <section aria-labelledby="log-title" className={`mt-3 ${card}`}>
            <h2 id="log-title" className="font-semibold">Últimas intervenções</h2>
            <ul className="mt-2 divide-y divide-border text-sm">{log.map(entry => <li key={entry.id} className="break-words py-2"><span className="font-semibold">{ACTIONS[entry.action] ?? entry.action}</span> <span className="text-muted-foreground">· {entry.actor ?? 'Conta removida'} · {formatDateTime(entry.at)}{entry.reason && ` · ${entry.reason}`}</span></li>)}</ul>
        </section>}

        <ReasonDialog open={invalidating !== null} onClose={() => setInvalidating(null)} path={`${PATH}/partidas/${invalidating?.id}/anular`} title="Anular este resultado?" required button="Anular resultado" label="Justificativa"
            text={invalidating ? `${sides(invalidating)}. Todos da mesa perdem o que esta partida deu ou tirou, e as partidas seguintes são recalculadas. Não dá para desfazer.` : ''} />
        <ReasonDialog open={reviewing !== null} onClose={() => setReviewing(null)} path={`${PATH}/ocorrencias/${reviewing?.alert.id}`} data={{ decision: reviewing?.decision ?? '' }} title={reviewing?.decision === 'confirmed' ? 'Confirmar a ocorrência?' : 'Descartar a ocorrência?'} button={reviewing?.decision === 'confirmed' ? 'Confirmar' : 'Descartar'} label="Observação (opcional)"
            text={`${reviewing?.alert.label ?? ''}. Isso só registra a sua análise.${reviewing?.decision === 'confirmed' ? ' Para agir, anule os resultados abaixo ou suspenda a conta em Jogadores.' : ''}`} />
    </>;
}

const Empty = ({ children }: { children: ReactNode }) => <p className="mt-3 rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
const Spinner = () => <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />;

function Toggle({ enabled, privacyApproved }: { enabled: boolean; privacyApproved: boolean }) {
    const [sending, setSending] = useState(false);
    const send = () => router.put(`${PATH}/ativacao`, { enabled: !enabled }, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    return <section aria-labelledby="toggle-title" className={card}>
        <h2 id="toggle-title" className="flex flex-wrap items-center gap-2 font-semibold">Classificação <Badge variant={enabled ? 'default' : 'secondary'}>{enabled ? 'Ativada' : 'Desativada'}</Badge></h2>
        <p className="mt-2 text-sm text-muted-foreground">Desativada, a página pública não mostra ninguém e nenhuma partida vale pontos. Os pontos de antes ficam guardados.</p>
        {!privacyApproved && <p className="mt-2 text-sm font-semibold">O texto de privacidade sobre a classificação ainda não foi aprovado. Não ative para o público antes disso.</p>}
        <button type="button" onClick={send} disabled={sending} className={`mt-3 ${enabled ? 'admin-button-secondary' : 'admin-button'}`}>{sending && <Spinner />}{enabled ? 'Desativar a classificação' : 'Ativar a classificação'}</button>
    </section>;
}

function ParametersForm() {
    const { parameters } = usePage<Props>().props;
    const form = useForm({ initial_rating: String(parameters.initial_rating), k_factor: String(parameters.k_factor), min_matches: String(parameters.min_matches), opponent_limit: parameters.opponent_limit === null ? '' : String(parameters.opponent_limit) });
    const fields = [
        { name: 'initial_rating', label: 'Pontuação inicial', hint: 'Só para quem ainda não jogou' },
        { name: 'k_factor', label: 'Fator K', hint: 'Quanto cada partida pesa' },
        { name: 'min_matches', label: 'Mínimo de partidas', hint: 'Para aparecer na lista' },
        { name: 'opponent_limit', label: 'Limite por adversário', hint: 'Em 24 h. Vazio: sem limite' },
    ] as const;
    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(data => ({ ...data, opponent_limit: data.opponent_limit === '' ? null : data.opponent_limit }));
        form.put(`${PATH}/parametros`, { preserveScroll: true, onSuccess: () => form.setDefaults() });
    }
    return <form onSubmit={submit} aria-labelledby="parameters-title" className={card}>
        <h2 id="parameters-title" className="font-semibold">Parâmetros</h2>
        <div className="mt-2 grid grid-cols-2 gap-3">{fields.map(({ name, label, hint }) => <div key={name} className="grid content-start gap-1">
            <label htmlFor={name} className="text-sm font-medium">{label}</label>
            <input id={name} type="number" inputMode="numeric" value={form.data[name]} onChange={event => form.setData(name, event.target.value)} aria-describedby={`${name}-hint`} aria-invalid={Boolean(form.errors[name])} className="min-h-10 w-full rounded-lg border-input" />
            <p id={`${name}-hint`} className={`text-xs ${form.errors[name] ? 'text-destructive' : 'text-muted-foreground'}`}>{form.errors[name] ?? hint}</p>
        </div>)}</div>
        <button disabled={form.processing || !form.isDirty} className="admin-button mt-3">{form.processing && <Spinner />}Salvar parâmetros</button>
    </form>;
}

function Rebuild({ format }: { format: 'individual' | 'duplas' }) {
    const [sending, setSending] = useState(false);
    const send = () => router.post(`${PATH}/reprocessar`, { format }, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    return <button type="button" onClick={send} disabled={sending} title="Refaz a conta de todas as partidas guardadas. Sem erro, nada muda." className="admin-button-secondary">{sending && <Spinner />}Reprocessar</button>;
}

function ReasonDialog({ open, onClose, path, data = {}, title, text, label, button, required = false }: { open: boolean; onClose: () => void; path: string; data?: Record<string, string>; title: string; text: string; label: string; button: string; required?: boolean }) {
    const form = useForm({ reason: '' });
    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(({ reason }) => ({ ...data, reason: reason.trim() || null }));
        form.post(path, { preserveScroll: true, onSuccess: () => { form.reset(); onClose(); } });
    }
    return <Dialog open={open} onOpenChange={next => { if (!next) { form.clearErrors(); onClose(); } }}>
        <DialogContent><form onSubmit={submit} className="grid gap-4">
            <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription className="break-words">{text} Fica na auditoria.</DialogDescription></DialogHeader>
            <div className="grid gap-2">
                <label htmlFor="ranking-reason" className="text-sm font-semibold">{label}</label>
                <textarea id="ranking-reason" rows={3} maxLength={500} required={required} value={form.data.reason} onChange={event => form.setData('reason', event.target.value)} aria-invalid={Boolean(form.errors.reason)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm" />
                {form.errors.reason && <p role="alert" className="text-sm text-destructive">{form.errors.reason}</p>}
            </div>
            <DialogFooter><button type="button" onClick={onClose} className="admin-button-secondary">Voltar</button><button disabled={form.processing} className="admin-button">{form.processing && <Spinner />}{button}</button></DialogFooter>
        </form></DialogContent>
    </Dialog>;
}
