import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import DuplicateComparison, { type DuplicateReasons } from '@/components/agenda/duplicate-comparison';
import EventFields, { eventFieldLabels, eventFieldText, toEventData, type EventData, type StateOption } from '@/components/agenda/event-fields';

type Values = Record<string, unknown>;
type Candidate = { id: number; name: string; municipality: string; state: string; venue: string | null; organizer: string | null; source_name: string; status: string; starts_on: string; ends_on: string | null; origin: string } & DuplicateReasons;
type Props = {
    submission: { id: number; type: 'event' | 'correction' | 'cancellation'; state: string; proposed: Values; original: Values | null; justification: string | null; evidence_url: string | null; decision_note: string | null; contact_email: string | null; has_image: boolean; image_rights_at: string | null; confirmed_at: string | null; event: { id: number; name: string; slug: string; status: string } | null };
    current: Values | null; locked: string[]; version: string | null; duplicates: Candidate[]; similarRequests: ({ id: number; name: string; starts_on: string } & DuplicateReasons)[];
    notice: { text: string; sent_at: string | null } | null; deadline: string | null;
    logs: { id: number; action: string; created_at: string; user: { name: string } | null }[];
    labels: { types: Record<string, string>; states: Record<string, string>; eventStatuses: Record<string, string> }; categories: string[]; states: StateOption[];
};

