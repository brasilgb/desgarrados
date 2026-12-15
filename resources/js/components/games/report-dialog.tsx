import { router } from '@inertiajs/react';
import { Flag } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { secondaryButton } from './table-shell';

export type ReportReason = { value: string; label: string };

/** Reports the nickname of who sits at `seat`. Only reasons to choose: nothing to write. */
export default function ReportDialog({ room, seat, nickname, reasons, compact = false, label = 'Denunciar apelido' }: { label?: string; room: string; seat: number; nickname: string; reasons: ReportReason[]; /** Only the icon. */ compact?: boolean }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

    function change(next: boolean) {
        setOpen(next);
        if (next) { setReason(''); setState('idle'); }
    }
    function send() {
        setState('sending');
        // The table being played must not be touched: only the answer matters.
        router.post(`/jogos/mesas/${room}/denuncia`, { seat, reason }, {
            preserveScroll: true, preserveState: true, only: ['errors'],
            onSuccess: () => setState('sent'), onError: () => setState('failed'), onHttpException: () => { setState('failed'); return false; }, onNetworkError: () => { setState('failed'); return false; },
        });
    }

    return <Dialog open={open} onOpenChange={change}>
        <DialogTrigger asChild>
            {compact
                ? <button type="button" aria-label={`Denunciar o apelido ${nickname}`} title="Denunciar apelido" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[#6b675b] hover:bg-[#f3ede1] hover:text-[#7e402b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e]"><Flag aria-hidden="true" className="h-4 w-4" /></button>
                : <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[#5c5a50] underline underline-offset-4 hover:text-[#7e402b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e]"><Flag aria-hidden="true" className="h-4 w-4" />{label}</button>}
        </DialogTrigger>
        <DialogContent className="border-[#ded5c5] bg-[#fbf8f1] text-[#3c3a31]">
            <DialogHeader><DialogTitle className="font-serif text-xl text-[#31453b]">Denunciar o apelido</DialogTitle><DialogDescription className="break-words leading-6 text-[#5c5a50]">“{nickname}” será analisado pela administração. A pessoa não fica sabendo quem denunciou.</DialogDescription></DialogHeader>
            {state === 'sent' ? <p role="status" className="rounded-xl bg-[#f3ede1] px-4 py-3 font-semibold text-[#31453b]">Denúncia enviada. Gracias por cuidar do salão.</p> : <fieldset className="grid gap-2">
                <legend className="mb-2 font-semibold text-[#31453b]">Qual é o problema?</legend>
                {reasons.map(item => <label key={item.value} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 bg-white px-3 ${reason === item.value ? 'border-[#31453b]' : 'border-[#e2d9c9]'}`}>
                    <input type="radio" name="report-reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value)} className="size-5 shrink-0 accent-[#31453b]" />{item.label}
                </label>)}
                {state === 'failed' && <p role="alert" className="text-sm font-semibold text-[#8f2f1c]">Não foi possível enviar agora. Tente de novo em alguns minutos.</p>}
            </fieldset>}
            <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline" className={secondaryButton}>{state === 'sent' ? 'Fechar' : 'Voltar'}</Button></DialogClose>
                {state !== 'sent' && <Button type="button" disabled={!reason || state === 'sending'} onClick={send} className="min-h-12 bg-[#8f2f1c] px-5 text-base font-semibold text-white hover:bg-[#74261a]">{state === 'sending' ? 'Enviando…' : 'Denunciar'}</Button>}
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
