import { Head, useForm, usePage } from '@inertiajs/react';
import { ExternalLink, LoaderCircle } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';

type Props = { pix: { enabled: boolean; available: boolean; code: string; receiver: string | null; qr_url: string | null } };

/** "Apoio por Pix": the permanent QR Code, its copy-and-paste code and the switch of /apoie. */
export default function SupportSettings() {
    const { pix } = usePage<Props>().props;
    const form = useForm({ _method: 'put', enabled: pix.enabled, pix_code: pix.code, qr_image: null as File | null });
    const [fileKey, setFileKey] = useState(0);
    const [preview, setPreview] = useState<string | null>(null);
    const image = form.data.qr_image;

    useEffect(() => {
        if (!image) { setPreview(null); return; }
        const url = URL.createObjectURL(image);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);

    function submit(event: FormEvent) {
        event.preventDefault();
        // POST with _method: PHP only reads uploaded files from POST requests.
        form.post('/admin/apoios', {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => { form.setData('qr_image', null); setFileKey(key => key + 1); },
        });
    }

    const error = (id: string, message?: string) => message && <p id={id} role="alert" className="mt-1.5 text-sm font-normal text-destructive">{message}</p>;
    const shown = preview ?? pix.qr_url;

    return <>
        <Head title="Apoio por Pix" />
        <header>
            <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Administração</p>
            <h1 className="mt-1 text-3xl font-semibold">Apoio por Pix</h1>
            <p className="mt-1 max-w-3xl text-muted-foreground">Configure o Pix mostrado na página /apoie. Os pagamentos vão direto para a conta do Mercado Pago: acompanhe os recebimentos por lá, porque o portal não os registra.</p>
        </header>

        <form onSubmit={submit} noValidate className="mt-6 grid max-w-4xl gap-6 rounded-xl border border-border bg-card p-5 md:grid-cols-[14rem_minmax(0,1fr)]">
            <div>
                <p className="text-sm font-semibold">{preview ? 'Nova imagem (ainda não salva)' : 'QR Code atual'}</p>
                {shown ? <img src={shown} alt="QR Code do Pix de apoio" className="mt-2 aspect-square w-full max-w-56 rounded-lg border border-border bg-white object-contain p-2" />
                    : <p className="mt-2 grid aspect-square w-full max-w-56 place-items-center rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nenhuma imagem enviada.</p>}
            </div>

            <div className="min-w-0 space-y-5">
                <div>
                    <label htmlFor="support-qr" className="text-sm font-semibold">Imagem do QR Code</label>
                    <input key={fileKey} id="support-qr" type="file" accept=".png,.jpg,.jpeg,.webp" onChange={event => form.setData('qr_image', event.target.files?.[0] ?? null)}
                        aria-invalid={Boolean(form.errors.qr_image)} aria-describedby={`support-qr-hint${form.errors.qr_image ? ' support-qr-error' : ''}`} className="mt-2 block w-full min-w-0 text-sm" />
                    <p id="support-qr-hint" className="mt-1.5 text-xs text-muted-foreground">PNG, JPG ou WebP, até 1 MB e com pelo menos 200 × 200 pixels. Recorte a imagem para mostrar só o QR Code.</p>
                    {error('support-qr-error', form.errors.qr_image)}
                </div>

                <div>
                    <label htmlFor="support-code" className="text-sm font-semibold">Código Pix copia e cola</label>
                    <textarea id="support-code" rows={4} spellCheck={false} autoComplete="off" value={form.data.pix_code} onChange={event => form.setData('pix_code', event.target.value)}
                        aria-invalid={Boolean(form.errors.pix_code)} aria-describedby={`support-code-hint${form.errors.pix_code ? ' support-code-error' : ''}`}
                        className="mt-2 block w-full break-all rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs" />
                    <p id="support-code-hint" className="mt-1.5 text-xs text-muted-foreground">Use o Pix estático do Mercado Pago, sem valor definido. Ele fica visível para qualquer visitante, inclusive a chave Pix.</p>
                    {error('support-code-error', form.errors.pix_code)}
                    {pix.receiver && form.data.pix_code === pix.code && <p className="mt-2 text-sm">Recebedor no código salvo: <strong className="break-words">{pix.receiver}</strong></p>}
                </div>

                <div className="rounded-lg bg-muted p-4">
                    <label className="flex items-start gap-3 text-sm font-semibold">
                        <input type="checkbox" className="mt-0.5" checked={form.data.enabled} onChange={event => form.setData('enabled', event.target.checked)} aria-describedby={form.errors.enabled ? 'support-enabled-error' : undefined} />
                        <span>Mostrar o Pix em /apoie<span className="mt-0.5 block font-normal text-muted-foreground">Também exibe os links no rodapé, no menu do celular e no fim das partidas. Antes de ativar, leia o QR Code acima com o app do banco e confira se o recebedor é o mesmo do código.</span></span>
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
