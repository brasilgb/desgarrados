import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import PlayerAvatar from '@/components/club/player-avatar';
import { PlayerStatusBadge, formatDate, formatDateTime, type PlayerStatus } from '@/components/club/player-status';
import InputError from '@/components/input-error';

type Player = {
    id: number;
    nickname: string;
    name: string;
    email: string;
    status: PlayerStatus;
    created_at: string | null;
    last_seen_at: string | null;
    location: string | null;
    show_location: boolean;
    is_public: boolean;
    terms_accepted_at: string;
};
type HistoryEntry = { id: number; action: string; actor: string | null; reason: string | null; at: string };
type Props = { player: Player; history: HistoryEntry[]; canModerate: boolean };

const ACTIONS: Record<string, string> = {
    'player.suspended': 'Conta suspensa',
    'player.reactivated': 'Conta reativada',
};

/** One player: account data, privacy choices, moderation and its audit trail. */
export default function PlayerShow() {
    const { player, history, canModerate } = usePage<Props>().props;
    const suspended = player.status === 'suspended';

    return <>
        <Head title={`Jogador ${player.nickname}`} />
        <Link href="/admin/jogadores" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-4" />Jogadores</Link>
        <header className="mt-2 flex flex-wrap items-center gap-4">
            <PlayerAvatar nickname={player.nickname} />
            <div className="min-w-0 flex-1">
                <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Jogador</p>
                <h1 className="break-all text-3xl font-semibold">{player.nickname}</h1>
            </div>
            <PlayerStatusBadge status={player.status} />
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
            <section aria-labelledby="account-title" className="rounded-xl border border-border bg-card p-5">
                <h2 id="account-title" className="text-lg font-semibold">Conta</h2>
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                    <div><dt className="text-muted-foreground">Nome</dt><dd className="mt-0.5 break-words font-medium">{player.name}</dd></div>
                    <div><dt className="text-muted-foreground">E-mail</dt><dd className="mt-0.5 break-all font-medium">{player.email}</dd></div>
                    <div><dt className="text-muted-foreground">Cadastro</dt><dd className="mt-0.5 font-medium">{formatDate(player.created_at)}</dd></div>
                    <div><dt className="text-muted-foreground">Última atividade</dt><dd className="mt-0.5 font-medium">{formatDateTime(player.last_seen_at)}</dd></div>
                    <div><dt className="text-muted-foreground">Termos aceitos em</dt><dd className="mt-0.5 font-medium">{formatDateTime(player.terms_accepted_at)}</dd></div>
                    <div><dt className="text-muted-foreground">Localização</dt><dd className="mt-0.5 font-medium">{player.location ?? 'Não informada'}</dd></div>
                    <div><dt className="text-muted-foreground">Perfil público</dt><dd className="mt-0.5 font-medium">{player.is_public ? 'Visível' : 'Oculto pelo jogador'}</dd></div>
                    <div><dt className="text-muted-foreground">Localização no perfil</dt><dd className="mt-0.5 font-medium">{player.show_location ? 'Exibida' : 'Oculta'}</dd></div>
                </dl>
                <p className="mt-5 text-xs leading-5 text-muted-foreground">Partidas, pontuação e campeonatos ainda não existem. Quando existirem, o painel não terá edição de pontuação nem exclusão de histórico.</p>
            </section>

            <section aria-labelledby="moderation-title" className="rounded-xl border border-border bg-card p-5">
                <h2 id="moderation-title" className="text-lg font-semibold">{suspended ? 'Reativar a conta' : 'Suspender a conta'}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{suspended
                    ? 'O jogador volta a entrar normalmente.'
                    : 'O jogador sai de todas as sessões e não consegue entrar até a reativação. Nada é apagado.'}</p>
                {canModerate ? <Form action={`/admin/jogadores/${player.id}/${suspended ? 'reativar' : 'suspender'}`} method="post" resetOnSuccess className="mt-4 grid gap-3" onBefore={() => suspended || confirm(`Suspender a conta de ${player.nickname}?`)}>
                    {({ processing, errors }) => <>
                        <label htmlFor="reason" className="text-sm font-medium">Motivo <span className="font-normal text-muted-foreground">(opcional, fica no histórico)</span></label>
                        <textarea id="reason" name="reason" rows={3} maxLength={500} className="rounded-lg border-input text-sm" />
                        <InputError message={errors.reason} />
                        <button type="submit" disabled={processing} className={suspended ? 'admin-button' : 'admin-button bg-red-700 hover:bg-red-800'}>
                            {processing && <LoaderCircle aria-hidden="true" className="mr-2 size-4 animate-spin" />}
                            {suspended ? 'Reativar conta' : 'Suspender conta'}
                        </button>
                    </>}
                </Form> : <p className="mt-4 text-sm text-muted-foreground">Você não pode moderar esta conta.</p>}
            </section>
        </div>

        <section aria-labelledby="history-title" className="mt-6 rounded-xl border border-border bg-card p-5">
            <h2 id="history-title" className="text-lg font-semibold">Histórico administrativo</h2>
            {history.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nenhuma ação administrativa registrada para esta conta.</p>
                : <ol className="mt-4 grid gap-3">
                    {history.map(entry => <li key={entry.id} className="rounded-lg border border-border p-3 text-sm">
                        <p className="font-medium">{ACTIONS[entry.action] ?? entry.action}</p>
                        <p className="text-muted-foreground">{formatDateTime(entry.at)}{entry.actor ? ` · por ${entry.actor}` : ''}</p>
                        {entry.reason && <p className="mt-1 break-words">Motivo: {entry.reason}</p>}
                    </li>)}
                </ol>}
        </section>
    </>;
}