const fields = { inputClass: 'mt-1 w-full rounded-lg border-input font-normal', labelClass: 'block text-sm font-semibold', errorClass: 'block font-normal text-destructive', hintClass: 'block font-normal text-muted-foreground' };
const actions: Record<string, string> = { received: 'Recebido', resent: 'Novo link pedido', confirmed: 'E-mail confirmado', approved: 'Aprovado', linked: 'Vinculado a evento existente', rejected: 'Rejeitado', expired: 'Expirado sem decisão', anonymized: 'Dados pessoais e textos apagados' };
const when = (value: string | null) => (value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const card = 'rounded-xl border bg-card p-5';

export default function AgendaSubmission(props: Props) {
    const { submission, duplicates, similarRequests, logs, labels, notice } = props;
    const { errors, flash } = usePage<{ errors: Record<string, string>; flash?: { success?: string | null; error?: string | null } }>().props;
    const url = `/admin/agenda/envios/${submission.id}`;
    const open = submission.state === 'review';

    return <><Head title={`Envio ${submission.id} · Agenda`} />
        <div className="w-full min-w-0 space-y-5">
            <header><Link href="/admin/regional-events?fila=comunidade" className="text-sm underline">← Enviados pelo público</Link><h1 className="mt-4 font-serif text-3xl font-bold">{labels.types[submission.type]}: {submission.type === 'event' ? String(submission.proposed.name) : submission.event?.name ?? 'evento removido'}</h1><p className="mt-2 text-sm text-muted-foreground">{labels.states[submission.state]} · e-mail confirmado em {when(submission.confirmed_at)}</p></header>
            {flash?.success && <p role="status" className="rounded-lg border bg-muted p-3 text-sm">{flash.success}</p>}
            {flash?.error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{flash.error}</p>}
            {props.deadline && <p className="text-sm">Sem decisão, este envio expira a partir de {when(props.deadline)}. A pessoa é avisada antes.</p>}
            {(errors.version || errors.fields || errors.event_id) && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{errors.version ?? errors.fields ?? errors.event_id}</p>}

            <section className={card}><h2 className="font-serif text-xl font-bold">Privado: só para a redação</h2><dl className="mt-2 grid gap-2 text-sm"><div><dt className="font-semibold">Contato</dt><dd className="break-words">{submission.contact_email ?? 'Apagado depois do prazo de guarda'}</dd></div>{submission.justification && <div><dt className="font-semibold">Explicação</dt><dd className="break-words">{submission.justification}</dd></div>}{submission.evidence_url && <div><dt className="font-semibold">Link informado (confira antes de confiar)</dt><dd><a href={submission.evidence_url} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline">{submission.evidence_url}</a></dd></div>}{submission.decision_note && <div><dt className="font-semibold">Motivo interno</dt><dd className="break-words">{submission.decision_note}</dd></div>}</dl><p className="mt-3 text-xs text-muted-foreground">A confirmação do e-mail não prova que a pessoa responde pelo evento.</p></section>

            {open && submission.type === 'event' && (duplicates.length > 0 || similarRequests.length > 0) && <section aria-labelledby="duplicates" className="rounded-xl border border-amber-500/50 bg-amber-50 p-5 text-sm dark:bg-amber-950/30"><h2 id="duplicates" className="font-serif text-xl font-bold">Possíveis duplicidades</h2>
                <ul className="mt-2 space-y-3">{duplicates.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-500/30 pt-3"><div className="min-w-0 flex-1 basis-80"><Link href={`/admin/regional-events/${item.id}/edit`} className="font-semibold underline">{item.name}</Link><p>{eventFieldText('starts_on', item.starts_on)}{item.ends_on && ` a ${eventFieldText('ends_on', item.ends_on)}`} · {item.municipality}, {item.state}{item.venue && ` · ${item.venue}`}</p><p className="text-xs">{item.origin} · {item.source_name}</p><DuplicateComparison reasons={item.reasons} differences={item.differences} mine="Este envio" theirs="Na agenda" /></div><button type="button" className="admin-button-secondary" onClick={() => router.post(`${url}/vincular`, { event_id: item.id }, { preserveScroll: true })}>É este: vincular</button></li>)}
                    {similarRequests.map(item => <li key={`r${item.id}`} className="border-t border-amber-500/30 pt-3">Outro envio parecido: <Link href={`/admin/agenda/envios/${item.id}`} className="font-semibold underline">{item.name}</Link> ({eventFieldText('starts_on', item.starts_on)})<DuplicateComparison reasons={item.reasons} differences={item.differences} mine="Este envio" theirs="Outro envio" /></li>)}</ul></section>}

            {submission.type === 'event' ? <NewEvent {...props} url={url} open={open} /> : <Comparison {...props} url={url} open={open} />}

            {open && <Reject url={url} />}
            {submission.event && !open && <p className="text-sm">Evento: <Link href={`/admin/regional-events/${submission.event.id}/edit`} className="font-semibold underline">{submission.event.name}</Link></p>}
            {notice && <p className="text-sm">Aviso da decisão por e-mail: {notice.text}{notice.sent_at && `, ${when(notice.sent_at)}`}.</p>}
            <section className={card}><h2 className="font-serif text-xl font-bold">Histórico</h2><ol className="mt-2 space-y-1 text-sm">{logs.map(log => <li key={log.id}>{when(log.created_at)} · {actions[log.action] ?? log.action}{log.user && ` · ${log.user.name}`}</li>)}</ol></section>
        </div>
    </>;
}

function NewEvent({ submission, duplicates, categories, states, url, open }: Props & { url: string; open: boolean }) {
    const form = useForm<EventData & { with_image: boolean; distinct: boolean }>({ ...toEventData(submission.proposed), with_image: submission.has_image, distinct: false });
    const errors = form.errors as Record<string, string | undefined>;
    const submit = (event: FormEvent) => { event.preventDefault(); form.post(`${url}/aprovar`, { preserveScroll: true }); };
    if (!open) return <section className={card}><h2 className="font-serif text-xl font-bold">Dados enviados</h2><dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">{Object.entries(submission.proposed).map(([field, value]) => <div key={field}><dt className="font-semibold">{eventFieldLabels[field] ?? field}</dt><dd className="break-words">{eventFieldText(field, value)}</dd></div>)}</dl></section>;

    return <form onSubmit={submit} className={`${card} space-y-5`}><h2 className="font-serif text-xl font-bold">Dados públicos: confira e corrija antes de publicar</h2>
        <EventFields data={form.data} onChange={values => form.setData(data => ({ ...data, ...values }))} errors={errors} categories={categories} states={states} {...fields} />
        {submission.has_image && <div><img src={`${url}/imagem`} alt="Imagem enviada com o evento" className="max-h-72 rounded-lg" /><p className="mt-1 text-xs text-muted-foreground">Quem enviou declarou ter autorização em {when(submission.image_rights_at)}.</p><label className="mt-2 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={form.data.with_image} onChange={event => form.setData('with_image', event.target.checked)} />Publicar com a imagem</label></div>}
        {(duplicates.length > 0 || errors.distinct) && <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" className="mt-1" aria-invalid={Boolean(errors.distinct)} checked={form.data.distinct} onChange={event => form.setData('distinct', event.target.checked)} /><span>Comparei com os eventos parecidos e este é outro evento.{errors.distinct && <small role="alert" className={fields.errorClass}>{errors.distinct}</small>}</span></label>}
        <button disabled={form.processing} className="admin-button">{form.processing ? 'Publicando…' : 'Aprovar e publicar'}</button>
    </form>;
}

function Comparison({ submission, current, locked, version, url, open }: Props & { url: string; open: boolean }) {
    // The code and the state go along with the municipality.
    const changed = Object.keys(submission.proposed).filter(field => field !== 'municipality_code' && field !== 'state');
    const shown = changed;
    const [chosen, setChosen] = useState<string[]>([]);
    const [sending, setSending] = useState(false);
    // What an editor protected by hand starts unchecked: changing it has to be a choice.
    useEffect(() => setChosen(shown.filter(field => !locked.includes(field))), [submission.id]);
    const place = (values: Values | null, field: string) => (field === 'municipality' && values ? `${values.municipality ?? submission.original?.municipality ?? ''}, ${values.state ?? submission.original?.state ?? ''}` : eventFieldText(field, values?.[field]));
    const moved = (field: string) => open && current !== null && place(current, field) !== place(submission.original, field);
    const apply = () => { setSending(true); router.post(`${url}/aplicar`, { version, fields: submission.type === 'cancellation' ? [] : chosen }, { preserveScroll: true, onFinish: () => setSending(false) }); };

    return <section className={card}><h2 className="font-serif text-xl font-bold">Antes e depois</h2>
        {open && current === null && <p className="mt-2 text-sm text-destructive">O evento não existe mais. Rejeite o pedido, com o motivo.</p>}
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[36rem] text-left text-sm"><thead className="text-muted-foreground"><tr><th className="py-2 pr-3">Campo</th><th className="py-2 pr-3">Na agenda quando foi enviado</th>{open && <th className="py-2 pr-3">Na agenda agora</th>}<th className="py-2">Proposto</th></tr></thead><tbody>{shown.map(field => <tr key={field} className="border-t align-top"><th scope="row" className="py-2 pr-3">{open && submission.type === 'correction' ? <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={chosen.includes(field)} onChange={event => setChosen(list => (event.target.checked ? [...list, field] : list.filter(item => item !== field)))} />{eventFieldLabels[field] ?? field}</label> : eventFieldLabels[field] ?? field}{locked.includes(field) && <small className="block font-normal">Corrigido à mão pela redação</small>}</th><td className="break-words py-2 pr-3">{place(submission.original, field)}</td>{open && <td className={`break-words py-2 pr-3 ${moved(field) ? 'font-bold text-destructive' : ''}`}>{place(current, field)}{moved(field) && <small className="block">mudou depois do envio</small>}</td>}<td className="break-words py-2 font-semibold">{place(submission.proposed, field)}</td></tr>)}</tbody></table></div>
        {open && current?.address && !('address' in submission.proposed) && ('venue' in submission.proposed || 'municipality' in submission.proposed) ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/30">O local muda, mas o endereço publicado continua sendo “{String(current.address)}”. Se ele não servir mais, corrija-o no evento depois de aplicar.</p> : null}
        {open && current !== null && <button type="button" disabled={sending || (submission.type === 'correction' && chosen.length === 0)} className="admin-button mt-4" onClick={apply}>{submission.type === 'cancellation' ? 'Marcar o evento como cancelado' : 'Aplicar os campos marcados'}</button>}
    </section>;
}

function Reject({ url }: { url: string }) {
    const form = useForm({ note: '' });
    const submit = (event: FormEvent) => { event.preventDefault(); form.post(`${url}/rejeitar`, { preserveScroll: true }); };

    return <form onSubmit={submit} className={card}><label className="block text-sm font-semibold">Rejeitar: motivo interno<textarea required minLength={3} maxLength={2000} rows={2} aria-describedby="note-hint" aria-invalid={Boolean(form.errors.note)} className={fields.inputClass} value={form.data.note} onChange={event => form.setData('note', event.target.value)} />{form.errors.note && <small className={fields.errorClass}>{form.errors.note}</small>}</label><p id="note-hint" className="mt-1 text-xs text-muted-foreground">Fica só no painel. A pessoa recebe por e-mail apenas a decisão, sem o motivo.</p><button disabled={form.processing} className="admin-button-secondary mt-3">Rejeitar envio</button></form>;
}
