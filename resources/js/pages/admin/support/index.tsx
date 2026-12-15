import { Head, useForm, usePage } from '@inertiajs/react';
import { ExternalLink, LoaderCircle } from 'lucide-react';
import type { FormEvent } from 'react';

type Props = { pix: { enabled: boolean; available: boolean; code: string; receiver: string | null; qr_url: string | null } };

/** "Apoio por Pix": the copy-and-paste code, the QR Code the portal draws from it and the switch of /apoie. */
export default function SupportSettings() {
    const { pix } = usePage<Props>().props;
    const form = useForm({ enabled: pix.enabled, pix_code: pix.code });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.put('/admin/apoios', { preserveScroll: true });
    }

    const error = (id: string, message?: string) => message && <p id={id} role="alert" className="mt-1.5 text-sm font-normal text-destructive">{message}</p>;
    const unsaved = form.data.pix_code !== pix.code;

    return <>
        <Head title="Apoio por Pix" />
        <header>
            <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Administração</p>
            <h1 className="mt-1 text-3xl font-semibold">Apoio por Pix</h1>
            <p className="mt-1 max-w-3xl text-muted-foreground">Configure o Pix mostrado na página /apoie. Os pagamentos vão direto para a conta do Mercado Pago: acompanhe os recebimentos por lá, porque o portal não os registra.</p>
        </header>

        <form onSubmit={submit} noValidate className="mt-6 grid max-w-4xl gap-6 rounded-xl border border-border bg-card p-5 md:grid-cols-[14rem_minmax(0,1fr)]">
            <div>
                <p className="text-sm font-semibold">QR Code do código salvo</p>
                {pix.qr_url ? <img src={pix.qr_url} alt="QR Code do Pix de apoio" width={224} height={224} className="mt-2 aspect-square w-full max-w-56 rounded-lg border border-border bg-white object-contain p-2" />
                    : <p className="mt-2 grid aspect-square w-full max-w-56 place-items-center rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Salve o código Pix para gerar o QR Code.</p>}
                {pix.qr_url && unsaved && <p className="mt-2 text-xs text-muted-foreground">O código foi editado. O QR Code muda ao salvar.</p>}
            </div>

            <div className="min-w-0 space-y-5">
                <div>
                    <label htmlFor="support-code" className="text-sm font-semibold">Código Pix copia e cola</label>
                    <textarea id="support-code" rows={4} spellCheck={false} autoComplete="off" value={form.data.pix_code} onChange={event => form.setData('pix_code', event.target.value)}
                        aria-invalid={Boolean(form.errors.pix_code)} aria-describedby={`support-code-hint${form.errors.pix_code ? ' support-code-error' : ''}`}
                        className="mt-2 block w-full break-all rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs" />
                    <p id="support-code-hint" className="mt-1.5 text-xs text-muted-foreground">Use o Pix estático do Mercado Pago, sem valor definido. O portal gera o QR Code a partir dele. O código fica visível para qualquer visitante, inclusive a chave Pix.</p>
                    {error('support-code-error', form.errors.pix_code)}
                    {pix.receiver && !unsaved && <p className="mt-2 text-sm">Recebedor no código salvo: <strong className="break-words">{pix.receiver}</strong></p>}
                </div>

                <div className="rounded-lg bg-muted p-4">
                    <label className="flex items-start gap-3 text-sm font-semibold">
                        <input type="checkbox" className="mt-0.5" checked={form.data.enabled} onChange={event => form.setData('enabled', event.target.checked)} aria-describedby={form.errors.enabled ? 'support-enabled-error' : undefined} />
                        <span>Mostrar o Pix em /apoie<span className="mt-0.5 block font-normal text-muted-foreground">Também exibe os links no rodapé, no menu do celular e no fim das partidas. Antes de ativar, leia o QR Code acima com o app do banco e confira o recebedor.</span></span>
                    </label>
                    {error('support-enabled-error', form.errors.enabled)}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                    <button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}Salvar</button>
                    <a href="/apoie" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm underline">Ver /apoie<ExternalLink aria-hidden="true" className="size-3.5" /></a>
                    <p className="text-sm text-muted-foreground">Situação: <strong className="text-foreground">{pix.available ? 'ativo' : 'desativado'}</strong></p>
                </div>
            </div>
        </form>
    </>;
}
