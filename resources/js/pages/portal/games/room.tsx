import { Link, router, usePage } from '@inertiajs/react';
import { Check, Flag, LoaderCircle, MessageSquare, Trophy, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EXPRESSION_INTERVAL_MS, EXPRESSIONS, type EndReason, type ExpressionId, type NoticeCode, type RoomPlayer, type RoomSnapshot } from '#games-core/transports/protocol.ts';
import type { PlayerView, TrucoAction, TrucoEvent } from '#games-core/games/truco-gaucho/types.ts';
import PlayerAvatar from '@/components/club/player-avatar';
import TrucoBoard, { TrucoHistory, TrucoHowTo, trucoStatus, type Speech } from '@/components/features/games/truco/truco-board';
import Countdown from '@/components/games/countdown';
import InviteBox from '@/components/games/invite-box';
import PairsSeats from '@/components/games/pairs-seats';
import ReportDialog, { type ReportReason } from '@/components/games/report-dialog';
import TableSettings from '@/components/games/table-settings';
import TableShell, { iconButton, Notice, primaryButton, rulesLabel, secondaryButton } from '@/components/games/table-shell';
import SupportNudge from '@/components/support-nudge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useOnlineRoom } from '@/hooks/use-online-room';
import { useTablePrefs } from '@/hooks/use-table-prefs';
import type { OnlineState } from '@/lib/games/online-room';
import { playSound } from '@/lib/games/sounds';
import { audibleVolume, getPrefs } from '@/lib/games/table-prefs';
import { isMyTurn } from '@/lib/truco/cues';
import { nameOf, pairRival, personRival } from '@/lib/truco/text';

type Config = { target: number; flor: boolean };
type Props = {
    room: { uuid: string; game: string; gameName: string; format: 'individual' | 'duplas'; seats: number; config: Config; public: boolean; status: string; expiresAt: string; invite: string | null };
    seat: number;
    /** The championship this table belongs to. */
    tournament: { title: string; url: string } | null;
    /** Matches of this table are worth points. */
    ranked: boolean;
    reportReasons: ReportReason[];
    flash?: { error?: string | null };
};

