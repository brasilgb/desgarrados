import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Check, ExternalLink, Eye, EyeOff, LoaderCircle, X } from 'lucide-react';
import type { FormEvent } from 'react';

type Placement = { id: string; label: string; pages: string; position: string; example: string | null; enabled: boolean; slot: string };
type Props = { settings: { enabled: boolean; publisher_id: string }; placements: Placement[]; requirements: { label: string; done: boolean }[]; preview: boolean };

/** "Publicidade": the identifiers of Google AdSense and where the ads may appear. No code is typed here. */
export default function AdSettings() {
    const { settings, placements, requirements, preview } = usePage<Props>().props;
    const form = useForm({
        enabled: settings.enabled,
        publisher_id: settings.publisher_id,
        placements: Object.fromEntries(placements.map(item => [item.id, { enabled: item.enabled, slot: item.slot }])),
    });
    const errors = form.errors as Record<string, string | undefined>;
    const serving = requirements.every(item => item.done);

    function submit(event: FormEvent) {
        event.preventDefault();
        form.put('/admin/publicidade', { preserveScroll: true });
    }

    const update = (id: string, change: Partial<{ enabled: boolean; slot: string }>) => form.setData('placements', { ...form.data.placements, [id]: { ...form.data.placements[id], ...change } });
    const error = (id: string, message?: string) => message && <p id={id} role="alert" className="mt-1.5 text-sm font-normal text-destructive">{message}</p>;

    return <>
        <Head title="Publicidade" />
        <header>
            <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Administração</p>
            <h1 className="mt-1 text-3xl font-semibold">Publicidade</h1>
            <p className="mt-1 max-w-3xl text-muted-foreground">Google AdSense: identificadores e espaços do portal. Não há anúncios nas páginas de jogos nem nas contribuições da comunidade, e nunca dentro de calculadoras ou formulários.</p>
        </header>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <section aria-labelledby="ads-status" className="rounded-xl border border-border bg-card p-5">
                <h2 id="ads-status" className="font-semibold">{serving ? 'Anúncios no ar' : 'Nenhum anúncio no ar'}</h2>
                <p className="mt-1 text-sm text-muted-foreground">Os anúncios só aparecem com todos os itens cumpridos, e para quem permitir no aviso de cookies.</p>
                <ul className="mt-3 space-y-2 text-sm">{requirements.map(item => <li key={item.label} className="flex items-start gap-2">{item.done ? <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" /> : <X aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />}<span><span className="sr-only">{item.done ? 'Cumprido: ' : 'Falta: '}</span>{item.label}</span></li>)}</ul>
            </section>
            <section aria-labelledby="ads-preview" className="rounded-xl border border-border bg-card p-5">
                <h2 id="ads-preview" className="font-semibold">Prévia dos espaços</h2>
                <p className="mt-1 text-sm text-muted-foreground">Mostra caixas no lugar dos anúncios, em todos os espaços. Só você vê, neste navegador, e nada é pedido ao Google.</p>
                <button type="button" aria-pressed={preview} onClick={() => router.put('/admin/publicidade/previa', { active: !preview }, { preserveScroll: true, preserveState: true })} className="admin-button-secondary mt-4">{preview ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}{preview ? 'Desligar a prévia' : 'Ligar a prévia'}</button>
            </section>
        </div>

        <form onSubmit={submit} noValidate className="mt-6 space-y-6">
            <section aria-label="Conta do AdSense" className="grid gap-5 rounded-xl border border-border bg-card p-5 lg:grid-cols-2">
                <div>
                    <label htmlFor="ads-publisher" className="text-sm font-semibold">ID do publicador</label>
                    <input id="ads-publisher" value={form.data.publisher_id} onChange={event => form.setData('publisher_id', event.target.value)} spellCheck={false} autoComplete="off" aria-invalid={Boolean(errors.publisher_id)} aria-describedby={`ads-publisher-hint${errors.publisher_id ? ' ads-publisher-error' : ''}`} className="mt-2 font-mono text-sm" />
                    <p id="ads-publisher-hint" className="mt-1.5 text-xs text-muted-foreground">Na conta do AdSense, em Conta, Informações da conta. Começa com “pub-”. Também vai para o /ads.txt do portal em produção.</p>
                    {error('ads-publisher-error', errors.publisher_id)}
                </div>
                <div>
                    <label className="flex items-start gap-3 rounded-lg bg-muted p-4 text-sm font-semibold">
                        <input type="checkbox" className="mt-0.5" checked={form.data.enabled} onChange={event => form.setData('enabled', event.target.checked)} aria-describedby={errors.enabled ? 'ads-enabled-error' : undefined} />
                        <span>Ativar a publicidade<span className="mt-0.5 block font-normal text-muted-foreground">Chave geral. Desligada, nenhum espaço aparece no portal.</span></span>
                    </label>
                    {error('ads-enabled-error', errors.enabled)}
                </div>
            </section>

            <section aria-labelledby="ads-places" className="rounded-xl border border-border bg-card">
                <h2 id="ads-places" className="border-b border-border p-5 font-semibold">Espaços</h2>
                <ul className="divide-y divide-border">{placements.map(item => { const value = form.data.placements[item.id]; const problem = errors[`placements.${item.id}.slot`]; return <li key={item.id} className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
                    <div className="min-w-0">
                        <label className="flex items-start gap-3 font-semibold"><input type="checkbox" className="mt-1" checked={value.enabled} onChange={event => update(item.id, { enabled: event.target.checked })} /><span>{item.label}<code className="ml-2 text-xs font-normal text-muted-foreground">{item.id}</code></span></label>
                        <p className="mt-1 pl-7 text-sm text-muted-foreground">{item.pages}. {item.position}.{item.example && <> <a href={item.example} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-foreground underline">Ver página<ExternalLink aria-hidden="true" className="size-3.5" /></a></>}</p>
                    </div>
                    <div>
                        <label htmlFor={`slot-${item.id}`} className="text-xs font-semibold">Identificador do bloco<span className="sr-only"> de {item.label}</span></label>
                        <input id={`slot-${item.id}`} value={value.slot} onChange={event => update(item.id, { slot: event.target.value.trim() })} inputMode="numeric" autoComplete="off" placeholder="10 números" aria-invalid={Boolean(problem)} aria-describedby={problem ? `slot-${item.id}-error` : undefined} className="mt-1 font-mono text-sm" />
                        {error(`slot-${item.id}-error`, problem)}
                    </div>
                </li>; })}</ul>
            </section>
            <button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}Salvar</button>
        </form>
    </>;
}
