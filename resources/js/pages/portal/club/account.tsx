import { Form, usePage } from '@inertiajs/react';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import ClubShell, { ClubSection } from '@/components/club/club-shell';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Auth } from '@/types';

type Props = { account: { name: string; email: string; email_verified: boolean }; passwordRules: string };

const inputClass = 'min-h-12 border-linha-forte bg-white text-base';
const labelClass = 'text-sm font-semibold text-stone-700';

function SubmitButton({ processing, idle, busy, tone = 'default' }: { processing: boolean; idle: string; busy: string; tone?: 'default' | 'danger' }) {
    return <Button type="submit" disabled={processing} className={`min-h-12 px-6 text-base font-semibold text-white ${tone === 'danger' ? 'bg-[#8f2f1c] hover:bg-[#74261a]' : 'bg-mate hover:bg-mate-escuro'}`}>
        {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {processing ? busy : idle}
    </Button>;
}

/** Private account data: name, e-mail, password and account deletion. */
export default function ClubAccount({ account, passwordRules }: Props) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const nickname = auth.player?.nickname ?? account.name;
    const [confirmingDeletion, setConfirmingDeletion] = useState(false);
    const [emailChanged, setEmailChanged] = useState(false);

    return <ClubShell title="Conta e segurança" nickname={nickname}>
        <ClubSection id="personal-data" title="Dados pessoais" description="Usados para entrar e recuperar a conta. Não aparecem para outros jogadores.">
            <Form action="/clube/conta" method="patch" options={{ preserveScroll: true }} className="grid gap-5 sm:max-w-lg">
                {({ processing, errors }) => <>
                    <div className="grid gap-2">
                        <label htmlFor="name" className={labelClass}>Nome</label>
                        <Input id="name" name="name" defaultValue={account.name} required maxLength={120} autoComplete="name" aria-invalid={errors.name ? true : undefined} className={inputClass} />
                        <InputError message={errors.name} />
                    </div>
                    <div className="grid gap-2">
                        <label htmlFor="email" className={labelClass}>E-mail</label>
                        <Input id="email" type="email" name="email" defaultValue={account.email} onChange={event => setEmailChanged(event.target.value.trim().toLowerCase() !== account.email.toLowerCase())} required maxLength={255} autoComplete="email" aria-describedby="email-help" aria-invalid={errors.email ? true : undefined} className={inputClass} />
                        <p id="email-help" className="text-xs text-stone-600">Ao trocar o e-mail, enviaremos um link para confirmar o novo endereço.</p>
                        <InputError message={errors.email} />
                    </div>
                    {(emailChanged || errors.current_password) && <div className="grid gap-2">
                        <label htmlFor="account-current-password" className={labelClass}>Senha atual</label>
                        <PasswordInput id="account-current-password" name="current_password" required autoComplete="current-password" aria-describedby="account-current-password-help" aria-invalid={errors.current_password ? true : undefined} className={inputClass} />
                        <p id="account-current-password-help" className="text-xs text-stone-600">Para trocar o e-mail, confirme a sua senha.</p>
                        <InputError message={errors.current_password} />
                    </div>}
                    <div><SubmitButton processing={processing} idle="Salvar dados" busy="Salvando…" /></div>
                </>}
            </Form>
        </ClubSection>

        <ClubSection id="password" title="Alterar senha" description="Ao trocar a senha, os outros aparelhos conectados saem da conta.">
            <Form action="/clube/conta/senha" method="put" errorBag="password" options={{ preserveScroll: true }} resetOnError resetOnSuccess className="grid gap-5 sm:max-w-lg">
                {({ processing, errors }) => <>
                    <div className="grid gap-2">
                        <label htmlFor="current_password" className={labelClass}>Senha atual</label>
                        <PasswordInput id="current_password" name="current_password" required autoComplete="current-password" aria-invalid={errors.current_password ? true : undefined} className={inputClass} />
                        <InputError message={errors.current_password} />
                    </div>
                    <div className="grid gap-2">
                        <label htmlFor="new_password" className={labelClass}>Nova senha</label>
                        <PasswordInput id="new_password" name="password" required autoComplete="new-password" passwordrules={passwordRules} aria-invalid={errors.password ? true : undefined} className={inputClass} />
                        <InputError message={errors.password} />
                    </div>
                    <div className="grid gap-2">
                        <label htmlFor="new_password_confirmation" className={labelClass}>Confirme a nova senha</label>
                        <PasswordInput id="new_password_confirmation" name="password_confirmation" required autoComplete="new-password" passwordrules={passwordRules} className={inputClass} />
                    </div>
                    <div><SubmitButton processing={processing} idle="Alterar senha" busy="Alterando…" /></div>
                </>}
            </Form>
        </ClubSection>

        <ClubSection id="delete-account" tone="danger" title="Excluir a conta" description="Apaga a conta, o apelido e as preferências. O apelido fica livre para outra pessoa. Não dá para desfazer.">
            {!confirmingDeletion
                ? <Button type="button" variant="outline" onClick={() => setConfirmingDeletion(true)} className="min-h-12 border-[#8f2f1c] text-[#8f2f1c] hover:bg-[#f6e3dc]">Quero excluir minha conta</Button>
                : <Form action="/clube/conta" method="delete" errorBag="deletion" className="grid gap-4 sm:max-w-lg">
                    {({ processing, errors }) => <>
                        <p className="flex gap-2 rounded-xl bg-white p-4 text-sm leading-6 text-stone-700"><TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#8f2f1c]" />Para confirmar, digite a sua senha. Registros que a lei obrigue a guardar são mantidos só pelo prazo exigido, sem aparecer no portal.</p>
                        <div className="grid gap-2">
                            <label htmlFor="delete_password" className={labelClass}>Senha</label>
                            <PasswordInput id="delete_password" name="password" required autoFocus autoComplete="current-password" aria-invalid={errors.password ? true : undefined} className={inputClass} />
                            <InputError message={errors.password} />
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <SubmitButton processing={processing} idle="Excluir definitivamente" busy="Excluindo…" tone="danger" />
                            <Button type="button" variant="ghost" onClick={() => setConfirmingDeletion(false)} className="min-h-12">Cancelar</Button>
                        </div>
                    </>}
                </Form>}
        </ClubSection>
    </ClubShell>;
}
