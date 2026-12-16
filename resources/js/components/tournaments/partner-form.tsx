import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { primaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';

export const textField = 'min-h-12 w-full rounded-lg border border-linha-forte bg-white px-3.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracota';

/** Invites someone else, while the pair is not complete. */
export default function PartnerForm({ slug, label }: { slug: string; label: string }) {
    const form = useForm({ partner: '' });
    const error = form.errors.partner ?? (form.errors as Record<string, string>).tournament;
    return <form noValidate onSubmit={event => { event.preventDefault(); form.put(`/jogos/campeonatos/${slug}/parceiro`, { preserveScroll: true, onSuccess: () => form.reset() }); }} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-1"><label htmlFor={`partner-${slug}`} className="text-sm font-semibold">{label}</label>
            <input id={`partner-${slug}`} value={form.data.partner} onChange={event => form.setData('partner', event.target.value)} maxLength={20} autoCapitalize="none" spellCheck={false} autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={`partner-${slug}-error`} className={textField} /></div>
        <Button disabled={form.processing || form.data.partner.trim() === ''} className={primaryButton}>Convidar</Button>
        <div id={`partner-${slug}-error`} role="alert" className="sm:col-span-2"><InputError message={error} /></div>
    </form>;
}
