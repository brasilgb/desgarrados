import { Form, Head, Link } from '@inertiajs/react';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NICKNAME_MAX, nicknameProblem } from '@/lib/club/nickname';

type Props = { passwordRules: string };

const inputClass = 'min-h-12 border-stone-300 bg-white px-3.5';

/** Sign-up for the Clube Desgarrados: only what the club needs (name, nickname, e-mail, password). */
export default function Register({ passwordRules }: Props) {
    const [nickname, setNickname] = useState('');
    const nicknameHint = nicknameProblem(nickname);

    return (
        <>
            <Head title="Criar conta no Clube Desgarrados" />
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-[#ded5c5] bg-white/80 p-4 lg:hidden">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#31453b] text-[#f4e9d6]"><AppLogoIcon className="size-8 fill-current" /></span>
                <span><strong className="block font-serif text-lg text-[#31453b]">Desgarrados</strong><span className="text-sm text-stone-600">Clube Desgarrados</span></span>
            </div>

            <div className="space-y-6">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4a2a]">Clube Desgarrados</p>
                    <h1 className="mt-2 font-serif text-3xl font-bold text-[#31453b]">Criar conta</h1>
                    <p className="mt-2 text-sm leading-6 text-stone-600">A conta reserva o seu apelido para as mesas online, o ranking e os campeonatos que estão por vir. Para jogar contra o computador, não precisa de conta.</p>
                </div>

                <Form action="/clube/cadastro" method="post" resetOnError={['password', 'password_confirmation']} className="flex flex-col gap-5" disableWhileProcessing>
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="name" className="text-stone-700">Nome</Label>
                                <Input id="name" name="name" required maxLength={120} autoComplete="name" autoFocus aria-describedby="name-help" aria-invalid={errors.name ? true : undefined} className={inputClass} />
                                <p id="name-help" className="text-xs text-stone-600">Não aparece para outros jogadores.</p>
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="nickname" className="text-stone-700">Apelido público</Label>
                                <Input id="nickname" name="nickname" required maxLength={NICKNAME_MAX} autoComplete="nickname" autoCapitalize="none" spellCheck={false} value={nickname} onChange={event => setNickname(event.target.value)} aria-describedby="nickname-help" aria-invalid={errors.nickname || nicknameHint ? true : undefined} placeholder="ex.: gaucho.velho" className={inputClass} />
                                <p id="nickname-help" className="text-xs text-stone-600">{nicknameHint ?? 'É o nome que os outros jogadores verão. Letras sem acento, números e . _ -'}</p>
                                <InputError message={errors.nickname} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email" className="text-stone-700">E-mail</Label>
                                <Input id="email" type="email" name="email" required maxLength={255} autoComplete="email" aria-describedby="email-help" aria-invalid={errors.email ? true : undefined} placeholder="voce@exemplo.com" className={inputClass} />
                                <p id="email-help" className="text-xs text-stone-600">Para confirmar a conta e recuperar a senha. Não aparece no perfil.</p>
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password" className="text-stone-700">Senha</Label>
                                <PasswordInput id="password" name="password" required autoComplete="new-password" passwordrules={passwordRules} aria-invalid={errors.password ? true : undefined} className={inputClass} />
                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation" className="text-stone-700">Confirme a senha</Label>
                                <PasswordInput id="password_confirmation" name="password_confirmation" required autoComplete="new-password" passwordrules={passwordRules} className={inputClass} />
                            </div>

                            <div className="grid gap-2">
                                <div className="flex items-start gap-3">
                                    <Checkbox id="terms" name="terms" value="1" required className="mt-0.5" aria-invalid={errors.terms ? true : undefined} />
                                    <Label htmlFor="terms" className="text-sm font-normal leading-6 text-stone-700">
                                        <span>Li e aceito os <Link href="/termos-de-uso" target="_blank" className="font-semibold text-[#31453b] underline">Termos de Uso</Link> e a <Link href="/politica-de-privacidade" target="_blank" className="font-semibold text-[#31453b] underline">Política de Privacidade</Link>.</span>
                                    </Label>
                                </div>
                                <InputError message={errors.terms} />
                            </div>

                            <Button type="submit" className="min-h-12 w-full bg-[#31453b] text-base font-semibold text-white hover:bg-[#26382f]" disabled={processing} data-test="register-button">
                                {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                                {processing ? 'Criando a conta…' : 'Criar conta'}
                            </Button>
                        </>
                    )}
                </Form>

                <p className="text-sm text-stone-700">Já tem conta? <TextLink href="/login" className="font-semibold text-[#31453b]">Entrar</TextLink></p>
                <TextLink href="/jogos" className="inline-flex items-center gap-2 text-sm text-stone-600"><ArrowLeft className="size-4" aria-hidden="true" /> Voltar aos jogos</TextLink>
            </div>
        </>
    );
}

Register.layout = {
    title: 'Acesso administrativo',
    description: 'Crie sua conta no Clube Desgarrados.',
};
