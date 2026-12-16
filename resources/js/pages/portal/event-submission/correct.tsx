import { Link, useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import EventFields, { toEventData, type EventData, type StateOption } from '@/components/agenda/event-fields';
import { ContactField, FormError, TrapField, failureText, portalFields, useFocusFirstError } from '@/components/agenda/submission-form';
import SubmissionPage from '@/components/agenda/submission-page';

type Props = { event: Record<string, unknown> & { slug: string; name: string; event_status: string }; categories: string[]; states: StateOption[]; tokenHours: number };
type Data = EventData & { type: string; justification: string; evidence_url: string; contact_email: string; website: string };

export default function CorrectEvent({ event, categories, states, tokenHours }: Props) {
    const form = useForm<Data>({ ...toEventData(event), type: 'correction', justification: '', evidence_url: '', contact_email: '', website: '' });
    const errors = form.errors as Record<string, string | undefined>;
    const [failure, setFailure] = useState<string | null>(null);
    const ref = useFocusFirstError(errors);
    function submit(e: FormEvent) {
        e.preventDefault();
        setFailure(null);
        form.post(`/agenda-regional/${event.slug}/corrigir`, { onHttpException: response => { setFailure(failureText(response.status)); return false; }, onNetworkError: () => { setFailure(failureText()); return false; } });
    }
    const options = [{ value: 'correction', label: 'Corrigir dados', hint: 'Data, horário, local ou outra informação errada.' }, ...(event.event_status !== 'cancelled' ? [{ value: 'cancellation', label: 'Informar cancelamento', hint: 'O evento não vai mais acontecer.' }] : [])];

    return <SubmissionPage title="Informar correção ou cancelamento" intro={String(event.name)} back={`/agenda-regional/${event.slug}`}>
        <p className="rounded-2xl bg-areia p-5 text-sm leading-6">É gratuito e não precisa de cadastro. Enviamos um link ao seu e-mail, válido por {tokenHours} horas, e a redação analisa. <strong>O evento só muda se a redação aprovar.</strong></p>
        <form ref={ref} onSubmit={submit} className="relative space-y-6 rounded-2xl border border-linha bg-papel p-4 sm:p-6">
            <FormError message={failure ?? errors.form} />
            <fieldset><legend className="font-serif text-xl font-bold text-mate">O que aconteceu?</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{options.map(option => <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-linha-forte p-3 text-sm has-checked:border-mate has-checked:bg-areia"><input type="radio" name="type" value={option.value} checked={form.data.type === option.value} onChange={() => form.setData('type', option.value)} className="mt-1 accent-mate" /><span><span className="block font-semibold">{option.label}</span>{option.hint}</span></label>)}</div></fieldset>
            {form.data.type === 'correction' && <fieldset className="min-w-0"><legend className="mb-4 font-serif text-xl font-bold text-mate">Altere só o que está errado</legend><EventFields data={form.data} onChange={values => form.setData(data => ({ ...data, ...values }))} errors={errors} categories={categories} states={states} venueRequired={false} {...portalFields} /></fieldset>}
            <label className={portalFields.labelClass}>Explique para a redação<span aria-hidden="true"> *</span><textarea id="event-justification" required minLength={10} maxLength={2000} rows={4} aria-invalid={Boolean(errors.justification)} aria-describedby={`event-justification-hint${errors.justification ? ' event-justification-error' : ''}`} className={portalFields.inputClass} value={form.data.justification} onChange={e => form.setData('justification', e.target.value)} /><small id="event-justification-hint" className={portalFields.hintClass}>Privado. Como você soube da mudança?</small>{errors.justification && <small id="event-justification-error" className={portalFields.errorClass}>{errors.justification}</small>}</label>
            <label className={portalFields.labelClass}>Link que confirma (opcional)<input id="event-evidence_url" type="url" maxLength={2048} placeholder="https://" aria-invalid={Boolean(errors.evidence_url)} aria-describedby={errors.evidence_url ? 'event-evidence-error' : undefined} className={portalFields.inputClass} value={form.data.evidence_url} onChange={e => form.setData('evidence_url', e.target.value)} />{errors.evidence_url && <small id="event-evidence-error" className={portalFields.errorClass}>{errors.evidence_url}</small>}</label>
            <ContactField value={form.data.contact_email} onChange={value => form.setData('contact_email', value)} error={errors.contact_email} />
            <TrapField value={form.data.website} onChange={value => form.setData('website', value)} />
            <p className="text-xs leading-5 text-stone-600">Usamos o e-mail só para este pedido. Veja a <Link href="/politica-de-privacidade" className="font-semibold underline">Política de Privacidade</Link>.</p>
            <button disabled={form.processing} className="portal-button w-full sm:w-auto">{form.processing ? 'Enviando…' : 'Enviar para análise'}</button>
        </form>
    </SubmissionPage>;
}
