import { Link, router, usePage } from '@inertiajs/react';
import { Check, Flag, LoaderCircle, MessageSquare, WifiOff } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { EXPRESSION_INTERVAL_MS, EXPRESSIONS, type EndReason, type ExpressionId, type NoticeCode, type RoomPlayer } from '#games-core/transports/protocol.ts';
import type { PlayerView, TrucoAction, TrucoEvent } from '#games-core/games/truco-gaucho/types.ts';
import PlayerAvatar from '@/components/club/player-avatar';
import TrucoBoard, { TrucoHistory, TrucoHowTo, trucoStatus } from '@/components/features/games/truco/truco-board';
import Countdown from '@/components/games/countdown';
import InviteBox from '@/components/games/invite-box';
import TableShell, { Notice, primaryButton, rulesLabel, secondaryButton } from '@/components/games/table-shell';
import SupportNudge from '@/components/support-nudge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useOnlineRoom } from '@/hooks/use-online-room';
import type { OnlineState } from '@/lib/games/online-room';
import { personRival } from '@/lib/truco/text';

type Config = { target: number; flor: boolean };
type Props = {
    room: { uuid: string; game: string; gameName: string; config: Config; status: string; expiresAt: string; invite: string | null };
    seat: number;
    flash?: { error?: string | null };
};

const NOTICES: Record<NoticeCode, string> = {
    disabled: 'As mesas online foram desativadas. Não é possível começar outra partida agora.',
    expired: 'O prazo desta mesa acabou. Abra outra para continuar jogando.',
    closed: 'Esta mesa já foi encerrada.',
    player_removed: 'O adversário não pode mais jogar.',
};

/** Why the match ended, from the side of who reads. */
function endText(reason: EndReason | null, won: boolean, rival: string): string {
    switch (reason) {
        case 'completed': return won ? 'Você fechou os tentos da partida.' : `${rival} fechou os tentos da partida.`;
        case 'forfeit': return won ? `${rival} abandonou a partida.` : 'Você abandonou a partida.';
        case 'inactivity': return won ? `${rival} deixou o tempo acabar.` : 'O seu tempo acabou mais de uma vez.';
        case 'disconnected': return won ? `${rival} não voltou a tempo: vitória por W.O.` : 'Você não voltou a tempo: derrota por W.O.';
        case 'account_removed': return 'A conta de um dos jogadores foi suspensa ou excluída.';
        case 'both_absent': return 'Os dois saíram da mesa. A partida terminou sem vencedor.';
        case 'admin': return 'A administração encerrou esta partida, sem vencedor.';
        case 'infrastructure': return 'A partida foi encerrada por uma falha do serviço, sem vencedor.';
        case 'expired': return 'O convite expirou antes de a partida começar.';
        default: return 'A mesa foi cancelada antes de a partida começar.';
    }
}

/** A private online table, from the invite to the rematch. The server decides; this page only shows. */
export default function GameRoomPage() {
    const { room: page, seat, flash } = usePage<Props>().props;
    const { online, state } = useOnlineRoom<PlayerView, TrucoAction, TrucoEvent>(page.uuid, seat);
    const { room, connection } = state;
    const me = room?.players.find(player => player.seat === seat);
    const rival = room?.players.find(player => player.seat !== seat);
    const status = room?.match.status;
    const title = !room ? 'Mesa online' : status === 'waiting' ? (rival ? 'Tudo pronto?' : 'Aguardando o adversário') : rival ? `Você × ${rival.nickname}` : 'Mesa online';

    return <TableShell title={title} path="/jogos/mesas/nova">
        <div className="space-y-4">
            {flash?.error && <Notice tone="warning">{flash.error}</Notice>}
            <ConnectionNotice state={state} onReturn={online.connect} />
            {state.notice && <Notice tone="warning">{NOTICES[state.notice]}</Notice>}
            {!room && connection === 'connecting' && <div aria-busy="true" className="grid min-h-72 place-items-center rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] text-[#31453b]"><p role="status" className="flex items-center gap-3 font-semibold"><LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />Entrando na mesa…</p></div>}
            {room && me && status === 'waiting' && <Lobby page={page} me={me} rival={rival} connected={connection === 'online'} onReady={ready => online.ready(ready)} />}
            {room && me && rival && state.view && (status === 'playing' || status === 'finished' || status === 'abandoned') && <Match state={state} view={state.view} me={me} rival={rival} online={online} config={page.config} />}
            {room && (status === 'cancelled' || (status !== 'waiting' && !state.view)) && <Ended title="Mesa encerrada" text={endText(room.match.endReason, false, rival?.nickname ?? 'O adversário')} />}
        </div>
    </TableShell>;
}

