import { CircleCheck } from 'lucide-react';
import SubmissionPage from '@/components/agenda/submission-page';

export default function ReceivedSubmission({ back, isEvent }: { back: string; isEvent: boolean }) {
    return <SubmissionPage title={isEvent ? 'Recebemos seu evento para revisão' : 'Recebemos sua informação para revisão'} back={back}>
        <p role="status" className="flex items-start gap-3 rounded-2xl bg-areia p-5 leading-7"><CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-mate" /><span>{isEvent ? 'A redação vai conferir os dados. Se for aprovado, o evento aparece na Agenda Regional.' : 'A redação vai conferir a informação. O evento só muda na agenda se ela for aprovada.'} Se houver dúvida, o contato será pelo e-mail confirmado.</span></p>
    </SubmissionPage>;
}