const NOTICES: Record<NoticeCode, string> = {
    disabled: 'As mesas online foram desativadas. Não é possível começar outra partida agora.',
    expired: 'O prazo desta mesa acabou. Abra outra para continuar jogando.',
    closed: 'Esta mesa já foi encerrada.',
    player_removed: 'O adversário não pode mais jogar.',
    suspended: 'O campeonato está suspenso. A próxima partida começa quando ele for retomado, e os prazos estão parados.',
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

/** The same for a pair: who left took the partner along. */
function pairEndText(reason: EndReason | null, won: boolean, left: RoomPlayer | undefined, me: RoomPlayer, partner: RoomPlayer | undefined): string {
    if (reason === 'completed') return won ? 'A sua dupla fechou os tentos da partida.' : 'A outra dupla fechou os tentos da partida.';
    if (reason === 'both_absent') return 'Faltou gente das duas duplas na mesa. A partida terminou sem vencedor.';
    const mine = left?.seat === me.seat;
    const who = mine ? 'Você' : left ? `${left.nickname}${left === partner ? ', o seu parceiro,' : ''}` : won ? 'Alguém da outra dupla' : 'Alguém da sua dupla';
    const outcome = won ? 'A sua dupla venceu.' : 'A sua dupla perdeu.';
    switch (reason) {
        case 'forfeit': return `${who} abandonou a partida. ${outcome}`;
        case 'inactivity': return `${who} deixou o tempo acabar mais de uma vez. ${outcome}`;
        case 'disconnected': return `${who} não voltou a tempo. ${won ? 'Vitória' : 'Derrota'} por W.O.`;
        default: return endText(reason, won, 'A outra dupla');
    }
}

function pairsRematch(me: RoomPlayer, others: RoomPlayer[]): string {
    const gone = others.filter(player => !player.online).map(player => player.nickname);
    if (gone.length > 0) return `${listed(gone)} ${gone.length > 1 ? 'saíram' : 'saiu'} da mesa`;
    const wanting = [me, ...others].filter(player => player.wantsRematch).length;
    return me.wantsRematch ? `Aguardando a mesa (${wanting} de 4)…` : wanting > 0 ? `Aceitar revanche (${wanting} de 4)` : 'Pedir revanche';
}

/** An online table, from the invite to the rematch. The server decides; this page only shows. */
export default function GameRoomPage() {
    const { room: page, seat: opened, tournament, reportReasons, flash } = usePage<Props>().props;
    const { online, state } = useOnlineRoom<PlayerView, TrucoAction, TrucoEvent>(page.uuid, opened);
    const seat = state.seat ?? opened;
    const { room, connection } = state;
    const me = room?.players.find(player => player.seat === seat);
    const others = room?.players.filter(player => player.seat !== seat) ?? [];
    const rival = others.find(player => player.seat % 2 !== seat % 2);
    const pairs = page.format === 'duplas';
    const full = others.length === page.seats - 1;
    const nick = (place: number) => room?.players.find(player => player.seat === place)?.nickname ?? '';
    const status = room?.match.status;
    const inMatch = Boolean(state.view && me && full && status !== 'waiting' && status !== 'cancelled');
    const title = !room ? 'Mesa online' : status === 'waiting' ? (full ? 'Tudo pronto?' : pairs ? 'Formando as duplas' : 'Aguardando o adversário') : pairs && full ? `Você e ${nick((seat + 2) % 4)} × ${nick((seat + 1) % 4)} e ${nick((seat + 3) % 4)}` : rival ? `Você × ${rival.nickname}` : 'Mesa online';

    return <TableShell title={title} path="/jogos/mesas/nova" compact={inMatch}>
        <div className="space-y-3 sm:space-y-4">
            {flash?.error && <Notice tone="warning">{flash.error}</Notice>}
            {tournament && <Series tournament={tournament} series={room?.series ?? null} team={seat % 2} />}
            <ConnectionNotice state={state} hall={page.public} inMatch={inMatch} onReturn={online.connect} />
            {state.notice && <Notice tone="warning">{NOTICES[state.notice]}</Notice>}
            {!room && connection === 'connecting' && <div aria-busy="true" className="grid min-h-72 place-items-center rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] text-[#31453b]"><p role="status" className="flex items-center gap-3 font-semibold"><LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />Entrando na mesa…</p></div>}
            {room && me && status === 'waiting' && <Lobby page={page} me={me} others={others} kept={room.kept} readyBy={room.readyBy ?? room.series?.readyBy ?? null} tournament={tournament !== null} offset={state.offset} reasons={reportReasons} connected={connection === 'online'} onReady={ready => online.ready(ready)} />}
            {room && me && rival && full && state.view && (status === 'playing' || status === 'finished' || status === 'abandoned') && <Match state={state} view={state.view} me={me} rival={rival} others={others} online={online} page={page} reasons={reportReasons} />}
            {room && (status === 'cancelled' || (status !== 'waiting' && !state.view)) && <Ended title="Mesa encerrada" text={page.public && room.match.endReason === 'expired' ? 'A mesa ficou tempo demais sem começar e foi desfeita.' : endText(room.match.endReason, false, rival?.nickname ?? 'O adversário')} hall={page.public} />}
        </div>
    </TableShell>;
}

/** In a match, a lost connection is shown over the table itself (Reconnecting). */
function ConnectionNotice({ state: { connection, room }, hall, inMatch, onReturn }: { state: OnlineState<PlayerView>; hall: boolean; inMatch: boolean; onReturn: () => void }) {
    if (connection === 'reconnecting' && inMatch && room?.match.status === 'playing') return null;
    if (connection === 'reconnecting') return <Notice tone="warning"><WifiOff aria-hidden="true" className="mr-2 inline h-4 w-4" />Sem conexão com a mesa. Reconectando… O seu lugar está guardado.</Notice>;
    if (connection === 'replaced') return <div className="space-y-3"><Notice tone="warning">Esta mesa foi aberta em outra aba ou aparelho. Só uma delas joga por vez.</Notice><Button type="button" onClick={onReturn} className={primaryButton}>Jogar aqui</Button></div>;
    if (connection === 'released') return <Ended hall title="O seu lugar foi liberado" text="A partida não começou a tempo, e a mesa voltou a esperar por alguém. Você pode escolher outra." />;
    if (connection === 'refused') return <Ended hall={hall} title="Não foi possível entrar" text="A mesa foi encerrada ou a sessão deste navegador terminou." />;
    if (connection === 'closed' && !room) return <Ended hall={hall} title="Mesa encerrada" text="Esta mesa não existe mais." />;
    if (room?.paused) return <Notice tone="warning">O servidor está com uma instabilidade. Os relógios estão parados, e ninguém perde tempo. A partida continua em instantes.</Notice>;
    return null;
}

/** Where this table is in the championship. Always from the side of who reads. */
function Series({ tournament, series, team }: { tournament: NonNullable<Props['tournament']>; series: RoomSnapshot['series']; team: number }) {
    return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-[#ded5c5] bg-white px-4 py-1 text-sm text-[#3c3a31]">
        <p className="min-w-0"><Trophy aria-hidden="true" className="mr-2 inline h-4 w-4 text-[#7e402b]" /><strong className="text-[#31453b]">{tournament.title}</strong>{series && series.bestOf > 1 && <> · melhor de {series.bestOf}: <span className="whitespace-nowrap">você {series.wins[team]} × {series.wins[1 - team]}</span></>}</p>
        <Link href={tournament.url} className="inline-flex min-h-11 items-center font-semibold text-[#31453b] underline underline-offset-4">Ver o campeonato</Link>
        {series?.suspended && <p role="status" className="basis-full font-semibold text-[#7e402b]">O campeonato está suspenso. Uma partida em andamento vai até o fim, e os prazos estão parados.</p>}
    </div>;
}

function Ended({ title, text, hall = false, decided = false, children }: { title: string; text: string; /** Came from the hall: that is where one goes back to. */ hall?: boolean; /** A match with a winner. */ decided?: boolean; children?: ReactNode }) {
    // It may appear out of sight, above a table being played: bring it into view and start reading from it.
    const { tournament, ranked } = usePage<Props>().props;
    const titleRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        titleRef.current?.focus({ preventScroll: true });
        titleRef.current?.scrollIntoView({ block: 'center' });
    }, []);
    return <div className="rounded-3xl border-2 border-[#31453b] bg-white p-5 text-center sm:p-7">
        <h2 ref={titleRef} tabIndex={-1} className="font-serif text-2xl font-bold text-[#31453b] outline-none">{title}</h2>
        <p role="status" className="mt-2 leading-7 text-[#3c3a31]">{text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
            {children}
            {tournament ? <Button asChild variant="outline" className={secondaryButton}><Link href={tournament.url}>Voltar ao campeonato</Link></Button> : <>
                <Button asChild variant="outline" className={secondaryButton}><Link href={hall ? '/jogos/salao' : '/jogos/mesas/nova'}>{hall ? 'Voltar ao salão' : 'Abrir outra mesa'}</Link></Button>
                {decided && ranked ? <Button asChild variant="outline" className={secondaryButton}><Link href="/clube/partidas">Ver os meus pontos</Link></Button>
                    : <Button asChild variant="outline" className={secondaryButton}><Link href="/jogos/truco-gaucho">Jogar contra o computador</Link></Button>}
            </>}
        </div>
    </div>;
}

/* ---------- Before the match ---------- */

function Lobby({ page, me, others, kept, readyBy, tournament, offset, reasons, connected, onReady }: { page: Props['room']; me: RoomPlayer; others: RoomPlayer[]; kept: number | null; readyBy: number | null; /** Nobody leaves these tables before the match. */ tournament: boolean; offset: number; reasons: ReportReason[]; connected: boolean; onReady: (ready: boolean) => void }) {
    const pairs = page.format === 'duplas';
    const full = others.length === page.seats - 1;
    const rival = pairs ? undefined : others[0];
    const everybody = [me, ...others];
    const waitingFor = others.filter(player => !player.ready).map(player => player.nickname);
    const missing = page.seats - everybody.length;
    // The host may be reading another tab when someone sits.
    const before = useRef(others.length);
    useEffect(() => {
        if (others.length > before.current) playSound('message', audibleVolume(getPrefs()));
        // The invite of a table of pairs closes and opens as people come and go.
        if (others.length !== before.current && pairs && me.seat === 0) router.reload({ only: ['room'] });
        before.current = others.length;
    }, [others.length, pairs, me.seat]);
    const invitable = me.seat === 0 && page.invite !== null && (page.public ? kept !== null : !full);
    useMarkedTitle(full && !me.ready, 'Chegou gente · ');
    return <div className="mx-auto max-w-2xl space-y-4">
        {!full && page.public && <Notice>A mesa está no salão. Fique por aqui: quem sentar aparece nesta página na hora.</Notice>}
        {invitable && <InviteBox key={page.invite} url={page.invite!} gameName={page.gameName} expiresAt={page.expiresAt} kind={!pairs ? 'friend' : page.public ? 'partner' : 'table'} />}
        <section aria-labelledby="players-title" className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:p-7">
            <h2 id="players-title" className="font-serif text-xl font-bold text-[#31453b]">Na mesa</h2>
            <p className="mt-1 text-sm text-[#5c5a50]">{page.gameName} {pairs ? 'em duplas (2×2)' : '1×1'}: {rulesLabel(page.config)}.</p>
            {pairs ? <PairsSeats room={page.uuid} players={everybody} me={me} kept={kept} isPublic={page.public} connected={connected}
                row={(player, role) => <LobbyPlayer as="div" player={player} you={player === me} role={player === me ? undefined : role} report={player === me ? undefined : <ReportDialog compact room={page.uuid} seat={player.seat} nickname={player.nickname} reasons={reasons} />} />} />
                : <ul className="mt-4 space-y-3">
                <LobbyPlayer player={me} you />
                {rival ? <LobbyPlayer player={rival} report={<ReportDialog compact room={page.uuid} seat={rival.seat} nickname={rival.nickname} reasons={reasons} />} /> : <li className="flex min-h-16 items-center gap-3 rounded-2xl border-2 border-dashed border-[#cfc4b2] px-4 text-[#5c5a50]"><LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 motion-safe:animate-spin" />Aguardando o adversário…</li>}
            </ul>}
            <p role="status" className="mt-4 text-sm font-semibold text-[#31453b]">{pairs ? pairsStatus(me, others, missing) : !rival ? (page.public ? 'Esperando alguém puxar o banco.' : 'Envie o convite. Esta página avisa quando alguém entrar.') : !rival.online ? `${rival.nickname} está fora da página. A partida começa quando voltar.` : me.ready ? `Aguardando ${rival.nickname} ficar pronto…` : rival.ready ? `${rival.nickname} já está pronto. Só falta você.` : 'A partida começa quando os dois estiverem prontos.'}</p>
            {full && readyBy !== null && !(me.ready && waitingFor.length === 0) && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#5c5a50]">Tempo para {pairs ? 'os quatro' : 'os dois'} ficarem prontos: <span className="[&_span]:!bg-[#e8dfcf] [&_span]:!text-[#31453b]"><Countdown key={readyBy} deadline={readyBy} offset={offset} label="Tempo para ficar pronto" warnAt={20} announce={!me.ready} onWarn={me.ready ? undefined : () => playSound('hurry', audibleVolume(getPrefs()))} /></span>{tournament && 'Quem não ficar pronto a tempo perde por W.O.'}</p>}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {full && <Button type="button" aria-pressed={me.ready} disabled={!connected} onClick={() => onReady(!me.ready)} className={primaryButton}>{me.ready && <Check aria-hidden="true" />}{me.ready ? 'Pronto! (toque para desfazer)' : 'Estou pronto'}</Button>}
                {!tournament && <ConfirmDialog trigger={<Button type="button" variant="outline" className={secondaryButton}>{me.seat === 0 ? 'Cancelar mesa' : 'Sair da mesa'}</Button>}
                    title={me.seat === 0 ? 'Cancelar esta mesa?' : 'Sair desta mesa?'} text={me.seat === 0 ? (page.public ? 'Ela sai da lista do salão.' : 'O convite deixa de valer.') : page.public || pairs ? 'O lugar fica livre para outra pessoa.' : 'A mesa será encerrada, e o outro jogador precisará criar outra.'} confirm={me.seat === 0 ? 'Cancelar mesa' : 'Sair da mesa'} back="Continuar na mesa"
                    onConfirm={() => router.post(`/jogos/mesas/${page.uuid}/cancelar`)} />}
            </div>
        </section>
        <section aria-labelledby="first-time-title" className="rounded-3xl border border-[#ded5c5] bg-white p-5 sm:p-7">
            <h2 id="first-time-title" className="font-serif text-xl font-bold text-[#31453b]">Primeira vez no truco?</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7 text-[#3c3a31]">
                <li>Cada mão tem três cartas. Quem ganha duas vazas leva a mão.</li>
                <li>Antes da primeira carta vem a rodada de cantos: peça <strong>envido</strong> se tiver duas cartas altas do mesmo naipe, ou diga <strong>passo</strong>.</li>
                <li>Confia nas suas cartas, ou quer blefar? Peça <strong>truco</strong>, e a mão vale mais.</li>
                {pairs && <li>A sua dupla soma junto: o parceiro fica na sua frente, e a primeira resposta de um dos dois vale pelos dois.</li>}
                <li>A mesa dá dicas quando é a sua vez. Você pode desligá-las nos ajustes.</li>
            </ol>
            <div className="mt-4"><TrucoHowTo pairs={pairs} /></div>
        </section>
    </div>;
}

/** What the table of four waits for, in one line. */
function pairsStatus(me: RoomPlayer, others: RoomPlayer[], missing: number): string {
    if (missing > 0) return missing === 1 ? 'Falta uma pessoa para completar a mesa.' : `Faltam ${missing} pessoas para completar a mesa.`;
    const away = others.filter(player => !player.online).map(player => player.nickname);
    if (away.length > 0) return `Fora da página: ${listed(away)}. A partida começa quando todos voltarem.`;
    const slow = others.filter(player => !player.ready).map(player => player.nickname);
    if (!me.ready) return slow.length === 0 ? 'Todos prontos. Só falta você.' : 'Mesa completa! A partida começa quando os quatro estiverem prontos.';
    return `Aguardando ficar pronto: ${listed(slow)}…`;
}

const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`);

function LobbyPlayer({ player, you = false, role, report, as: Tag = 'li' }: { player: RoomPlayer; you?: boolean; /** Where the person sits, in pairs. */ role?: string; report?: ReactNode; as?: 'li' | 'div' }) {
    return <Tag className={`grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-2xl border border-[#ded5c5] bg-white px-4 py-2 ${Tag === 'li' ? 'sm:flex' : ''}`}>
        <PlayerAvatar nickname={player.nickname} size="sm" />
        <span className="min-w-0 flex-1"><span className="block break-all font-semibold text-[#31453b]">{player.nickname}{you && ' (você)'}</span><span className="text-sm text-[#5c5a50]">{role && `${role.charAt(0).toUpperCase()}${role.slice(1)} · `}{player.kind === 'guest' ? 'Convidado' : 'Jogador do clube'}{!player.online && ' · fora da página'}</span></span>
        {report}
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${Tag === 'li' ? 'max-sm:col-start-2 max-sm:row-start-2 max-sm:my-1 max-sm:justify-self-start' : 'col-start-2 row-start-2 my-1 justify-self-start'} ${player.ready ? 'bg-[#31453b] text-white' : 'bg-[#e8dfcf] text-[#31453b]'}`}>{player.ready ? 'Pronto' : 'Não pronto'}</span>
    </Tag>;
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

type MatchProps = { state: OnlineState<PlayerView>; view: PlayerView; me: RoomPlayer; /** The opponent in 1×1; in pairs, the one at the right. */ rival: RoomPlayer; others: RoomPlayer[]; online: ReturnType<typeof useOnlineRoom<PlayerView, TrucoAction, TrucoEvent>>['online']; page: Props['room']; reasons: ReportReason[] };

/** True only when `active` lasts: quick answers should not make the status line blink. */
function useLasting(active: boolean, ms: number): boolean {
    const [lasting, setLasting] = useState(false);
    useEffect(() => {
        if (!active) return setLasting(false);
        const id = setTimeout(() => setLasting(true), ms);
        return () => clearTimeout(id);
    }, [active, ms]);
    return active && lasting;
}

/** With the page in the background, the name of the tab tells that the person is being waited for. */
function useMarkedTitle(active: boolean, text: string) {
    useEffect(() => {
        if (!active) return;
        const mark = `● ${text}`;
        const update = () => {
            const plain = document.title.startsWith(mark) ? document.title.slice(mark.length) : document.title;
            document.title = document.hidden ? mark + plain : plain;
        };
        update();
        document.addEventListener('visibilitychange', update);
        return () => {
            document.removeEventListener('visibilitychange', update);
            if (document.title.startsWith(mark)) document.title = document.title.slice(mark.length);
        };
    }, [active, text]);
}

function Match({ state, view, me, rival, others, online, page, reasons }: MatchProps) {
    const room = state.room!;
    const { match, clock, series } = room;
    const pairs = view.format === 'duplas';
    const team = me.seat % 2;
    const partner = pairs ? others.find(player => player.seat % 2 === team) : undefined;
    const names = pairs ? pairRival([me, ...others].sort((a, b) => a.seat - b.seat).map(player => player.nickname)) : personRival(rival.nickname);
    const playing = match.status === 'playing';
    const connected = state.connection === 'online';
    const won = match.winner === team;
    const absent = playing ? others.filter(player => !player.online && player.returnBy !== null) : [];
    const away = absent.length > 0;
    const ended = pairs ? pairEndText(match.endReason, won, [me, ...others].find(player => player.seat === match.left), me, partner) : endText(match.endReason, won, rival.nickname);
    const sending = useLasting(state.pending !== null, 600);
    const speech = useSpeech(state, me.seat);
    const tableRef = useRef<HTMLDivElement>(null);
    useMarkedTitle(playing && isMyTurn(view), 'Sua vez · ');
    // Both may ask for the next hand at the same time: the second request is not a mistake.
    const rejection = state.rejection?.action?.type === 'nextHand' ? null : state.rejection?.reason;

    // The table of a match that starts (the first one or a rematch) goes to the top of the screen.
    useEffect(() => {
        if (!playing) return;
        tableRef.current?.scrollIntoView({ block: 'start' });
        // The button that started it is gone: the keyboard and the screen reader go on from the table.
        if (document.activeElement === document.body) tableRef.current?.focus({ preventScroll: true });
    }, [match.id, playing]);

    const timer = (seat: number) => playing && clock && !room.paused && clock.kind === 'turn' && clock.seats.includes(seat)
        ? <Countdown key={clock.deadline} deadline={clock.deadline} total={clock.total} offset={state.offset} label={seat === me.seat ? 'Seu tempo' : `Tempo de ${others.find(player => player.seat === seat)?.nickname}`} announce={seat === me.seat} onWarn={seat === me.seat ? () => playSound('hurry', audibleVolume(getPrefs())) : undefined} /> : null;
    const status = !playing && match.endReason !== 'completed' ? { tone: won ? 'win' as const : 'lose' as const, text: ended }
        : sending ? { tone: 'info' as const, text: 'Enviando a sua jogada…' }
            : away ? { tone: 'lose' as const, text: pairs ? `${listed(absent.map(player => player.nickname))} ${absent.length > 1 ? 'perderam' : 'perdeu'} a conexão. Se não voltar a tempo, ${absent.some(player => player === partner) ? 'a sua dupla perde' : 'a outra dupla perde'} por W.O.` : `${rival.nickname} perdeu a conexão. Se não voltar a tempo, você vence por W.O.` }
                : trucoStatus(view, names);

    return <>
        {!playing && <Ended key={match.id} hall={page.public} decided={match.winner !== null} title={match.winner === null ? 'Partida encerrada' : won ? 'Vitória!' : 'Não foi dessa vez.'} text={`${ended}${!match.score ? '' : pairs ? ` Placar: nós ${match.score[team]} × ${match.score[1 - team]} eles.` : ` Placar: você ${match.score[me.seat]} × ${match.score[rival.seat]} ${rival.nickname}.`}`}>
            {series && !series.over && series.readyBy !== null && !series.suspended && <p className="flex basis-full flex-wrap items-center justify-center gap-2 text-sm text-[#5c5a50]">Tempo para a próxima partida do confronto: <span className="[&_span]:!bg-[#e8dfcf] [&_span]:!text-[#31453b]"><Countdown key={series.readyBy} deadline={series.readyBy} offset={state.offset} label="Tempo para a próxima partida" warnAt={30} announce={!me.wantsRematch} /></span></p>}
            {series ? !series.over && match.winner !== null && connected && <Button type="button" disabled={me.wantsRematch || series.suspended} onClick={() => online.rematch()} className={primaryButton}>{me.wantsRematch ? `Pronto. Aguardando ${listed(others.filter(player => !player.wantsRematch).map(player => player.nickname))}…` : 'Estou pronto para a próxima'}</Button>
                : match.status !== 'cancelled' && connected && <Button type="button" disabled={me.wantsRematch || others.some(player => !player.online)} onClick={() => online.rematch()} className={primaryButton}>
                {pairs ? pairsRematch(me, others) : me.wantsRematch ? `Aguardando ${rival.nickname}…` : rival.wantsRematch ? 'Aceitar revanche' : rival.online ? 'Pedir revanche' : `${rival.nickname} saiu da mesa`}
            </Button>}
        </Ended>}
        {!playing && !series && !me.wantsRematch && others.some(player => player.wantsRematch) && <Notice>{listed(others.filter(player => player.wantsRematch).map(player => player.nickname))} {others.filter(player => player.wantsRematch).length > 1 ? 'querem' : 'quer'} revanche.</Notice>}
        {!playing && <SupportNudge show />}

        <div ref={tableRef} role="region" aria-label="Mesa de jogo" tabIndex={-1} className="relative outline-none scroll-mt-[4.75rem] sm:scroll-mt-[5.25rem] min-[768px]:max-[849px]:scroll-mt-[8.5rem]! rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-1.5 min-[360px]:p-2.5 tiny:p-1.5 sm:p-7 short:sm:p-3 landscape-short:scroll-mt-1">
            <TrucoBoard view={view} rival={names} onSend={action => online.send(action)} pending={state.pending as TrucoAction | null} locked={!playing || !connected || room.paused} status={status} speech={speech}
                myNote={playing ? timer(me.seat) : undefined}
                seats={pairs ? Object.fromEntries(others.map(player => [player.seat, { offline: playing && !player.online, note: playing && !player.online && player.returnBy !== null && !room.paused ? <Countdown key={player.returnBy} deadline={player.returnBy} offset={state.offset} label={`Prazo para ${player.nickname} voltar`} /> : timer(player.seat) }])) : undefined}
                turns={clock?.kind === 'turn' ? clock.seats : undefined}
                rivalNote={playing && !pairs ? (away ? (room.paused ? 'sem conexão' : <Countdown key={rival.returnBy} deadline={rival.returnBy!} total={state.reconnectMs ?? undefined} offset={state.offset} label="Prazo para voltar" />) : timer(rival.seat)) : undefined}
                nextHandNote={playing && clock?.kind === 'between' && !room.paused ? <span className="[&_span]:!bg-transparent [&_span]:!p-0"><Countdown key={clock.deadline} deadline={clock.deadline} offset={state.offset} label="A próxima mão começa sozinha em" warnAt={0} /></span> : undefined}
                tools={<><Phrases disabled={!connected} onSend={id => online.express(id)} /><TableSettings phrases /></>} />
            <p role="status" className="sr-only">{speech && `${speech.seat === me.seat ? 'Você' : nameOf(speech.seat, names)}: ${speech.text}`}</p>
            {playing && state.connection === 'reconnecting' && <Reconnecting state={state} onRetry={online.connect} />}
            <Restored at={state.restoredAt} />
            {rejection && <p role="alert" className="mt-3 text-sm font-semibold text-[#7e402b]">{rejection === 'stale' && pairs && (state.rejection?.action?.type === 'quero' || state.rejection?.action?.type === 'naoQuero') ? 'O seu parceiro respondeu antes. Vale a primeira resposta da dupla.' : rejection === 'stale' ? 'A mesa mudou antes da sua jogada. Confira e jogue de novo.' : rejection === 'matchOver' ? 'A partida já terminou.' : 'Essa jogada não é permitida agora.'}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#5c5a50]">{match.number > 1 && `${match.number}ª partida ${series ? 'do confronto' : 'da mesa'} · `}{rulesLabel(page.config)}</p>
                {pairs ? <details className="rounded-xl text-sm text-[#5c5a50] open:basis-full open:bg-[#f3ede1] open:px-3">
                    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold underline underline-offset-4"><Flag aria-hidden="true" className="h-4 w-4" />Denunciar apelido</summary>
                    <div className="flex flex-wrap pb-2">{others.map(player => <ReportDialog key={player.seat} room={page.uuid} seat={player.seat} nickname={player.nickname} reasons={reasons} label={player.nickname} />)}</div>
                </details> : <ReportDialog room={page.uuid} seat={rival.seat} nickname={rival.nickname} reasons={reasons} />}
                {playing && <ConfirmDialog trigger={<Button type="button" variant="outline" disabled={!connected} className="min-h-11 border-[#cfc4b2] bg-white text-[#7e402b] hover:bg-white"><Flag aria-hidden="true" />Abandonar partida</Button>}
                    title="Abandonar a partida?" text={`${pairs ? `A sua dupla perde a partida, e ${partner?.nickname} perde junto.` : `A vitória fica com ${rival.nickname}.`}${series ? ' Vale como derrota no campeonato.' : ''} Fechar a página também conta como abandono se você não voltar em 2 minutos.`} confirm="Abandonar" back="Continuar jogando" onConfirm={() => online.forfeit()} />}
            </div>
            <div className="mt-3 grid gap-3"><TrucoHistory view={view} rival={names} /><TrucoHowTo pairs={pairs} /></div>
        </div>
    </>;
}

/** Over the table, so nothing moves: the attempts and how long the seat is still kept. */
function Reconnecting({ state, onRetry }: { state: OnlineState<PlayerView>; onRetry: () => void }) {
    const { lost, reconnectMs } = state;
    return <div className="absolute inset-0 z-20 rounded-3xl bg-[#f5f0e6]/75 p-4 pt-40 motion-safe:animate-in motion-safe:fade-in">
        <div className="mx-auto max-w-sm rounded-2xl border-2 border-[#bb623e] bg-[#fbf3ec] p-5 text-center text-[#5e2f1a] shadow-xl">
            <p role="alert" className="text-lg font-bold"><WifiOff aria-hidden="true" className="mr-2 inline h-5 w-5" />Sem conexão com a mesa</p>
            <p className="mt-2 flex items-center justify-center gap-2 font-semibold"><LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Reconectando{lost && lost.attempts > 1 ? ` (tentativa ${lost.attempts})` : ''}…</p>
            <p className="mt-3 leading-6">O seu lugar está guardado{lost && reconnectMs ? ' por mais' : '.'}</p>
            {lost && reconnectMs && <p className="[&_span]:!bg-transparent [&_span]:!text-lg [&_span]:!text-inherit"><Countdown deadline={lost.since + reconnectMs} offset={0} label="Tempo para voltar" warnAt={0} /></p>}
            <p className="mt-1 text-sm leading-6">O relógio da jogada continua correndo.</p>
            <button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-full bg-[#8f2f1c] px-5 font-bold text-white hover:bg-[#74261a]">Tentar agora</button>
        </div>
    </div>;
}

function Restored({ at }: { at: number | null }) {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        setShown(at !== null);
        if (at === null) return;
        const id = setTimeout(() => setShown(false), 3000);
        return () => clearTimeout(id);
    }, [at]);
    return <p role="status" className="pointer-events-none absolute inset-x-0 top-2 z-30 text-center">{shown && <span className="inline-flex items-center gap-2 rounded-full bg-[#31453b] px-4 py-2 text-sm font-bold text-white shadow-lg"><Wifi aria-hidden="true" className="h-4 w-4" />Conexão restabelecida</span>}</p>;
}

/** The last phrase said at the table, for a few seconds. In silent mode, only the person's own. */
function useSpeech(state: OnlineState<PlayerView>, me: number): Speech | null {
    const prefs = useTablePrefs();
    const [shown, setShown] = useState<OnlineState<PlayerView>['expression']>(null);
    useEffect(() => {
        const said = state.expression;
        if (!said || (said.seat !== me && getPrefs().silent)) return;
        setShown(said);
        if (said.seat !== me) playSound('message', audibleVolume(getPrefs()));
        const id = setTimeout(() => setShown(null), 4000);
        return () => clearTimeout(id);
    }, [state.expression, me]);
    return shown && (shown.seat === me || !prefs.silent) ? { seat: shown.seat as Speech['seat'], text: EXPRESSIONS[shown.id] } : null;
}

/** Ready-made phrases only, with a pause between them. */
function Phrases({ disabled, onSend }: { disabled: boolean; onSend: (id: ExpressionId) => void }) {
    const [resting, setResting] = useState(false);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!resting) return;
        const id = setTimeout(() => setResting(false), EXPRESSION_INTERVAL_MS);
        return () => clearTimeout(id);
    }, [resting]);

    // While resting it stays focusable: the focus comes back to it when the menu closes.
    return <DropdownMenu modal={false} open={open} onOpenChange={next => setOpen(next && !resting)}>
        <DropdownMenuTrigger asChild><button type="button" disabled={disabled} aria-disabled={resting || undefined} aria-label="Dizer algo" title="Dizer algo" className={`${iconButton} aria-disabled:opacity-50`}><MessageSquare aria-hidden="true" className="h-5 w-5" /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={8} className="grid max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] w-[min(22rem,calc(100vw-1rem))] grid-cols-2 gap-1 overflow-y-auto border-[#ded5c5] bg-white p-2 text-[#3c3a31]">
            {Object.entries(EXPRESSIONS).map(([id, text]) => <DropdownMenuItem key={id} className="min-h-11 rounded-lg bg-[#f3ede1] px-3 text-sm font-semibold leading-5 focus:bg-[#31453b] focus:text-white" onSelect={() => { onSend(id as ExpressionId); setResting(true); }}>{text}</DropdownMenuItem>)}
        </DropdownMenuContent>
    </DropdownMenu>;
}