function ConnectionNotice({ state: { connection, room }, onReturn }: { state: OnlineState<PlayerView>; onReturn: () => void }) {
    if (connection === 'reconnecting') return <Notice tone="warning"><WifiOff aria-hidden="true" className="mr-2 inline h-4 w-4" />Sem conexão com a mesa. Reconectando… O seu lugar está guardado.</Notice>;
    if (connection === 'replaced') return <div className="space-y-3"><Notice tone="warning">Esta mesa foi aberta em outra aba ou aparelho. Só uma delas joga por vez.</Notice><Button type="button" onClick={onReturn} className={primaryButton}>Jogar aqui</Button></div>;
    if (connection === 'refused') return <Ended title="Não foi possível entrar" text="A mesa foi encerrada ou a sessão deste navegador terminou." />;
    if (connection === 'closed' && !room) return <Ended title="Mesa encerrada" text="Esta mesa não existe mais." />;
    if (room?.paused) return <Notice tone="warning">O servidor está com uma instabilidade. Os relógios estão parados, e ninguém perde tempo. A partida continua em instantes.</Notice>;
    return null;
}

function Ended({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
    return <div className="rounded-3xl border-2 border-[#31453b] bg-white p-5 text-center sm:p-7">
        <h2 className="font-serif text-2xl font-bold text-[#31453b]">{title}</h2>
        <p role="status" className="mt-2 leading-7 text-[#3c3a31]">{text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
            {children}
            <Button asChild variant="outline" className={secondaryButton}><Link href="/jogos/mesas/nova">Abrir outra mesa</Link></Button>
            <Button asChild variant="outline" className={secondaryButton}><Link href="/jogos/truco-gaucho">Jogar contra o computador</Link></Button>
        </div>
    </div>;
}

/* ---------- Before the match ---------- */

function Lobby({ page, me, rival, connected, onReady }: { page: Props['room']; me: RoomPlayer; rival: RoomPlayer | undefined; connected: boolean; onReady: (ready: boolean) => void }) {
    return <div className="mx-auto max-w-2xl space-y-4">
        {!rival && page.invite && <InviteBox url={page.invite} gameName={page.gameName} expiresAt={page.expiresAt} />}
        <section aria-labelledby="players-title" className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
            <h2 id="players-title" className="font-serif text-xl font-bold text-[#31453b]">Na mesa</h2>
            <p className="mt-1 text-sm text-[#5c5a50]">{page.gameName} 1×1: {rulesLabel(page.config)}.</p>
            <ul className="mt-4 space-y-3">
                <LobbyPlayer player={me} you />
                {rival ? <LobbyPlayer player={rival} /> : <li className="flex min-h-16 items-center gap-3 rounded-2xl border-2 border-dashed border-[#cfc4b2] px-4 text-[#5c5a50]"><LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 motion-safe:animate-spin" />Aguardando o adversário…</li>}
            </ul>
            <p role="status" className="mt-4 text-sm font-semibold text-[#31453b]">{!rival ? 'Envie o convite. Esta página avisa quando alguém entrar.' : !rival.online ? `${rival.nickname} está fora da página. A partida começa quando voltar.` : me.ready ? `Aguardando ${rival.nickname} ficar pronto…` : rival.ready ? `${rival.nickname} já está pronto. Só falta você.` : 'A partida começa quando os dois estiverem prontos.'}</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {rival && <Button type="button" aria-pressed={me.ready} disabled={!connected} onClick={() => onReady(!me.ready)} className={primaryButton}>{me.ready && <Check aria-hidden="true" />}{me.ready ? 'Pronto! (toque para desfazer)' : 'Estou pronto'}</Button>}
                <ConfirmDialog trigger={<Button type="button" variant="outline" className={secondaryButton}>{me.seat === 0 ? 'Cancelar mesa' : 'Sair da mesa'}</Button>}
                    title={me.seat === 0 ? 'Cancelar esta mesa?' : 'Sair desta mesa?'} text={me.seat === 0 ? 'O convite deixa de valer.' : 'A mesa será encerrada, e o outro jogador precisará criar outra.'} confirm={me.seat === 0 ? 'Cancelar mesa' : 'Sair da mesa'} back="Continuar na mesa"
                    onConfirm={() => router.post(`/jogos/mesas/${page.uuid}/cancelar`)} />
            </div>
        </section>
    </div>;
}

function LobbyPlayer({ player, you = false }: { player: RoomPlayer; you?: boolean }) {
    return <li className="flex min-h-16 items-center gap-3 rounded-2xl border border-[#ded5c5] bg-white px-4 py-2">
        <PlayerAvatar nickname={player.nickname} size="sm" />
        <span className="min-w-0 flex-1"><span className="block break-all font-semibold text-[#31453b]">{player.nickname}{you && ' (você)'}</span><span className="text-sm text-[#5c5a50]">{player.kind === 'guest' ? 'Convidado' : 'Jogador do clube'}{!player.online && ' · fora da página'}</span></span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${player.ready ? 'bg-[#31453b] text-white' : 'bg-[#e8dfcf] text-[#31453b]'}`}>{player.ready ? 'Pronto' : 'Não pronto'}</span>
    </li>;
}

function ConfirmDialog({ trigger, title, text, confirm, back, onConfirm }: { trigger: ReactNode; title: string; text: string; confirm: string; back: string; onConfirm: () => void }) {
    return <Dialog>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent className="border-[#ded5c5] bg-[#fbf8f1] text-[#3c3a31]">
            <DialogHeader><DialogTitle className="font-serif text-xl text-[#31453b]">{title}</DialogTitle><DialogDescription className="leading-6 text-[#5c5a50]">{text}</DialogDescription></DialogHeader>
            <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline" className={secondaryButton}>{back}</Button></DialogClose>
                <DialogClose asChild><Button type="button" onClick={onConfirm} className="min-h-12 bg-[#8f2f1c] px-5 text-base font-semibold text-white hover:bg-[#74261a]">{confirm}</Button></DialogClose>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}

/* ---------- The match ---------- */

type MatchProps = { state: OnlineState<PlayerView>; view: PlayerView; me: RoomPlayer; rival: RoomPlayer; online: ReturnType<typeof useOnlineRoom<PlayerView, TrucoAction, TrucoEvent>>['online']; config: Config };

function Match({ state, view, me, rival, online, config }: MatchProps) {
    const room = state.room!;
    const { match, clock } = room;
    const names = personRival(rival.nickname);
    const playing = match.status === 'playing';
    const connected = state.connection === 'online';
    const won = match.winner === me.seat;
    // Both may ask for the next hand at the same time: the second request is not a mistake.
    const rejection = state.rejection?.action?.type === 'nextHand' ? null : state.rejection?.reason;

    const timer = (seat: number) => playing && clock && !room.paused && clock.kind === 'turn' && clock.seats.includes(seat)
        ? <Countdown key={clock.deadline} deadline={clock.deadline} offset={state.offset} label={seat === me.seat ? 'Seu tempo' : `Tempo de ${rival.nickname}`} announce={seat === me.seat} /> : null;
    const status = !playing && match.endReason !== 'completed' ? { tone: won ? 'win' as const : 'lose' as const, text: endText(match.endReason, won, rival.nickname) }
        : state.pending ? { tone: 'info' as const, text: 'Enviando a sua jogada…' }
            : trucoStatus(view, names);

    return <>
        {playing && !rival.online && rival.returnBy !== null && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#7e402b] px-4 py-3 text-sm font-semibold text-white"><span role="status">{rival.nickname} perdeu a conexão. Se não voltar a tempo, você vence por W.O.</span>{!room.paused && <Countdown deadline={rival.returnBy} offset={state.offset} label="Prazo para voltar" />}</div>}
        {!playing && <Ended title={match.winner === null ? 'Partida encerrada' : won ? 'Vitória!' : 'Não foi dessa vez.'} text={`${endText(match.endReason, won, rival.nickname)}${match.score ? ` Placar: você ${match.score[me.seat]} × ${match.score[rival.seat]} ${rival.nickname}.` : ''}`}>
            {match.status !== 'cancelled' && connected && <Button type="button" disabled={me.wantsRematch || !rival.online} onClick={() => online.rematch()} className={primaryButton}>
                {me.wantsRematch ? `Aguardando ${rival.nickname}…` : rival.wantsRematch ? 'Aceitar revanche' : rival.online ? 'Pedir revanche' : `${rival.nickname} saiu da mesa`}
            </Button>}
        </Ended>}
        {!playing && rival.wantsRematch && !me.wantsRematch && <Notice>{rival.nickname} quer revanche.</Notice>}
        {!playing && <SupportNudge show />}

        <div className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-1.5 min-[360px]:p-3 sm:p-7">
            <TrucoBoard view={view} rival={names} onSend={action => online.send(action)} pending={state.pending as TrucoAction | null} locked={!playing || !connected || room.paused} status={status}
                myNote={timer(me.seat)} rivalNote={timer(rival.seat) ?? (playing && !rival.online ? 'sem conexão' : null)}>
                <Expressions state={state} me={me} rival={rival} disabled={!connected} onSend={id => online.express(id)} />
            </TrucoBoard>
            {rejection && <p role="alert" className="mt-3 text-sm font-semibold text-[#7e402b]">{rejection === 'stale' ? 'A mesa mudou antes da sua jogada. Confira e jogue de novo.' : rejection === 'matchOver' ? 'A partida já terminou.' : 'Essa jogada não é permitida agora.'}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#625f55]">{match.number > 1 && `${match.number}ª partida da mesa · `}{rulesLabel(config)}{playing && clock?.kind === 'between' && !room.paused && ' · a próxima mão começa sozinha'}</p>
                {playing && <ConfirmDialog trigger={<Button type="button" variant="outline" disabled={!connected} className="min-h-11 border-[#cfc4b2] bg-white text-[#7e402b] hover:bg-white"><Flag aria-hidden="true" />Abandonar partida</Button>}
                    title="Abandonar a partida?" text={`A vitória fica com ${rival.nickname}. Fechar a página também conta como abandono se você não voltar em 2 minutos.`} confirm="Abandonar" back="Continuar jogando" onConfirm={() => online.forfeit()} />}
            </div>
            <div className="mt-3 grid gap-3"><TrucoHistory view={view} rival={names} /><TrucoHowTo /></div>
        </div>
    </>;
}

/** Ready-made phrases only. The last one stays on the screen for a few seconds. */
function Expressions({ state, me, rival, disabled, onSend }: { state: OnlineState<PlayerView>; me: RoomPlayer; rival: RoomPlayer; disabled: boolean; onSend: (id: ExpressionId) => void }) {
    const [shown, setShown] = useState<OnlineState<PlayerView>['expression']>(null);
    const [resting, setResting] = useState(false);

    useEffect(() => {
        if (!state.expression) return;
        setShown(state.expression);
        const id = setTimeout(() => setShown(null), 5000);
        return () => clearTimeout(id);
    }, [state.expression]);
    useEffect(() => {
        if (!resting) return;
        const id = setTimeout(() => setResting(false), EXPRESSION_INTERVAL_MS);
        return () => clearTimeout(id);
    }, [resting]);

    return <div className="flex min-h-11 items-center justify-between gap-3">
        <p role="status" className="min-w-0 text-sm">{shown && <span className="inline-block rounded-2xl bg-[#e8dfcf] px-3 py-1.5 text-[#31453b]"><strong className="break-all">{shown.seat === me.seat ? 'Você' : rival.nickname}:</strong> {EXPRESSIONS[shown.id]}</span>}</p>
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild><Button type="button" variant="outline" disabled={disabled || resting} className="min-h-11 shrink-0 border-[#cfc4b2] bg-white text-[#31453b] hover:bg-white"><MessageSquare aria-hidden="true" />Dizer algo</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-[#ded5c5] bg-white text-[#3c3a31]">
                {Object.entries(EXPRESSIONS).map(([id, text]) => <DropdownMenuItem key={id} className="min-h-11 text-base focus:bg-[#f3ede1] focus:text-[#31453b]" onSelect={() => { onSend(id as ExpressionId); setResting(true); }}>{text}</DropdownMenuItem>)}
            </DropdownMenuContent>
        </DropdownMenu>
    </div>;
}
