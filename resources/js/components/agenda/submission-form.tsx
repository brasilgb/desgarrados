import { useEffect, useRef } from 'react';

/** Classes of the portal forms, the same of "Contribua". */
export const portalFields = { inputClass: 'portal-field mt-1.5 font-normal', labelClass: 'block text-sm font-semibold', errorClass: 'mt-1 block font-normal text-red-700', hintClass: 'mt-1 block font-normal text-stone-600' };

/** After the server refuses something, the keyboard goes to the first field to correct. */
export function useFocusFirstError(errors: Record<string, string | undefined>) {
    const form = useRef<HTMLFormElement>(null);
    const key = Object.keys(errors).join();
    useEffect(() => {
        if (key) (form.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? form.current?.querySelector<HTMLElement>('[data-form-error]'))?.focus();
    }, [key, errors]);

    return form;
}

/** What went wrong outside the fields. The data stays in the form, so the person can simply try again. */
export function failureText(status?: number): string {
    if (status === 429) return 'Muitas tentativas em pouco tempo. Seus dados continuam aqui: espere um minuto e tente de novo.';
    if (status === 413) return 'O envio ficou grande demais. Escolha uma imagem de até 5 MB, ou envie sem imagem.';
    if (status === 419) return 'A página ficou aberta por muito tempo. Recarregue-a e envie de novo: o que você escreveu sobre o evento volta preenchido.';
    return 'Não deu para enviar agora. Seus dados continuam aqui: confira a conexão e tente de novo.';
}

export const FormError = ({ message }: { message?: string | null }) => (message ? <p role="alert" tabIndex={-1} data-form-error className="rounded-xl border border-red-700 bg-red-50 p-3 text-sm font-semibold text-red-800">{message}</p> : null);

/** Bots fill it; people neither see it nor reach it with the keyboard or a screen reader. */
export const TrapField = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden"><label>Deixe este campo vazio<input tabIndex={-1} autoComplete="off" name="website" value={value} onChange={event => onChange(event.target.value)} /></label></div>;

export const ContactField = ({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string }) => <label className={portalFields.labelClass}>Seu e-mail<span aria-hidden="true"> *</span><input id="event-contact_email" type="email" required maxLength={255} autoComplete="email" aria-invalid={Boolean(error)} aria-describedby={`event-contact-hint${error ? ' event-contact-error' : ''}`} className={portalFields.inputClass} value={value} onChange={event => onChange(event.target.value)} /><small id="event-contact-hint" className={portalFields.hintClass}>Privado: só a redação vê, para confirmar o envio, avisar da decisão e tirar dúvidas. Nunca aparece no portal.</small>{error && <small id="event-contact-error" className={portalFields.errorClass}>{error}</small>}</label>;
