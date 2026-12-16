import { router, useForm } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import ResendForm from '@/components/agenda/resend-form';
import { FormError, failureText } from '@/components/agenda/submission-form';
import SubmissionPage from '@/components/agenda/submission-page';

type Props = { back: string; result: 'expired' | 'invalid' | null };

/** The token comes after "#": it reaches the server only when the person presses the button. */
export default function ConfirmSubmission({ back, result }: Props) {
    const form = useForm({ token: '' });
    const [read, setRead] = useState(false);
    const [taken, setTaken] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    useEffect(() => {
        // Also when the link is pasted in this same tab: only the part after "#" changes, and nothing reloads.
        const take = () => {
            const token = window.location.hash.slice(1);
            if (token) {
                form.setData('token', token);
                setTaken(true);
                router.replace({ url: window.location.pathname, preserveState: true, preserveScroll: true });
            }
            setRead(true);
        };
        take();
        window.addEventListener('hashchange', take);
        return () => window.removeEventListener('hashchange', take);
    }, []);
    function submit(event: FormEvent) {
        event.preventDefault();
        setFailure(null);
        form.post('/divulgue-seu-evento/confirmar', { onSuccess: () => { form.setData('token', ''); setTaken(false); }, onHttpException: response => { setFailure(response.status === 419 ? 'A página ficou aberta por muito tempo. Abra de novo o link do e-mail.' : failureText(response.status)); return false; }, onNetworkError: () => { setFailure(failureText()); return false; } });
    }
    const problem = taken && !form.processing && form.data.token ? null : result === 'expired' ? 'Este link venceu. Peça outro abaixo: seu envio continua guardado por alguns dias.' : result === 'invalid' ? 'Este link não vale mais: já foi usado ou trocado por um mais novo. Se você já confirmou, está tudo certo.' : read && !form.data.token ? 'Abra o link completo que enviamos ao seu e-mail, ou peça outro abaixo.' : null;

    return <SubmissionPage title="Confirme o seu envio" back={back}>
        {problem
            ? <><p role="alert" className="rounded-2xl bg-areia p-5 font-semibold">{problem}</p><section aria-labelledby="resend" className="rounded-2xl border border-linha bg-papel p-5"><h2 id="resend" className="mb-3 font-serif text-xl font-bold text-mate">Pedir outro link</h2><ResendForm /></section></>
            : <form onSubmit={submit} className="space-y-4 rounded-2xl border border-linha bg-papel p-5"><FormError message={failure} /><p>Toque no botão para confirmar que este e-mail é seu e mandar o envio para a redação.</p><button disabled={form.processing || !form.data.token} className="portal-button w-full sm:w-auto">{form.processing ? 'Confirmando…' : 'Confirmar'}</button></form>}
    </SubmissionPage>;
}
