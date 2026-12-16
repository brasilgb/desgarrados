import { MailCheck } from 'lucide-react';
import ResendForm from '@/components/agenda/resend-form';
import SubmissionPage from '@/components/agenda/submission-page';

export default function PendingSubmission({ back, hours, resent }: { back: string; hours: number; resent: boolean }) {
    return <SubmissionPage title="Falta confirmar o e-mail" intro="Só depois da confirmação a redação recebe o seu envio." back={back}>
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-areia p-5 text-sm leading-6"><MailCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-terracota-escura" /><p>{resent ? `Se houver um envio aguardando confirmação para esse e-mail, um novo link chega em alguns minutos. O link anterior deixa de valer.` : `Enviamos um link para o e-mail informado. Abra-o em até ${hours} horas e toque em “Confirmar”.`} Confira também a caixa de spam.</p></div>
        <section aria-labelledby="resend" className="rounded-2xl border border-linha bg-papel p-5"><h2 id="resend" className="mb-3 font-serif text-xl font-bold text-mate">Não recebeu?</h2><ResendForm /></section>
    </SubmissionPage>;
}
