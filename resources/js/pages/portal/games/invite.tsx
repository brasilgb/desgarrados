import { Link, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { FormEvent } from 'react';
import PlayerAvatar from '@/components/club/player-avatar';
import AdultCheck from '@/components/games/adult-check';
import TableShell, { Notice, primaryButton, rulesLabel, secondaryButton } from '@/components/games/table-shell';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props = {
    invite: { code: string; gameName: string; format: 'individual' | 'duplas'; /** The seat kept at a table of the hall. */ partner: boolean; players: { seat: number; nickname: string }[]; freeSeats: number[]; config: { target: number; flor: boolean }; host: string; expiresAt: string } | null;
    status: 'available' | 'disabled' | 'offline';
    access: 'allowed' | 'guest' | 'unverified' | 'not_player';
    /** Nickname of the signed-in player, or null for a guest. */
    nickname: string | null;
    /** Accounts declare once; guests, at every table. */
    adultDeclared: boolean;
    flash?: { error?: string | null };
};

/** What the invited person sees. The seat is taken only when they confirm. */
export default function Invite() {
    const { invite, status, access, nickname, adultDeclared, flash } = usePage<Props>().props;
    const form = useForm<{ nickname: string; adult: boolean; seat: number | null }>({ nickname: '', adult: false, seat: null });
    const errors = form.errors as Partial<Record<'nickname' | 'invite' | 'adult' | 'seat', string>>;

    const choosing = invite?.format === 'duplas' && !invite.partner;
    // The seat chosen may be taken by someone else meanwhile.
    const chosen = form.data.seat !== null && invite?.freeSeats.includes(form.data.seat) ? form.data.seat : invite?.freeSeats[0] ?? null;
    const sitting = (seat: number) => invite?.players.find(player => player.seat === seat)?.nickname;

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(({ adult, seat, ...data }) => ({ ...data, ...(choosing ? { seat: chosen } : {}), ...(adultDeclared ? {} : { adult }) }));
        form.post(`/jogos/convite/${invite!.code}`);
    }

    if (!invite) return <TableShell title="Convite indisponível" path="/jogos/mesas/nova">
        <div className="mx-auto max-w-2xl rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
            <p className="leading-7 text-[#3c3a31]">Este convite já foi usado, expirou ou a mesa foi cancelada. Peça um novo a quem convidou.</p>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#31453b]"><Link href="/jogos/mesas/nova" className="underline">Abrir a minha mesa</Link><Link href="/jogos/truco-gaucho" className="underline">Jogar contra o computador</Link></p>
        </div>
    </TableShell>;

    return <TableShell title={`${invite.host} chamou você para o truco`} path="/jogos/mesas/nova">
        <form onSubmit={submit} noValidate className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
            {(flash?.error || status !== 'available') && <Notice tone="warning">{flash?.error ?? 'As mesas online estão indisponíveis agora. Tente de novo em alguns minutos.'}</Notice>}
            {errors.invite && <Notice tone="warning">{errors.invite}</Notice>}
            <div className="flex items-center gap-4">
                <PlayerAvatar nickname={invite.host} />
                <p className="min-w-0 leading-7 text-[#3c3a31]"><strong className="break-all">{invite.host}</strong> espera na mesa.<br />{invite.gameName} {invite.format === 'duplas' ? 'em duplas (2×2)' : '1×1'}: {rulesLabel(invite.config)}.</p>
            </div>
            {invite.partner && <p className="text-[#3c3a31]">O lugar guardado é o de <strong>parceiro de {invite.host}</strong>, do outro lado da mesa.</p>}
            {choosing && <fieldset>
                <legend className="mb-2 font-semibold text-[#31453b]">Onde você quer sentar?</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                    {[2, 1, 3].map(seat => {
                        const taken = !invite.freeSeats.includes(seat);
                        const partner = sitting((seat + 2) % 4);
                        return <label key={seat} className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 bg-white px-3 py-2 text-[#31453b] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#bb623e] ${taken ? 'opacity-60' : 'cursor-pointer'} ${chosen === seat ? 'border-[#31453b]' : 'border-[#e2d9c9]'}`}>
                            <input type="radio" name="seat" value={seat} disabled={taken} checked={chosen === seat} onChange={() => form.setData('seat', seat)} className="size-5 shrink-0 accent-[#31453b]" />
                            <span className="min-w-0 text-sm leading-5"><span className="block truncate font-semibold">{taken ? sitting(seat) : partner ? `Dupla com ${partner}` : 'Outra dupla'}</span><span className="block text-[#5c5a50]">{taken ? 'lugar ocupado' : seat === 2 ? `na frente de ${invite.host}` : `ao lado de ${invite.host}`}</span></span>
                        </label>;
                    })}
                </div>
                <InputError message={errors.seat} />
            </fieldset>}
            {invite.partner && access !== 'allowed' ? <div>
                <p className="leading-7 text-[#3c3a31]">{access === 'guest' ? 'Esta mesa é do salão: entre com a sua conta gratuita do clube para ocupar o lugar.' : access === 'unverified' ? 'Confirme o seu e-mail para ocupar o lugar.' : 'Use uma conta do Clube Desgarrados para ocupar o lugar.'}</p>
                {access !== 'not_player' && <div className="mt-3 flex flex-wrap gap-3">{access === 'guest' ? <><Button asChild className={primaryButton}><Link href="/login">Entrar</Link></Button><Button asChild variant="outline" className={secondaryButton}><Link href="/clube/cadastro">Criar conta</Link></Button></> : <Button asChild className={primaryButton}><Link href="/email/verify">Confirmar e-mail</Link></Button>}</div>}
            </div> : <>
            {nickname ? <p className="text-[#3c3a31]">Você entra como <strong>{nickname}</strong>.</p> : <div className="grid gap-2">
                <label htmlFor="guest-nickname" className="font-semibold text-[#31453b]">Seu apelido nesta mesa</label>
                <Input id="guest-nickname" value={form.data.nickname} onChange={event => form.setData('nickname', event.target.value)} maxLength={20} autoComplete="nickname" autoCapitalize="none" spellCheck={false} required
                    aria-invalid={errors.nickname ? true : undefined} aria-describedby="guest-nickname-hint" className="min-h-12 border-[#cfc4b2] bg-white text-base sm:max-w-sm" />
                <p id="guest-nickname-hint" className="text-sm text-[#5c5a50]">De 3 a 20 letras ou números, sem espaços. Não use o seu nome completo.</p>
                <InputError message={errors.nickname} />
            </div>}
            {!adultDeclared && <AdultCheck checked={form.data.adult} onChange={value => form.setData('adult', value)} error={errors.adult} />}
            <Button type="submit" disabled={form.processing || status !== 'available'} className={`w-full sm:w-auto ${primaryButton}`}>{form.processing && <LoaderCircle aria-hidden="true" className="animate-spin" />}{form.processing ? 'Entrando…' : 'Entrar na mesa'}</Button>
            {!nickname && <p className="text-sm leading-6 text-[#5c5a50]">Você joga como convidado, sem cadastro. O apelido e as jogadas ficam guardados por 30 dias. Tem conta? <Link href="/login" className="font-semibold text-[#31453b] underline">Entre</Link> antes de aceitar.</p>}
            </>}
        </form>
    </TableShell>;
}
