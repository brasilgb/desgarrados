import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { formatDateTime } from '@/components/club/player-status';
import { useFresh } from '@/components/tournaments/my-situation';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { hour, moment, phaseLabel, seriesLabel, titleOf, type Pairing, type Round, type TournamentPage } from '@/lib/games/tournaments';

type Live = { deadline: string | null; present: number; expected: number; room: string | null; playing: boolean };
type Incident = { id: number; label: string; details: Record<string, unknown>; pairing: { id: number; round: number; position: number } | null; at: string | null; reviewedAt: string | null; note: string | null };
type Props = {
    tournament: TournamentPage & { rulesPreview: string | null }; status: 'draft' | 'published' | 'drawn' | 'running' | 'finished' | 'cancelled'; editable: boolean; multiplayer: 'available' | 'disabled' | 'offline';
    pending: { id: number; label: string; invited: string | null }[]; live: Record<string, Live>; incidents: Incident[];
    log: { id: number; action: string; actor: string | null; reason: string | null; at: string }[]; errors: Record<string, string>;
};
/** An action that needs a confirmation: a reason, a winner or a time, according to what it is. */
type Task = { title: string; text: string; path: string; method?: 'post' | 'put'; button: string; reason?: boolean; at?: boolean; winner?: { pairing: Pairing; none: boolean }; replay?: boolean };

const ACTIONS: Record<string, string> = {
    created: 'Criou o campeonato', updated: 'Editou', published: 'Publicou', registration_closed: 'Encerrou as inscrições', drawn: 'Gerou as chaves', started: 'Iniciou', suspended: 'Suspendeu', resumed: 'Retomou', cancelled: 'Cancelou',
    round_rescheduled: 'Remarcou uma rodada', pairing_rescheduled: 'Remarcou um confronto', walkover: 'Decidiu um W.O.', result_corrected: 'Corrigiu um resultado', entry_removed: 'Retirou uma inscrição', entry_disqualified: 'Desclassificou uma inscrição', incident_reviewed: 'Analisou uma ocorrência',
};
const card = 'rounded-xl border border-border bg-card p-4';
const sides = (pairing: Pairing) => `${pairing.home?.label ?? 'A definir'} × ${pairing.away?.label ?? (pairing.outcome === 'Folga' ? 'folga' : 'A definir')}`;

