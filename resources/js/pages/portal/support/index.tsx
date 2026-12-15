import { Link, usePage } from '@inertiajs/react';
import { Check, Copy, HandHeart } from 'lucide-react';
import { useRef, useState } from 'react';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';

type Props = { pix: { code: string; qr_url: string } | null };

const INTRO = 'O Desgarrados é um projeto independente dedicado à cultura, às tradições, ao entretenimento e às ferramentas gratuitas. Se você gosta do nosso trabalho, contribua voluntariamente com qualquer valor e ajude a manter este espaço vivo.';

/** "Apoie o Desgarrados": one permanent Pix, paid in the bank app. The portal never knows who paid. */
export default function SupportIndex() {
    const { pix } = usePage<Props>().props;

    return <>
        <PortalSeo title="Apoie o Desgarrados" description={INTRO} noindex={!pix} />
        <PortalPageHero image="sobre" width="text" eyebrow="Apoie o Desgarrados" icon={HandHeart} title="Ajude a manter o Desgarrados online" intro={INTRO} />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Apoie' }]} />

        <div className="mx-auto max-w-3xl px-5 py-10">
            {pix ? <PixCard code={pix.code} qrUrl={pix.qr_url} /> : <section className="rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-6 sm:p-8">
                <h2 className="font-serif text-2xl font-bold text-[#31453b]">Em preparação</h2>
                <p className="mt-3 leading-7 text-stone-700">O apoio financeiro pelo portal ainda não está disponível. Enquanto isso, você pode ajudar compartilhando o Desgarrados com quem gosta da nossa cultura ou <Link href="/contribua" className="font-semibold text-[#7e402b] underline">enviando uma história</Link>.</p>
                <Link href="/" className="portal-button-secondary mt-5 inline-flex">Voltar ao início</Link>
            </section>}
            <p className="mt-6 text-sm leading-6 text-stone-700">O Desgarrados continua gratuito para todo mundo, com ou sem apoio. A contribuição é voluntária e não dá vantagens em jogos ou conteúdos.</p>
        </div>
    </>;
}

function PixCard({ code, qrUrl }: { code: string; qrUrl: string }) {
    const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle');
    const codeRef = useRef<HTMLTextAreaElement>(null);

    async function copyCode() {
        let copied = false;
        try {
            await navigator.clipboard.writeText(code);
            copied = true;
        } catch {
            // The Clipboard API needs HTTPS: select the text and try the older command.
            codeRef.current?.select();
            copied = document.execCommand?.('copy') ?? false;
        }
        setCopy(copied ? 'done' : 'manual');
        if (copied) window.setTimeout(() => setCopy('idle'), 4000);
    }

    return <section aria-labelledby="pix-title" className="rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-8">
        <h2 id="pix-title" className="font-serif text-2xl font-bold text-[#31453b]">Contribua com Pix</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] md:items-start">
            <img src={qrUrl} alt="QR Code do Pix para apoiar o Desgarrados" width={240} height={240} className="mx-auto aspect-square w-full max-w-[15rem] rounded-xl border border-[#ded5c5] bg-white object-contain p-3" />
            <div className="min-w-0 space-y-4">
                <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6 text-stone-700">
                    <li>No app do seu banco, escolha <strong>Pix</strong> e leia o QR Code ou cole o código abaixo.</li>
                    <li>Digite o valor que quiser.</li>
                    <li>Confira o recebedor e confirme.</li>
                </ol>
                <div>
                    <label htmlFor="pix-code" className="block text-sm font-semibold">Pix copia e cola</label>
                    <textarea id="pix-code" ref={codeRef} readOnly rows={3} value={code} onFocus={event => event.currentTarget.select()} className="portal-field mt-1.5 resize-none break-all font-mono text-xs" />
                </div>
                <button type="button" onClick={copyCode} className="portal-button inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto">
                    {copy === 'done' ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}{copy === 'done' ? 'Código copiado' : 'Copiar código Pix'}
                </button>
                <p role="status" className={copy === 'manual' ? 'text-sm text-[#7e402b]' : 'sr-only'}>{copy === 'done' ? 'Código Pix copiado.' : copy === 'manual' ? 'Não foi possível copiar sozinho. O código está selecionado: copie pelo menu do aparelho.' : ''}</p>
                <p className="text-xs leading-5 text-stone-600">Não pedimos cadastro nem identificação. O pagamento acontece no seu banco e o portal não recebe a confirmação: guarde o comprovante do app. Veja a <Link href="/politica-de-privacidade" className="font-semibold underline">Política de Privacidade</Link>.</p>
            </div>
        </div>
    </section>;
}
