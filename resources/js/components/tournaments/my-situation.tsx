import { Link, router } from '@inertiajs/react';
import { Check, LoaderCircle } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import PartnerForm from '@/components/tournaments/partner-form';
import { primaryButton, secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { hour, moment, type Participation, type TournamentCard } from '@/lib/games/tournaments';

/** The present moment of the server, going on by itself. Starts with what the server drew, so both agree. */
export function useNow(server: string): number {
    const [now, setNow] = useState(() => Date.parse(server));
    useEffect(() => {
        const offset = Date.parse(server) - Date.now();
        const update = () => setNow(Date.now() + offset);
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, [server]);
    return now;
}

/** While something can happen at any moment, asks again from time to time, only with the page in sight. */
export function useFresh(active: boolean, only: string[]) {
    useEffect(() => {
        if (!active) return;
        const ask = () => { if (document.visibilityState === 'visible') router.reload({ only }); };
        const id = setInterval(ask, 10_000);
        document.addEventListener('visibilitychange', ask);
        return () => { clearInterval(id); document.removeEventListener('visibilitychange', ask); };
    }, [active]);
}

const STATUS: Record<Participation['status'], string> = {
    pending: 'Aguardando o parceiro', confirmed: 'Inscrição confirmada', withdrawn: 'Você saiu deste campeonato', disqualified: 'Inscrição desclassificada', champion: 'Campeão!', runner_up: 'Vice-campeão!', out: 'Participação encerrada', cancelled: 'Campeonato cancelado',
};

/** What the player is in this championship and, above all, what to do now. */
export default function MySituation({ tournament, mine, now: server }: { tournament: TournamentCard; mine: Participation; now: string }) {
    const now = useNow(server);
    const [sending, setSending] = useState(false);
    const { pairing } = mine;
    const post = (path: string) => router.post(path, {}, { preserveScroll: true, onStart: () => setSending(true), onFinish: () => setSending(false) });
    const opens = pairing?.opensAt ? Date.parse(pairing.opensAt) : null;
    const canConfirm = pairing?.status === 'scheduled' && !tournament.suspended && opens !== null && now >= opens && !pairing.present;

    return <div className="grid gap-3 text-[#3c3a31]">
        <p className="font-semibold text-[#31453b]">{STATUS[mine.status]}{mine.partner && ` · em dupla com ${mine.partner}`}</p>
        {mine.status === 'pending' && <>
            <p className="text-sm leading-6">{mine.invited ? <>Convite enviado para <strong>{mine.invited}</strong>. A vaga só é sua depois que a outra pessoa aceitar, em “Meus campeonatos”.</> : 'O convite não foi aceito. Convide outra pessoa para garantir a vaga.'}</p>
            {tournament.phase === 'open' && <PartnerForm slug={tournament.slug} label={mine.invited ? 'Trocar o convidado' : 'Apelido do parceiro'} />}
        </>}
        {mine.status === 'confirmed' && !mine.drawn && tournament.phase !== 'cancelled' && <p className="text-sm leading-6">As chaves saem depois do fim das inscrições, em {moment(tournament.registrationClosesAt)}.</p>}
        {pairing && <div className="rounded-xl border border-[#ded5c5] bg-white p-4">
            <p className="text-sm text-[#5c5a50]">{pairing.round}{pairing.scheduledAt && ` · ${moment(pairing.scheduledAt)}`}</p>
            <p className="break-words font-serif text-xl font-bold text-[#31453b]">{pairing.opponent ? `Contra ${pairing.opponent}` : 'Aguardando o adversário da outra chave'}</p>
            {tournament.bestOf > 1 && pairing.opponent && <p className="text-sm">Placar do confronto: {pairing.wins[0]} × {pairing.wins[1]}</p>}
            {tournament.suspended ? <p className="mt-2 text-sm font-semibold text-[#7e402b]">O campeonato está suspenso, e os prazos estão parados.</p>
                : pairing.room ? <div className="mt-3 grid gap-2"><p className="text-sm">A sua mesa está aberta.{pairing.deadline && ` Fique pronto até ${hour(pairing.deadline)}.`}</p><Button asChild className={primaryButton}><Link href={`/jogos/mesas/${pairing.room}`}>Ir para a mesa</Link></Button></div>
                    : pairing.status === 'scheduled' && <div className="mt-3 grid gap-2">
                        {pairing.present ? <p role="status" className="flex items-center gap-2 font-semibold text-[#31453b]"><Check aria-hidden="true" className="h-5 w-5" />Presença confirmada</p>
                            : canConfirm ? <><p className="text-sm">Confirme até {hour(pairing.deadline)} para não perder por W.O.</p><Button type="button" disabled={sending} onClick={() => post(`/jogos/campeonatos/confrontos/${pairing.id}/presenca`)} className={primaryButton}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />}Confirmar presença</Button></>
                                : <p className="text-sm">A confirmação de presença abre em {moment(pairing.opensAt)}.</p>}
                        {(pairing.present || canConfirm) && <p className="text-sm text-[#5c5a50]">{[pairing.partnerPresent === false && 'O seu parceiro ainda não confirmou.', pairing.partnerPresent === true && 'O seu parceiro já confirmou.', pairing.opponentPresent ? 'O outro lado já está pronto.' : 'O outro lado ainda não confirmou.', pairing.present && 'A mesa abre sozinha quando todos confirmarem.'].filter(Boolean).join(' ')}</p>}
                    </div>}
        </div>}
        {mine.canLeave && <Leave slug={tournament.slug} drawn={mine.drawn} pairs={tournament.pairs} />}
    </div>;
}

function Leave({ slug, drawn, pairs }: { slug: string; drawn: boolean; pairs: boolean }) {
    const text: ReactNode = drawn ? `O adversário avança por W.O.${pairs ? ', e o seu parceiro sai junto' : ''}. Não dá para voltar atrás.` : `A vaga fica livre para outra ${pairs ? 'dupla, e a sua é desfeita' : 'pessoa'}. Enquanto as inscrições estiverem abertas, você pode se inscrever de novo.`;
    return <Dialog>
        <DialogTrigger asChild><button type="button" className="min-h-11 justify-self-start text-sm font-semibold text-[#7e402b] underline underline-offset-4">{drawn ? 'Desistir do campeonato' : 'Sair da inscrição'}</button></DialogTrigger>
        <DialogContent className="border-[#ded5c5] bg-[#fbf8f1] text-[#3c3a31]">
            <DialogHeader><DialogTitle className="font-serif text-xl text-[#31453b]">{drawn ? 'Desistir do campeonato?' : 'Sair da inscrição?'}</DialogTitle><DialogDescription className="leading-6 text-[#5c5a50]">{text}</DialogDescription></DialogHeader>
            <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline" className={secondaryButton}>Continuar no campeonato</Button></DialogClose>
                <DialogClose asChild><Button type="button" onClick={() => router.delete(`/jogos/campeonatos/${slug}/inscricao`, { preserveScroll: true })} className="min-h-12 bg-[#8f2f1c] px-5 text-base font-semibold text-white hover:bg-[#74261a]">{drawn ? 'Desistir' : 'Sair'}</Button></DialogClose>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
