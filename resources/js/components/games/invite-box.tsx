import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/games/copy';

const buttonClass = 'min-h-11 border-[#cfc4b2] bg-white px-4 font-semibold text-[#31453b] hover:border-[#31453b] hover:bg-white';

/** The invite link with the ways to send it. Whoever opens it first and confirms takes the seat. */
export default function InviteBox({ url, gameName, expiresAt }: { url: string; gameName: string; expiresAt: string }) {
    const [status, setStatus] = useState('');
    // Only known in the browser.
    const [canShare, setCanShare] = useState(false);
    useEffect(() => setCanShare(typeof navigator.share === 'function'), []);
    const text = `Bora jogar ${gameName}? Entre na minha mesa no Desgarrados:`;

    async function copy() {
        setStatus(await copyText(url) ? 'Convite copiado.' : 'Não foi possível copiar. Selecione o endereço acima.');
    }
    async function share() {
        try { await navigator.share({ title: `${gameName} no Desgarrados`, text, url }); } catch { /* cancelled by the person */ }
    }

    return <section aria-labelledby="invite-title" className="rounded-2xl border border-[#ded5c5] bg-white p-5">
        <h2 id="invite-title" className="font-serif text-xl font-bold text-[#31453b]">Convide um amigo</h2>
        <p className="mt-1 text-sm leading-6 text-[#5c5a50]">O convite vale para uma pessoa, até {new Date(expiresAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Ela não precisa de cadastro.</p>
        <input readOnly aria-label="Endereço do convite" value={url} onFocus={event => event.target.select()} className="mt-3 block min-h-11 w-full rounded-lg border border-[#cfc4b2] bg-[#fbf8f1] px-3 text-sm text-[#3c3a31]" />
        <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => void copy()} className={buttonClass}>{status === 'Convite copiado.' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}Copiar convite</Button>
            <Button asChild variant="outline" className={buttonClass}><a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a></Button>
            {canShare && <Button type="button" variant="outline" onClick={() => void share()} className={buttonClass}><Share2 aria-hidden="true" />Compartilhar</Button>}
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-[#5c5a50]">{status}</p>
    </section>;
}
