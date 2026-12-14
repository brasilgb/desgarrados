import { Head } from '@inertiajs/react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import TextLink from '@/components/text-link';

/**
 * Shown after every sign-up attempt, whether the address was new or already had an account, so the
 * page never reveals which e-mails are registered.
 */
export default function Registered({ email }: { email?: string | null }) {
    return (
        <>
            <Head title="Confira seu e-mail" />
            <div className="space-y-6">
                <span className="flex size-14 items-center justify-center rounded-full bg-[#e8dfcf] text-[#31453b]"><MailCheck className="size-7" aria-hidden="true" /></span>
                <div role="status" aria-live="polite">
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a4a2a]">Clube Desgarrados</p>
                    <h1 className="mt-2 font-serif text-3xl font-bold text-[#31453b]">Confira seu e-mail</h1>
                    <p className="mt-3 text-sm leading-6 text-stone-700">
                        Enviamos uma mensagem para {email ? <strong className="break-all">{email}</strong> : 'o endereço informado'}. Abra o link de confirmação e depois entre com a sua senha.
                    </p>
                    <p className="mt-3 text-sm leading-6 text-stone-600">Se este e-mail já tinha conta, a mensagem explica como recuperar o acesso. Não chegou nada em alguns minutos? Confira a caixa de spam.</p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <TextLink href="/login" className="font-semibold text-[#31453b]">Ir para a entrada</TextLink>
                    <TextLink href="/jogos" className="inline-flex items-center gap-2 text-sm text-stone-600"><ArrowLeft className="size-4" aria-hidden="true" /> Voltar aos jogos</TextLink>
                </div>
            </div>
        </>
    );
}

Registered.layout = {
    title: 'Acesso administrativo',
    description: 'Confirme seu e-mail para ativar a conta.',
};
