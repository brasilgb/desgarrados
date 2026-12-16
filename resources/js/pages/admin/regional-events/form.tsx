import { Head, Link, router, useForm } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';

type Event = {
    id: number; name: string; description: string | null; category: string; municipality: string; municipality_code: number | null; state: string; venue: string | null; address: string | null;
    starts_on: string; starts_at_time: string | null; ends_on: string | null; ends_at_time: string | null; organizer: string | null; source_name: string; source_url: string | null; origin: string; verified_at: string; additional_url: string | null;
    status: string; event_status: string; admission: string | null; is_featured: boolean; event_source_id: number | null; external_id: string | null; locked_fields: string[] | null; last_checked_at: string | null; last_seen_at: string | null;
    source: { id: number; name: string } | null;
    duplicate_of: { id: number; name: string; starts_on: string; municipality: string; state: string; source_name: string } | null; duplicate_status: string | null;
};
type Change = { id: number; kind: string; changes: Record<string, unknown>; applied: boolean; reviewed_at: string | null; created_at: string };
type Props = { event: Event | null; image?: { url: string | null } | null; changes?: Change[]; states: string[]; categories: string[]; statuses: Record<string, string>; eventStatuses: Record<string, string> };

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const date = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR');
const kinds: Record<string, string> = { public_correction: 'Correção enviada pelo público', public_cancellation: 'Cancelamento enviado pelo público', missing: 'Ausente da fonte', reappeared: 'Voltou a aparecer na fonte', created: 'Importado', updated: 'Alterado na fonte', rescheduled: 'Data mudou na fonte', cancelled: 'Cancelado na fonte' };