export default function AdminTournamentShow() {
    const { tournament, status, editable, multiplayer, pending, live, incidents, log, errors } = usePage<Props>().props;
    const [task, setTask] = useState<Task | null>(null);
    const base = `/admin/campeonatos/${tournament.slug}`;
    const title = titleOf(tournament);
    const open = incidents.filter(incident => incident.reviewedAt === null);
    const over = status === 'finished' || status === 'cancelled';
    useFresh(status === 'running' && task === null, ['tournament', 'live', 'incidents', 'log', 'status']);

    const step = (path: string, name: string, text: string, button: string, reason = false) => () => setTask({ title: name, text, button, path: `${base}/${path}`, reason });
    const steps: { label: string; run: () => void; primary?: boolean }[] = [
        ...(status === 'draft' ? [{ label: 'Publicar', primary: true, run: step('publicar', 'Publicar o campeonato?', 'Ele aparece para todo mundo, e as inscrições seguem as datas escolhidas. O código do sorteio é fixado agora.', 'Publicar') }] : []),
        ...(status === 'published' && tournament.phase === 'open' ? [{ label: 'Encerrar inscrições agora', run: step('encerrar-inscricoes', 'Encerrar as inscrições?', 'Ninguém mais entra. Duplas sem confirmação ficam de fora no sorteio.', 'Encerrar') }] : []),
        ...(status === 'published' && tournament.phase === 'closed' && !tournament.suspended ? [{ label: 'Autorizar e gerar chaves', primary: true, run: step('gerar-chaves', 'Gerar as chaves?', `${tournament.confirmed} ${tournament.pairs ? 'duplas' : 'inscritos'}. O sorteio usa o código fixado na publicação e não pode ser repetido.${pending.length > 0 ? ` ${pending.length} ${pending.length === 1 ? 'dupla sem confirmação fica' : 'duplas sem confirmação ficam'} de fora.` : ''}`, 'Gerar chaves') }] : []),
        ...(status === 'drawn' && !tournament.suspended ? [{ label: 'Iniciar competição', primary: true, run: step('iniciar', 'Iniciar a competição?', 'A partir daqui, as mesas abrem e os prazos contam sozinhos, nos horários das rodadas.', 'Iniciar') }] : []),
        ...(status !== 'draft' && !over ? [tournament.suspended
            ? { label: 'Retomar', primary: true, run: step('retomar', 'Retomar o campeonato?', 'Os prazos que correram durante a pausa recomeçam inteiros.', 'Retomar') }
            : { label: 'Suspender', run: step('suspender', 'Suspender o campeonato?', 'As partidas em andamento vão até o fim e valem. Nenhuma outra começa, e os prazos param.', 'Suspender', true) }] : []),
        ...(!over ? [{ label: 'Cancelar campeonato', run: step('cancelar', 'Cancelar o campeonato?', 'Fecha todas as mesas, sem campeão. Não dá para voltar atrás. A justificativa aparece na página pública.', 'Cancelar campeonato', true) }] : []),
    ];

    return <>
        <Head title={title} />
        <Link href="/admin/campeonatos" className="text-sm underline underline-offset-4">← Campeonatos</Link>
        <header className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><h1 className="break-words text-3xl font-semibold">{title}</h1>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Badge variant={over || status === 'draft' ? 'secondary' : 'default'}>{status === 'drawn' && !tournament.suspended ? 'Chaves geradas' : phaseLabel(tournament)}</Badge>{tournament.formatLabel} · {tournament.config} {seriesLabel(tournament.bestOf).replace(/^./, letter => letter.toUpperCase())}.</p></div>
            <div className="flex flex-wrap gap-2">{status !== 'draft' && <a href={`/jogos/campeonatos/${tournament.slug}`} className="admin-button-secondary">Ver no portal</a>}{editable && <Link href={`${base}/editar`} className="admin-button-secondary">Editar</Link>}</div>
        </header>
        {errors.tournament && task === null && <p role="alert" className="mt-3 rounded-lg border border-destructive p-3 text-sm text-destructive">{errors.tournament}</p>}
        {multiplayer !== 'available' && !over && <p role="status" className="mt-3 rounded-lg border border-border bg-muted p-3 text-sm font-semibold">{multiplayer === 'disabled' ? 'As mesas online estão desativadas: nenhuma partida começa, e os prazos na mesa são estendidos.' : 'O servidor de partidas não responde: os prazos na mesa são estendidos até ele voltar.'}</p>}

        <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_20rem]">
            <section aria-labelledby="facts-title" className={card}><h2 id="facts-title" className="font-semibold">Datas e vagas</h2>
                <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{[['Inscrições', `${moment(tournament.registrationOpensAt)} a ${moment(tournament.registrationClosesAt)}`], ['Início', moment(tournament.startsAt)], [tournament.pairs ? 'Duplas confirmadas' : 'Confirmados', `${tournament.confirmed} de ${tournament.capacity}`], ['Tolerância', `${tournament.tolerance} minutos`]].map(([term, value]) => <div key={term}><dt className="text-muted-foreground">{term}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
                <p className="mt-2 text-xs text-muted-foreground">Horários de Brasília.</p></section>
            {steps.length > 0 && <section aria-labelledby="steps-title" className={card}><h2 id="steps-title" className="font-semibold">Próximos passos</h2><div className="mt-3 grid gap-2">{steps.map(item => <button key={item.label} type="button" onClick={item.run} className={item.primary ? 'admin-button' : 'admin-button-secondary'}>{item.label}</button>)}</div></section>}
        </div>

        {incidents.length > 0 && <section aria-labelledby="incidents-title" className={`mt-3 ${card}`}>
            <h2 id="incidents-title" className="flex flex-wrap items-center gap-2 font-semibold">Ocorrências <Badge variant={open.length > 0 ? 'default' : 'secondary'}>{open.length} para analisar</Badge></h2>
            <p className="mt-1 text-sm text-muted-foreground">Analisar não muda resultado. Para mudar, use as ações do confronto.</p>
            <ul className="mt-2 divide-y divide-border">{incidents.map(incident => <li key={incident.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><p className={incident.reviewedAt ? 'text-muted-foreground' : 'font-semibold'}>{incident.label}</p><p className="break-words text-muted-foreground">{[incident.pairing && `${tournament.rounds.find(round => round.round === incident.pairing!.round)?.name}, confronto ${incident.pairing.position + 1}`, incident.details.reason, incident.details.note, Array.isArray(incident.details.by_seat) && `por lugar: ${incident.details.by_seat.join(', ')}`, formatDateTime(incident.at), incident.reviewedAt && `analisada${incident.note ? `: ${incident.note}` : ''}`].filter(Boolean).join(' · ')}</p></div>
                {!incident.reviewedAt && <button type="button" onClick={() => router.post(`/admin/campeonatos/ocorrencias/${incident.id}`, {}, { preserveScroll: true })} className="admin-button-secondary">Marcar como analisada</button>}
            </li>)}</ul>
        </section>}

        {tournament.rounds.map(round => <RoundCard key={round.round} round={round} live={live} running={status === 'running'} finished={status === 'finished'} bestOf={tournament.bestOf} onTask={setTask} base={base} />)}

        <section aria-labelledby="entries-title" className={`mt-3 ${card}`}><h2 id="entries-title" className="font-semibold">{tournament.pairs ? 'Duplas' : 'Participantes'}</h2>
            {tournament.entries.length + pending.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma inscrição ainda.</p> : <ul className="mt-2 divide-y divide-border text-sm">
                {tournament.entries.map(entry => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span className="min-w-0 break-words">{entry.number !== null && `${entry.number}. `}<strong>{entry.label}</strong>{entry.status && <span className="text-muted-foreground"> · {entry.status}</span>}</span>
                    {!over && !entry.status && <button type="button" onClick={() => setTask({ title: `${status === 'published' ? 'Retirar' : 'Desclassificar'} ${entry.label}?`, text: status === 'published' ? 'A vaga fica livre.' : 'O adversário avança por W.O.', button: status === 'published' ? 'Retirar' : 'Desclassificar', path: `/admin/campeonatos/inscricoes/${entry.id}/retirar`, reason: true })} className="admin-button-secondary" aria-label={`${status === 'published' ? 'Retirar' : 'Desclassificar'} ${entry.label}`}>{status === 'published' ? 'Retirar' : 'Desclassificar'}</button>}</li>)}
                {pending.map(entry => <li key={entry.id} className="py-2 text-muted-foreground">{entry.label} · {entry.invited ? `aguardando ${entry.invited}` : 'sem parceiro'}</li>)}
            </ul>}
        </section>

        <details className={`mt-3 ${card}`} open={status === 'draft'}><summary className="cursor-pointer font-semibold">Regulamento{tournament.rules.version > 0 ? `, versão ${tournament.rules.version}` : ' (prévia)'}</summary><p className="mt-3 whitespace-pre-line break-words text-sm leading-6">{tournament.rulesPreview ?? tournament.rules.body}</p></details>

        {log.length > 0 && <section aria-labelledby="log-title" className={`mt-3 ${card}`}><h2 id="log-title" className="font-semibold">Auditoria</h2><ul className="mt-2 divide-y divide-border text-sm">{log.map(entry => <li key={entry.id} className="py-2"><span className="font-medium">{ACTIONS[entry.action.replace('tournaments.', '')] ?? entry.action}</span><span className="break-words text-muted-foreground"> · {[entry.actor ?? 'conta removida', formatDateTime(entry.at), entry.reason].filter(Boolean).join(' · ')}</span></li>)}</ul></section>}

        {task && <TaskDialog key={task.path} task={task} onClose={() => setTask(null)} />}
    </>;
}

function RoundCard({ round, live, running, finished, bestOf, base, onTask }: { round: Round; live: Record<string, Live>; running: boolean; finished: boolean; bestOf: number; base: string; onTask: (task: Task) => void }) {
    const movable = !finished && !round.pairings.some(pairing => pairing.status === 'live') && round.pairings.some(pairing => pairing.status === 'pending' || pairing.status === 'scheduled');
    const about = (pairing: Pairing) => `${round.name}: ${sides(pairing)}.`;
    return <section aria-labelledby={`round-${round.round}`} className={`mt-3 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id={`round-${round.round}`} className="font-semibold">{round.name}</h2><p className="text-sm text-muted-foreground">{moment(round.startsAt)}</p></div>
            {movable && <button type="button" onClick={() => onTask({ title: `Remarcar: ${round.name}`, text: 'Vale para os confrontos da rodada que ainda não começaram.', button: 'Remarcar a rodada', path: `${base}/rodadas/${round.round}`, method: 'put', at: true })} className="admin-button-secondary">Remarcar rodada</button>}</div>
        <ul className="mt-2 divide-y divide-border">{round.pairings.map(pairing => {
            const now = live[pairing.id];
            const winner = pairing.winner === 0 ? pairing.home : pairing.winner === 1 ? pairing.away : null;
            const state = pairing.status === 'live' ? (now?.playing ? `Jogando, mesa ${now.room}` : `Mesa ${now?.room} aberta, prontos até ${hour(now?.deadline ?? null)}`)
                : pairing.status === 'scheduled' ? `${moment(pairing.scheduledAt)} · ${now?.present ?? 0} de ${now?.expected} presentes`
                    : pairing.status === 'finished' ? `${pairing.outcome}${winner ? `: ${winner.label}` : ''}` : pairing.status === 'cancelled' ? 'Não disputado' : 'A definir';
            const decidable = running && now !== undefined;
            const correctable = (running || finished) && pairing.status === 'finished' && pairing.home !== null && pairing.away !== null && pairing.outcome !== 'Folga' && pairing.outcome !== 'Sem adversário';
            return <li key={pairing.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><p className="break-words font-semibold">{sides(pairing)}</p><p className="break-words text-muted-foreground">{state}{pairing.games.length > 0 && ` · ${bestOf > 1 ? `${pairing.wins[0]} × ${pairing.wins[1]} em partidas · ` : ''}${pairing.games.map(game => `${game.score ? `${game.score[0]}×${game.score[1]}` : 'sem placar'}${game.note ? ` (${game.note})` : ''}`).join(', ')}`}</p></div>
                <div className="flex flex-wrap gap-2">
                    {decidable && !now.playing && <button type="button" onClick={() => onTask({ title: 'Remarcar confronto', text: about(pairing), button: 'Remarcar', path: `/admin/campeonatos/confrontos/${pairing.id}/remarcar`, at: true, reason: true })} className="admin-button-secondary" aria-label={`Remarcar ${sides(pairing)}`}>Remarcar</button>}
                    {decidable && <button type="button" onClick={() => onTask({ title: 'Decidir W.O.', text: `${about(pairing)}${now.playing ? ' A partida em andamento é encerrada e não conta.' : ''}`, button: 'Registrar W.O.', path: `/admin/campeonatos/confrontos/${pairing.id}/wo`, winner: { pairing, none: true }, reason: true })} className="admin-button-secondary" aria-label={`Decidir W.O. em ${sides(pairing)}`}>W.O.</button>}
                    {correctable && <button type="button" onClick={() => onTask({ title: 'Corrigir resultado', text: about(pairing), button: 'Corrigir', path: `/admin/campeonatos/confrontos/${pairing.id}/corrigir`, winner: { pairing, none: false }, reason: true, replay: true })} className="admin-button-secondary" aria-label={`Corrigir ${sides(pairing)}`}>Corrigir</button>}
                </div>
            </li>;
        })}</ul>
    </section>;
}

function TaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
    const form = useForm({ reason: '', at: '', winner: '', replay: false });
    const errors = form.errors as Record<string, string>;
    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(data => ({
            ...(task.reason ? { reason: data.reason.trim() } : {}), ...(task.at ? { at: data.at } : {}),
            ...(task.winner ? { winner: data.winner === 'none' ? null : Number(data.winner) } : {}), ...(task.replay ? { replay: data.replay } : {}),
        }));
        form[task.method ?? 'post'](task.path, { preserveScroll: true, onSuccess: onClose });
    }
    const choice = (value: string, label: ReactNode) => <label className="flex min-h-10 items-center gap-3 rounded-lg border border-border px-3 text-sm"><input type="radio" name="winner" required value={value} checked={form.data.winner === value} onChange={() => form.setData('winner', value)} /><span className="min-w-0 break-words">{label}</span></label>;
    const options = task.winner ? [task.winner.pairing.home, task.winner.pairing.away].filter(entry => entry !== null) : [];
    return <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto"><form onSubmit={submit} className="grid gap-4">
            <DialogHeader><DialogTitle className="break-words">{task.title}</DialogTitle><DialogDescription className="break-words">{task.text} Fica na auditoria.</DialogDescription></DialogHeader>
            {task.winner && <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold">{task.winner.none ? 'Quem avança' : 'Vencedor certo'}</legend>{options.map(entry => <div key={entry.id}>{choice(String(entry.id), entry.label)}</div>)}{task.winner.none && choice('none', 'Ninguém: os dois lados faltaram')}</fieldset>}
            {task.at && <div className="grid gap-1"><label htmlFor="task-at" className="text-sm font-semibold">Novo horário (Brasília)</label><input id="task-at" type="datetime-local" required value={form.data.at} onChange={event => form.setData('at', event.target.value)} className="min-h-10 rounded-lg border-input" />{errors.at && <p role="alert" className="text-sm text-destructive">{errors.at}</p>}</div>}
            {task.reason && <div className="grid gap-1"><label htmlFor="task-reason" className="text-sm font-semibold">Justificativa</label><textarea id="task-reason" rows={3} required minLength={5} maxLength={500} value={form.data.reason} onChange={event => form.setData('reason', event.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm" />{errors.reason && <p role="alert" className="text-sm text-destructive">{errors.reason}</p>}</div>}
            {task.replay && <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={form.data.replay} onChange={event => form.setData('replay', event.target.checked)} className="mt-1" /><span>Se a rodada seguinte já começou, anular os confrontos que vieram deste resultado e jogá-los de novo. As conquistas são refeitas.</span></label>}
            {errors.tournament && <p role="alert" className="text-sm font-semibold text-destructive">{errors.tournament}</p>}
            <DialogFooter><button type="button" onClick={onClose} className="admin-button-secondary">Voltar</button><button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="mr-2 inline size-4 animate-spin" />}{task.button}</button></DialogFooter>
        </form></DialogContent>
    </Dialog>;
}
