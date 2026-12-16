import { useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { FormError, TrapField, failureText, portalFields, useFocusFirstError } from '@/components/agenda/submission-form';

export default function ResendForm({ label = 'Enviar outro link' }: { label?: string }) {
    const form = useForm({ contact_email: '', website: '' });
    const [failure, setFailure] = useState<string | null>(null);
    const ref = useFocusFirstError(form.errors);
    function submit(event: FormEvent) {
        event.preventDefault();
        setFailure(null);
        form.post('/divulgue-seu-evento/reenviar', { preserveScroll: true, onSuccess: () => form.reset(), onHttpException: response => { setFailure(failureText(response.status)); return false; }, onNetworkError: () => { setFailure(failureText()); return false; } });
    }

    return <form ref={ref} onSubmit={submit} className="relative space-y-3">
        <FormError message={failure} />
        <label className={portalFields.labelClass}>E-mail usado no envio<input id="resend-email" type="email" required maxLength={255} autoComplete="email" aria-invalid={Boolean(form.errors.contact_email)} aria-describedby={form.errors.contact_email ? 'resend-error' : undefined} className={portalFields.inputClass} value={form.data.contact_email} onChange={event => form.setData('contact_email', event.target.value)} />{form.errors.contact_email && <small id="resend-error" className={portalFields.errorClass}>{form.errors.contact_email}</small>}</label>
        <TrapField value={form.data.website} onChange={value => form.setData('website', value)} />
        <button disabled={form.processing} className="portal-button w-full sm:w-auto">{form.processing ? 'Enviando…' : label}</button>
    </form>;
}
