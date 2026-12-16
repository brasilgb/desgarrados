import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, CalendarPlus, Eye, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import EventFields, { emptyEvent, eventFieldLabels, eventFieldText, today, type EventData, type StateOption } from '@/components/agenda/event-fields';
import { ContactField, FormError, TrapField, failureText, portalFields, useFocusFirstError } from '@/components/agenda/submission-form';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';

type Props = { back: string; categories: string[]; states: StateOption[]; tokenHours: number };
type Data = EventData & { contact_email: string; image: File | null; image_rights: boolean; website: string };

const DRAFT = 'agenda-envio';
const PREVIEW: (keyof EventData)[] = ['category', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'venue', 'address', 'organizer', 'admission', 'additional_url', 'description'];

export default function CreateEventSubmission({ back, categories, states, tokenHours }: Props) {
    const form = useForm<Data>({ ...emptyEvent, contact_email: '', image: null, image_rights: false, website: '' });
    const errors = form.errors as Record<string, string | undefined>;
    // Only in the browser: the day of the server-side rendering could be another one.
    const [minDate, setMinDate] = useState<string>();
    useEffect(() => setMinDate(today()), []);
    const [checking, setChecking] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    const [imageNote, setImageNote] = useState<string | null>(null);
    const [picture, setPicture] = useState<string | null>(null);
    const ref = useFocusFirstError(errors);
    const file = useRef<HTMLInputElement>(null);
    const preview = useRef<HTMLHeadingElement>(null);
    const ready = useRef(false);

    // The public data survives a reload in this tab. The e-mail and the file are never kept.
    useEffect(() => {
        try {
            const draft = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as { event: Partial<EventData>; image: boolean } | null;
            if (draft) {
                form.setData(data => ({ ...data, ...draft.event }));
                if (draft.image) setImageNote('Recuperamos o que você escreveu. O arquivo da imagem precisa ser escolhido de novo.');
            }
        } catch { /* storage blocked or broken: start with an empty form */ }
        ready.current = true;
    }, []);
    useEffect(() => {
        if (!ready.current) return;
        const event = Object.fromEntries(Object.keys(emptyEvent).map(key => [key, form.data[key as keyof EventData]]));
        try { sessionStorage.setItem(DRAFT, JSON.stringify({ event, image: form.data.image !== null })); } catch { /* the form works without it */ }
    }, [form.data]);
    useEffect(() => {
        if (!form.data.image) { setPicture(null); return; }
        const url = URL.createObjectURL(form.data.image);
        setPicture(url);
        return () => URL.revokeObjectURL(url);
    }, [form.data.image]);
    useEffect(() => { if (checking) preview.current?.focus(); }, [checking]);

    function choose(image: File | null) {
        const refused = image && (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) ? 'Escolha um arquivo JPEG, PNG ou WebP.' : image.size > 5 * 1024 * 1024 ? 'A imagem tem mais de 5 MB. Escolha uma menor.' : null);
        form.clearErrors('image');
        setImageNote(refused || null);
        form.setData(data => ({ ...data, image: refused ? null : image, image_rights: false }));
        if (refused && file.current) file.current.value = '';
    }
    function check(event: FormEvent) { event.preventDefault(); form.clearErrors(); setFailure(null); setChecking(true); }
    function send() {
        setFailure(null);
        form.transform(data => ({ ...data, image_rights: data.image ? data.image_rights : undefined }) as unknown as Data);
        form.post('/divulgue-seu-evento', {
            forceFormData: true,
            onSuccess: () => { ready.current = false; try { sessionStorage.removeItem(DRAFT); } catch { /* nothing to clean */ } },
            onError: found => {
                setChecking(false);
                if (found.image) {
                    form.setData(data => ({ ...data, image: null, image_rights: false }));
                    setImageNote('Escolha outro arquivo, ou envie sem imagem.');
                    if (file.current) file.current.value = '';
                }
            },
            onHttpException: response => { setFailure(failureText(response.status)); return false; },
            onNetworkError: () => { setFailure(failureText()); return false; },
        });
    }

    return <>
        <PortalSeo title="Divulgue seu evento na Agenda Regional" description="Envie de graça um rodeio, festa, baile ou feira do Sul para a Agenda Regional. Todo envio passa por confirmação de e-mail e análise da redação." />
        <PortalPageHero image="nossa-terra" width="text" eyebrow="Agenda Regional" title="Divulgue seu evento" intro="Rodeios, festas, bailes, feiras e encontros do Sul, enviados por quem organiza ou conhece." icon={CalendarPlus} />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Agenda Regional', href: back }, { label: 'Divulgue seu evento' }]} />
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-5">
            <section aria-labelledby="how" className="rounded-2xl bg-areia p-5"><h2 id="how" className="font-serif text-xl font-bold text-mate">Como funciona</h2><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6"><li>Preencha os dados. <strong>O envio é gratuito</strong> e não precisa de cadastro.</li><li>Abra o link que enviamos ao seu e-mail, válido por {tokenHours} horas, e confirme.</li><li>A redação analisa. O evento só aparece na agenda se for aprovado.</li></ol></section>

            <form ref={ref} onSubmit={check} hidden={checking} className="relative space-y-6 rounded-2xl border border-linha bg-papel p-4 sm:p-6">
                <p className="text-sm text-stone-600">Campos com * são obrigatórios.</p>
                <FormError message={errors.form} />
                <fieldset className="min-w-0"><legend className="mb-4 flex items-center gap-2 font-serif text-xl font-bold text-mate"><Eye aria-hidden="true" className="size-5" />Dados públicos do evento</legend>
                    <EventFields data={form.data} onChange={values => form.setData(data => ({ ...data, ...values }))} errors={errors} categories={categories} states={states} minDate={minDate} {...portalFields} />
                </fieldset>
                <div><label className={portalFields.labelClass}>Imagem de divulgação (opcional)<input ref={file} id="event-image" type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={Boolean(errors.image)} aria-describedby={`event-image-hint${errors.image ? ' event-image-error' : ''}`} className={`${portalFields.inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-stone-200 file:px-3 file:py-2 file:text-sm`} onChange={event => choose(event.target.files?.[0] ?? null)} /><small id="event-image-hint" className={portalFields.hintClass}>JPEG, PNG ou WebP, até 5 MB. O evento pode ser aprovado sem a imagem.</small></label>
                    {errors.image && <small id="event-image-error" className={portalFields.errorClass}>{errors.image}</small>}
                    {imageNote && <p role="status" className="mt-2 text-sm font-semibold text-terracota-escura">{imageNote}</p>}
                    {form.data.image && <label className="mt-3 flex items-start gap-3 text-sm leading-6"><input id="event-image_rights" type="checkbox" required aria-invalid={Boolean(errors.image_rights)} aria-describedby={errors.image_rights ? 'event-rights-error' : undefined} checked={form.data.image_rights} onChange={event => form.setData('image_rights', event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-mate" /><span>Declaro que a imagem é minha ou que tenho autorização para o uso dela nesta divulgação.</span></label>}
                    {errors.image_rights && <small id="event-rights-error" className={portalFields.errorClass}>{errors.image_rights}</small>}</div>
                <fieldset className="min-w-0"><legend className="mb-4 flex items-center gap-2 font-serif text-xl font-bold text-mate"><Lock aria-hidden="true" className="size-5" />Contato privado</legend><ContactField value={form.data.contact_email} onChange={value => form.setData('contact_email', value)} error={errors.contact_email} /></fieldset>
                <TrapField value={form.data.website} onChange={value => form.setData('website', value)} />
                <p className="text-xs leading-5 text-stone-600">Usamos o e-mail só para este envio. Envios não confirmados são apagados. Veja a <Link href="/politica-de-privacidade" className="font-semibold underline">Política de Privacidade</Link>.</p>
                <button className="portal-button w-full sm:w-auto">Conferir antes de enviar</button>
            </form>

            {checking && <section aria-labelledby="preview" className="space-y-5 rounded-2xl border border-linha bg-papel p-4 sm:p-6">
                <h2 id="preview" ref={preview} tabIndex={-1} className="font-serif text-2xl font-bold text-mate">Confira antes de enviar</h2>
                <FormError message={failure} />
                <div className="rounded-2xl border border-linha p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-terracota-escura"><Eye aria-hidden="true" className="size-4" />Público, se for aprovado</h3>
                    {picture && <img src={picture} alt="Prévia da imagem escolhida" className="mt-3 max-h-64 rounded-xl object-contain" />}
                    <p className="mt-3 break-words font-serif text-xl font-bold text-mate">{form.data.name}</p><p className="text-sm">{form.data.municipality}, {form.data.state}</p>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{PREVIEW.map(key => <div key={key} className={key === 'description' || key === 'additional_url' ? 'min-w-0 sm:col-span-2' : 'min-w-0'}><dt className="font-semibold">{eventFieldLabels[key]}</dt><dd className="break-words">{eventFieldText(key, form.data[key])}</dd></div>)}</dl></div>
                <div className="rounded-2xl bg-areia p-4 text-sm"><h3 className="flex items-center gap-2 font-bold text-terracota-escura"><Lock aria-hidden="true" className="size-4" />Privado, só para a redação</h3><p className="mt-2 break-words">E-mail: {form.data.contact_email}</p></div>
                <div className="flex flex-col gap-3 sm:flex-row"><button type="button" disabled={form.processing} onClick={send} className="portal-button">{form.processing ? 'Enviando…' : 'Enviar para análise'}</button><button type="button" disabled={form.processing} onClick={() => setChecking(false)} className="inline-flex min-h-11 items-center justify-center rounded-full border border-linha-forte px-5 font-semibold text-mate">Voltar e corrigir</button></div>
                <p role="status" className="sr-only">{form.processing ? 'Enviando o evento' : ''}</p>
            </section>}
            <p><Link href={back} className="inline-flex min-h-11 items-center gap-2 font-semibold text-mate underline"><ArrowLeft aria-hidden="true" className="size-4" />Voltar à agenda</Link></p>
        </div>
    </>;
}
