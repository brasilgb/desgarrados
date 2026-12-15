import { Link, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { FormEvent } from 'react';
import { ChoiceGroup } from '@/components/features/games/game-ui';
import TableShell, { Notice, primaryButton, secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';

type Props = {
    status: 'available' | 'disabled' | 'offline';
    access: 'allowed' | 'guest' | 'unverified' | 'not_player';
    inviteMinutes: number;
    flash?: { error?: string | null };
};

/** Opens a private table: the rules of the match, then the invite. */
export default function CreateRoom() {
    const { status, access, inviteMinutes, flash } = usePage<Props>().props;
    const form = useForm<{ game: string; target: 12 | 24; flor: boolean }>({ game: 'truco-gaucho', target: 12, flor: true });
    const errors = Object.values(form.errors);

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/jogos/mesas');
    }

    return <TableShell title="Jogar com um amigo" path="/jogos/mesas/nova" intro={`Abra uma mesa privada e envie o convite. Ele vale por ${inviteMinutes} minutos, e o seu amigo entra sem cadastro.`}>
        <div className="mx-auto max-w-2xl space-y-4">
            {flash?.error && <Notice tone="warning">{flash.error}</Notice>}
            {status !== 'available' && <Notice tone="warning">{status === 'disabled' ? 'As mesas online estão desativadas no momento.' : 'O servidor de jogos está fora do ar. Tente de novo em alguns minutos.'} <Link href="/jogos/truco-gaucho" className="underline">Jogue contra o computador</Link> enquanto isso.</Notice>}

            {access === 'allowed' && status === 'available' && <form onSubmit={submit} className="space-y-6 rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
                <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Tentos da partida</legend>
                    <ChoiceGroup label="Tentos da partida" value={String(form.data.target) as '12' | '24'} options={[{ value: '12', label: '12 tentos' }, { value: '24', label: '24 tentos' }]} onChange={value => form.setData('target', value === '24' ? 24 : 12)} />
                </fieldset>
                <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Flor</legend>
                    <ChoiceGroup label="Flor" value={form.data.flor ? 'on' : 'off'} options={[{ value: 'on', label: 'Com flor' }, { value: 'off', label: 'Sem flor' }]} onChange={value => form.setData('flor', value === 'on')} />
                </fieldset>
                <p className="text-sm leading-6 text-[#5c5a50]">Partida individual (1×1), pelo regulamento do MTG de 2024 adaptado. São 60 segundos por jogada e 2 minutos para voltar se a conexão cair. O histórico da partida é apagado depois de 30 dias. Não há apostas nem prêmios.</p>
                {errors.length > 0 && <Notice tone="warning">{errors.join(' ')}</Notice>}
                <Button type="submit" disabled={form.processing} className={`w-full sm:w-auto ${primaryButton}`}>{form.processing && <LoaderCircle aria-hidden="true" className="animate-spin" />}{form.processing ? 'Abrindo a mesa…' : 'Abrir mesa e criar convite'}</Button>
            </form>}

            {access !== 'allowed' && <div className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
                <h2 className="font-serif text-xl font-bold text-[#31453b]">{access === 'unverified' ? 'Confirme o seu e-mail' : access === 'guest' ? 'Entre para abrir uma mesa' : 'Só para contas de jogador'}</h2>
                <p className="mt-2 leading-7 text-[#3c3a31]">{access === 'unverified' ? 'Abrir mesas exige o e-mail confirmado. Use o link que enviamos ou peça outro.' : access === 'guest' ? 'Quem abre a mesa precisa de uma conta gratuita do clube. Quem recebe o convite joga sem cadastro.' : 'Esta conta é da equipe do portal. Use uma conta do Clube Desgarrados para abrir mesas.'}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                    {access === 'guest' && <><Button asChild className={primaryButton}><Link href="/login">Entrar</Link></Button><Button asChild variant="outline" className={secondaryButton}><Link href="/clube/cadastro">Criar conta gratuita</Link></Button></>}
                    {access === 'unverified' && <Button asChild className={primaryButton}><Link href="/email/verify">Confirmar e-mail</Link></Button>}
                </div>
            </div>}
        </div>
    </TableShell>;
}
