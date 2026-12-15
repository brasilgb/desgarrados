import { Link, useForm, usePage } from '@inertiajs/react';
import { Armchair, LoaderCircle, MailPlus, User, Users } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { ChoiceGroup } from '@/components/features/games/game-ui';
import AdultCheck from '@/components/games/adult-check';
import TableShell, { Notice, primaryButton, secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';

type Props = {
    status: 'available' | 'disabled' | 'offline';
    access: 'allowed' | 'guest' | 'unverified' | 'not_player';
    inviteMinutes: number;
    lobbyOpen: boolean;
    adultDeclared: boolean;
    flash?: { error?: string | null };
};

type Visibility = 'public' | 'private';
type Format = 'individual' | 'duplas';

/** Opens a table: in the hall, for whoever arrives, or private, with an invite. */
export default function CreateRoom() {
    const { status, access, inviteMinutes, lobbyOpen, adultDeclared, flash } = usePage<Props>().props;
    const { url } = usePage();
    const wanted: Visibility = lobbyOpen && url.includes('tipo=publica') ? 'public' : 'private';
    const form = useForm<{ game: string; format: Format; partner: boolean; target: 12 | 24; flor: boolean; visibility: Visibility; adult: boolean }>({ game: 'truco-gaucho', format: url.includes('modo=duplas') ? 'duplas' : 'individual', partner: false, target: 12, flor: true, visibility: wanted, adult: false });
    const { adult: adultError, ...others } = form.errors;
    const errors = Object.values(others);
    const open = form.data.visibility === 'public';
    const pairs = form.data.format === 'duplas';

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(({ adult, partner, ...data }) => ({ ...data, ...(open && pairs ? { partner } : {}), ...(adultDeclared ? {} : { adult }) }));
        form.post('/jogos/mesas');
    }

    return <TableShell title="Criar uma mesa" path="/jogos/mesas/nova" intro={lobbyOpen ? 'No salão, para jogar com quem chegar, ou só para quem você convidar.' : 'Uma mesa privada para você e os seus amigos.'}>
        <div className="mx-auto max-w-2xl space-y-4">
            {flash?.error && <Notice tone="warning">{flash.error}</Notice>}
            {status !== 'available' && <Notice tone="warning">{status === 'disabled' ? 'As mesas online estão desativadas no momento.' : 'O servidor de jogos está fora do ar. Tente de novo em alguns minutos.'} <Link href="/jogos/truco-gaucho" className="underline">Jogue contra o computador</Link> enquanto isso.</Notice>}

            {access === 'allowed' && status === 'available' && <form onSubmit={submit} className="space-y-6 rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
                <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Modalidade</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Kind name="format" value="individual" current={form.data.format} onChange={value => form.setData('format', value)} icon={<User aria-hidden="true" className="h-5 w-5" />} title="Individual" text="Mano a mano, 1×1" />
                        <Kind name="format" value="duplas" current={form.data.format} onChange={value => form.setData('format', value)} icon={<Users aria-hidden="true" className="h-5 w-5" />} title="Em duplas" text="Quatro na mesa, 2×2" />
                    </div>
                </fieldset>
                {lobbyOpen && <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Quem pode sentar</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Kind name="visibility" value="public" current={form.data.visibility} onChange={value => form.setData('visibility', value)} icon={<Armchair aria-hidden="true" className="h-5 w-5" />} title="Mesa pública" text="Aparece no salão, e qualquer jogador do clube senta" />
                        <Kind name="visibility" value="private" current={form.data.visibility} onChange={value => form.setData('visibility', value)} icon={<MailPlus aria-hidden="true" className="h-5 w-5" />} title="Mesa privada" text="Só quem receber o seu convite" />
                    </div>
                </fieldset>}
                {open && pairs && <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 border-[#e2d9c9] bg-white px-4 py-3 text-[#31453b] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#bb623e]">
                    <input type="checkbox" checked={form.data.partner} onChange={event => form.setData('partner', event.target.checked)} className="size-5 shrink-0 accent-[#31453b]" />
                    <span><span className="block font-semibold">Guardar o lugar do meu parceiro</span><span className="block text-sm text-[#5c5a50]">Você recebe um convite só para ele. Sem isso, quem chegar vira a sua dupla.</span></span>
                </label>}
                <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Tentos da partida</legend>
                    <ChoiceGroup label="Tentos da partida" value={String(form.data.target) as '12' | '24'} options={[{ value: '12', label: '12 tentos' }, { value: '24', label: '24 tentos' }]} onChange={value => form.setData('target', value === '24' ? 24 : 12)} />
                </fieldset>
                <fieldset>
                    <legend className="mb-2 font-semibold text-[#31453b]">Flor</legend>
                    <ChoiceGroup label="Flor" value={form.data.flor ? 'on' : 'off'} options={[{ value: 'on', label: 'Com flor' }, { value: 'off', label: 'Sem flor' }]} onChange={value => form.setData('flor', value === 'on')} />
                </fieldset>
                <p className="text-sm leading-6 text-[#5c5a50]">{open ? 'O seu apelido aparece na lista do salão. Fique nesta mesa enquanto espera: se sair por 2 minutos, ela é desfeita. ' : `O convite vale por ${inviteMinutes} minutos, e ${pairs ? 'os seus três amigos entram' : 'o seu amigo entra'} sem cadastro. `}{pairs ? 'A partida em duplas começa quando os quatro estiverem prontos, e se alguém abandonar a dupla inteira perde. ' : 'Partida individual (1×1). '}As regras são as do regulamento do MTG de 2024, adaptadas. São 60 segundos por jogada e 2 minutos para voltar se a conexão cair. O histórico da partida é apagado depois de 30 dias. Não há apostas nem prêmios.</p>
                {!adultDeclared && <AdultCheck checked={form.data.adult} onChange={value => form.setData('adult', value)} error={adultError} />}
                {errors.length > 0 && <Notice tone="warning">{errors.join(' ')}</Notice>}
                <Button type="submit" disabled={form.processing} className={`w-full sm:w-auto ${primaryButton}`}>{form.processing && <LoaderCircle aria-hidden="true" className="animate-spin" />}{form.processing ? 'Criando a mesa…' : open ? 'Criar mesa pública' : 'Criar mesa e convite'}</Button>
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

function Kind<Value extends string>({ name, value, current, onChange, icon, title, text }: { name: string; value: Value; current: Value; onChange: (value: Value) => void; icon: ReactNode; title: string; text: string }) {
    const chosen = value === current;
    return <label className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-[#31453b] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#bb623e] ${chosen ? 'border-[#31453b]' : 'border-[#e2d9c9] hover:border-[#31453b]'}`}>
        <input type="radio" name={name} value={value} checked={chosen} onChange={() => onChange(value)} className="size-5 shrink-0 accent-[#31453b]" />
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-[#5c5a50]">{text}</span></span>{icon}
    </label>;
}