export default function RegionalEventForm({ event, image = null, changes = [], states, categories, statuses, eventStatuses }: Props) {
    const form = useForm({
        name: event?.name ?? '', description: event?.description ?? '', category: event?.category ?? categories[0] ?? '', municipality: event?.municipality ?? '', state: event?.state ?? 'RS',
        venue: event?.venue ?? '', address: event?.address ?? '', starts_on: event?.starts_on?.slice(0, 10) ?? '', starts_at_time: event?.starts_at_time?.slice(0, 5) ?? '', ends_on: event?.ends_on?.slice(0, 10) ?? '', ends_at_time: event?.ends_at_time?.slice(0, 5) ?? '',
        organizer: event?.organizer ?? '', source_name: event?.source_name ?? '', source_url: event?.source_url ?? '', verified_at: event?.verified_at?.slice(0, 10) ?? today, additional_url: event?.additional_url ?? '',
        status: event?.status ?? 'draft', event_status: event?.event_status ?? 'scheduled', admission: event?.admission ?? '', is_featured: event?.is_featured ?? false, remove_image: false,
    });
    const field = 'mt-1 w-full rounded-lg border-input';
    const error = (key: keyof typeof form.data) => form.errors[key] && <small className="block text-destructive">{form.errors[key]}</small>;
    const box = (label: string, key: keyof typeof form.data, input: ReactNode, wide = false) => <label className={`text-sm font-semibold ${wide ? 'md:col-span-2' : ''}`}>{label}{input}{error(key)}</label>;
    const text = (key: keyof typeof form.data, extra: Record<string, unknown> = {}) => <input className={field} value={String(form.data[key] ?? '')} onChange={e => form.setData(key, e.target.value as never)} {...extra} />;
    function submit(e: FormEvent) { e.preventDefault(); event ? form.put(`/admin/regional-events/${event.id}`, { preserveScroll: true }) : form.post('/admin/regional-events'); }

    return <><Head title={event ? 'Editar evento' : 'Novo evento regional'} />
        <div className="w-full min-w-0 space-y-6">
            <div><Link href="/admin/regional-events" className="text-sm underline">← Agenda regional</Link><h1 className="mt-4 font-serif text-3xl font-bold">{event ? 'Editar evento' : 'Cadastrar evento'}</h1><p className="mt-2 text-sm text-muted-foreground">Confirme datas e local com o organizador ou a fonte oficial e registre quando verificou. Não preencha o que a fonte não informa.</p></div>
            {event?.source && <section className="rounded-xl border bg-card p-4 text-sm"><p className="font-semibold">Importado de {event.source.name}</p><p className="text-muted-foreground">Última leitura: {event.last_checked_at ? date(event.last_checked_at) : '—'} · visto na fonte em {event.last_seen_at ? date(event.last_seen_at) : '—'}{event.external_id && ` · identificador na fonte: ${event.external_id.slice(0, 60)}`}</p><p className="mt-1">Campos que você corrigir aqui ficam protegidos: novas importações não os sobrescrevem. {event.locked_fields?.length ? `Protegidos agora: ${event.locked_fields.join(', ')}.` : ''}</p>
                {event.duplicate_status === 'suspected' && event.duplicate_of && <p className="mt-2 rounded-lg bg-amber-50 p-2 dark:bg-amber-950/30">Possível duplicidade de <Link href={`/admin/regional-events/${event.duplicate_of.id}/edit`} className="underline">{event.duplicate_of.name}</Link> ({date(event.duplicate_of.starts_on)}, {event.duplicate_of.municipality}). Resolva na fila “Possíveis duplicidades”.</p>}</section>}
            <form onSubmit={submit} className="grid gap-5 rounded-2xl border bg-card p-5 md:grid-cols-2 md:p-8">
                {box('Nome', 'name', text('name', { required: true, maxLength: 180 }), true)}
                {box('Categoria', 'category', <select className={field} value={form.data.category} onChange={e => form.setData('category', e.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}{!categories.includes(form.data.category) && <option>{form.data.category}</option>}</select>)}
                {box('Organizador', 'organizer', text('organizer', { maxLength: 180 }))}
                {box('Município', 'municipality', text('municipality', { required: true, maxLength: 120 }))}
                {box('Estado', 'state', <select className={field} value={form.data.state} onChange={e => form.setData('state', e.target.value)}>{states.map(state => <option key={state}>{state}</option>)}</select>)}
                {box('Local', 'venue', text('venue', { maxLength: 255 }))}
                {box('Endereço', 'address', text('address', { maxLength: 255 }))}
                {box('Data de início', 'starts_on', text('starts_on', { type: 'date', required: true }))}
                {box('Horário de início (se informado)', 'starts_at_time', text('starts_at_time', { type: 'time' }))}
                {box('Data de encerramento', 'ends_on', text('ends_on', { type: 'date', min: form.data.starts_on || undefined }))}
                {box('Horário de encerramento', 'ends_at_time', text('ends_at_time', { type: 'time' }))}
                {box('Descrição curta (com suas palavras)', 'description', <textarea rows={3} maxLength={5000} className={field} value={form.data.description} onChange={e => form.setData('description', e.target.value)} />, true)}
                {box('Nome da fonte oficial', 'source_name', text('source_name', { required: true, maxLength: 180 }))}
                {box('URL da fonte', 'source_url', text('source_url', { type: 'url', required: event?.origin !== 'community', placeholder: 'https://' }))}
                {box('Verificado em', 'verified_at', text('verified_at', { type: 'date', required: true, max: today }))}
                {box('Site oficial do evento', 'additional_url', text('additional_url', { type: 'url', placeholder: 'https://' }))}
                {box('Situação do evento', 'event_status', <select className={field} value={form.data.event_status} onChange={e => form.setData('event_status', e.target.value)}>{Object.entries(eventStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}
                {box('Entrada', 'admission', <select className={field} value={form.data.admission} onChange={e => form.setData('admission', e.target.value)}><option value="">Não informada</option><option value="free">Gratuita (confirmada)</option><option value="paid">Paga (confirmada)</option></select>)}
                {box('Publicação', 'status', <select className={field} value={form.data.status} onChange={e => form.setData('status', e.target.value)}>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}
                {image && <div className="md:col-span-2">{image.url ? <img src={image.url} alt="Imagem de divulgação do evento" className="max-h-48 rounded-lg" /> : <p className="text-sm text-muted-foreground">Este evento tem uma imagem, guardada em área privada enquanto não estiver publicado.</p>}<label className="mt-2 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={form.data.remove_image} onChange={e => form.setData('remove_image', e.target.checked)} />Remover a imagem ao salvar</label></div>}
                <label className="flex items-center gap-3 self-end text-sm font-semibold"><input type="checkbox" checked={form.data.is_featured} onChange={e => form.setData('is_featured', e.target.checked)} />Destacar na agenda</label>
                <div className="flex flex-wrap gap-3 md:col-span-2"><button disabled={form.processing} className="admin-button">{form.processing ? 'Salvando…' : 'Salvar evento'}</button>{event && event.status === 'review' && <button type="button" className="admin-button-secondary" onClick={() => router.post(`/admin/regional-events/${event.id}/aprovar`, {}, { preserveScroll: true })}>Publicar</button>}</div>
            </form>
            {changes.length > 0 && <section aria-labelledby="event-history" className="rounded-xl border bg-card p-5"><h2 id="event-history" className="font-serif text-xl font-bold">Histórico de alterações</h2><ul className="mt-3 space-y-2 text-sm">{changes.map(change => <li key={change.id} className="border-t pt-2"><span className="font-semibold">{kinds[change.kind] ?? change.kind}</span> · {date(change.created_at)}{!change.applied && ' · não aplicada em campos corrigidos à mão'}{change.reviewed_at && ' · conferida'}<span className="block text-xs text-muted-foreground">{Object.keys(change.changes).filter(key => !['problems', 'absent_reads', 'missing_since'].includes(key)).join(', ') || ((change.changes.problems as string[] | undefined)?.join(' ') ?? '')}</span></li>)}</ul></section>}
        </div>
    </>;
}
