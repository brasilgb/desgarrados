import { Check, Share2 } from 'lucide-react';
import { useState } from 'react';

/** Native share sheet on phones; copies the address elsewhere. */
export default function ShareButton({ title, url }: { title: string; url: string }) {
    const [status, setStatus] = useState('');

    async function share() {
        try {
            if (typeof navigator.share === 'function') {
                await navigator.share({ title, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            setStatus('Endereço copiado.');
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            setStatus('Não foi possível compartilhar. Copie o endereço na barra do navegador.');
        }
    }

    return <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#cfc4b2] bg-white px-4 py-2 text-sm font-semibold text-[#31453b] hover:border-[#31453b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]">
            {status === 'Endereço copiado.' ? <Check aria-hidden="true" className="h-4 w-4" /> : <Share2 aria-hidden="true" className="h-4 w-4" />}Compartilhar
        </button>
        <span role="status" className="text-sm text-[#625f55]">{status}</span>
    </div>;
}
