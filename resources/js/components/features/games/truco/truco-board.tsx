import { BookOpen, History } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { cardName } from '#games-core/games/truco-gaucho/cards.ts';
import { HAND_VALUES, other } from '#games-core/games/truco-gaucho/engine.ts';
import type { CardId, PlayerView, Seat, TrickResult, TrucoAction } from '#games-core/games/truco-gaucho/types.ts';
import { actionLabel, describeEvent, pendingQuestion, type Rival } from '@/lib/truco/text';
import { GameStatus } from '../game-ui';
import { CardBack, CardFace, CardSlot } from './truco-card';

/*
 * The Truco table as one seat sees it. It knows nothing about who the rival is nor where the match runs:
 * the computer (truco-game.tsx) and the online tables (pages/portal/games/room.tsx) use the same one.
 */

/** The rival is the one expected to act. */
const rivalActing = (view: PlayerView) => (view.phase === 'playing' && view.turn !== view.seat) || (view.phase === 'responding' && view.pending?.caller === view.seat);
const myTurn = (view: PlayerView) => (view.phase === 'playing' && view.turn === view.seat) || (view.phase === 'responding' && view.pending !== null && view.pending.caller !== view.seat);

export type TrucoStatus = { tone: 'info' | 'win' | 'lose'; text: string };

/** What is happening, in one line read aloud by screen readers. */
export function trucoStatus(view: PlayerView, rival: Rival): TrucoStatus {
    const me = view.seat;
    const last = [...view.log].reverse();
    if (view.phase === 'matchOver') {
        const won = view.matchWinner === me;
        return { tone: won ? 'win' : 'lose', text: `${describeEvent({ type: 'match', winner: view.matchWinner! }, me, rival).slice(0, -1)}: ${view.score[me]} a ${view.score[other(me)]}.` };
    }
    if (view.phase === 'handOver') {
        const hand = last.find(event => event.type === 'hand');
        return { tone: view.handWinner === me ? 'win' : 'lose', text: hand ? describeEvent(hand, me, rival) : 'Mão encerrada.' };
    }
    if (view.phase === 'responding' && view.pending && view.pending.caller !== me) return { tone: 'info', text: pendingQuestion(view.pending, rival) };
    if (view.phase === 'responding') return { tone: 'info', text: `Aguardando a resposta ${rival.of}…` };
    if (rivalActing(view)) return { tone: 'info', text: `Vez ${rival.of}…` };
    if (view.canto === me) return { tone: 'info', text: view.legal.some(action => action.type === 'envido' || action.type === 'flor') ? 'Rodada de cantos: peça envido, cante flor ou diga passo.' : 'Rodada de cantos: diga passo para seguir.' };
    // Repeat the outcome of the last bet (envido, flor, an answer) until a card is played.
    const latest = last[0];
    const prefix = latest && (latest.type === 'envido' || latest.type === 'flor' || latest.type === 'answered') ? `${describeEvent(latest, me, rival)} ` : '';
    return { tone: 'info', text: `${prefix}Sua vez: escolha uma carta ou faça um pedido.` };
}

const resultLabel = (result: TrickResult | undefined, me: Seat, rival: Rival) => (result === undefined ? '' : result === 'parda' ? 'Parda' : result === me ? 'Sua' : rival.mark);

/** Envido and flor (side bets) look different from the truco raises, on the dark table too. */
const ENVIDO_STYLE = 'border-[#ecd2b4] bg-[#f6e6d3] text-[#5e3420] hover:bg-[#efd5b8]';

function ActionButton({ action, pending, disabled, onSend }: { action: TrucoAction; pending: PlayerView['pending']; disabled: boolean; onSend: (action: TrucoAction) => void }) {
    const styles: Partial<Record<TrucoAction['type'], string>> = {
        quero: 'border-[#f5f0e6] bg-[#f5f0e6] text-[#1f2f27] hover:bg-white',
        passo: 'border-[#f5f0e6] bg-[#f5f0e6] text-[#1f2f27] hover:bg-white',
        naoQuero: 'border-[#f0b49a] bg-transparent text-[#fbe3d6] hover:bg-white/10',
        irAoBaralho: 'border-white/30 bg-transparent text-[#d4dccf] hover:border-white/60',
        envido: ENVIDO_STYLE, realEnvido: ENVIDO_STYLE, faltaEnvido: ENVIDO_STYLE, flor: ENVIDO_STYLE,
    };
    const style = styles[action.type] ?? 'border-[#c96a44] bg-[#b4582f] text-white hover:bg-[#9c4a26]';
    return <button type="button" disabled={disabled} onClick={() => onSend(action)} className={`min-h-11 disabled:opacity-60 rounded-full border-2 px-3 text-sm font-bold sm:px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4] ${style}`}>{actionLabel(action, pending)}</button>;
}

const CALL_SHOUT: Record<string, string> = { truco: 'Truco!', retruco: 'Retruco!', valeQuatro: 'Vale-quatro!', envido: 'Envido!', realEnvido: 'Real envido!', faltaEnvido: 'Falta envido!', flor: 'Flor!' };

/** Big call in the middle of the table while a bet waits for its answer. */
function CallBanner({ pending, score, target, me, rival }: { me: Seat; rival: Rival; pending: NonNullable<PlayerView['pending']>; score: [number, number]; target: number }) {
    const call = pending.kind === 'truco' ? pending.call : pending.kind === 'envido' ? pending.chain[pending.chain.length - 1] : 'flor';
    const mine = pending.caller === me;
    let stake: string;
    if (pending.kind === 'truco') stake = `Se aceito, a mão vale ${HAND_VALUES[(['truco', 'retruco', 'valeQuatro'].indexOf(pending.call) + 1) as 1 | 2 | 3]}.`;
    else if (pending.kind === 'flor') stake = 'Contraflor vale 6; achicar dá 4.';
    else if (call === 'faltaEnvido') stake = `Vale ${target - Math.max(...score)} ponto(s): o que falta ao líder.`;
    else stake = `Em jogo: ${pending.chain.reduce((sum, item) => sum + (item === 'envido' ? 2 : item === 'realEnvido' ? 3 : 0), 0)} ponto(s).`;
    const tone = pending.kind === 'truco' ? 'border-[#f0b49a] bg-[#a4532f] text-white' : 'border-[#7e402b] bg-[#f6e6d3] text-[#3a2216]';
    return <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 -translate-y-1/2 motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:fade-in">
        <div className={`mx-auto max-w-sm rounded-2xl border-2 px-4 py-3 text-center shadow-xl ${tone}`}>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-90">{mine ? 'Você pediu' : `${rival.label} pediu`}</p>
            <p className="font-serif text-3xl font-bold leading-tight">{CALL_SHOUT[call]}</p>
            <p className="mt-1 text-sm font-semibold">{stake} {mine ? 'Aguardando a resposta…' : 'Responda abaixo.'}</p>
        </div>
    </div>;
}

function ScoreTile({ name, value, target, color, active, mao, note }: { note?: ReactNode; name: string; value: number; target: number; color: string; active: boolean; mao: boolean }) {
    return <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 text-white ${color} ${active ? 'ring-4 ring-[#d4a476]' : ''}`}>
        <dt className="flex items-center gap-1.5 truncate text-xs font-semibold uppercase tracking-normal opacity-90 sm:gap-2 sm:tracking-wider"><span className="truncate">{name}</span>{mao && <span className="rounded-full bg-white/20 px-1.5 text-[0.65rem]">mão</span>}</dt>
        <dd className="flex items-baseline gap-1"><span className="font-serif text-3xl font-bold leading-none tabular-nums">{value}</span><span className="text-sm opacity-80">/ {target}</span></dd>
        <dd aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-[#ecd2b4]" style={{ width: `${Math.min(100, (value / target) * 100)}%` }} /></dd>
        {note && <dd className="mt-1.5 text-xs font-semibold">{note}</dd>}
    </div>;
}

type BoardProps = {
    view: PlayerView;
    rival: Rival;
    onSend: (action: TrucoAction) => void;
    /** Action on its way to the server: nothing else can be sent until it is confirmed. */
    pending?: TrucoAction | null;
    /** No actions at all (disconnected, or a match that ended early). */
    locked?: boolean;
    status?: TrucoStatus;
    /** Extra lines under the score of each side, such as the clock. */
    myNote?: ReactNode;
    rivalNote?: ReactNode;
    /** Buttons at the right of the score. */
    tools?: ReactNode;
    /** Between the score and the status line, such as a confirmation. */
    children?: ReactNode;
};

export default function TrucoBoard({ view, rival, onSend, pending = null, locked = false, status = trucoStatus(view, rival), myNote, rivalNote, tools, children }: BoardProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    /** Keyboard players keep their place: set when a move is sent from inside the game. */
    const keepFocus = useRef(false);

    // The button that had focus may vanish (a played card, an answered bet): move focus to the next useful control.
    useEffect(() => {
        const root = rootRef.current;
        if (!keepFocus.current || !root || pending) return;
        const active = document.activeElement;
        if (active && active !== document.body && root.contains(active) && !(active as HTMLButtonElement).disabled) return;
        const next = root.querySelector<HTMLElement>('[aria-label="Pedidos e respostas"] button') ?? root.querySelector<HTMLElement>('button[aria-label^="Jogar "]:not(:disabled)');
        next?.focus({ preventScroll: true });
    }, [view, pending]);

    function send(action: TrucoAction) {
        keepFocus.current = Boolean(rootRef.current?.contains(document.activeElement));
        onSend(action);
    }

    const me = view.seat;
    const opponent = other(me);
    const busy = locked || pending !== null;
    const sending = pending?.type === 'play' ? pending.card : null;
    const current = view.tricks.length - 1;
    const canPlay = (card: CardId) => view.legal.some(action => action.type === 'play' && action.card === card);
    const actions = locked ? [] : view.legal.filter(action => action.type !== 'play' && action.type !== 'nextHand');
    const ordered = [...actions.filter(action => action.type !== 'irAoBaralho'), ...actions.filter(action => action.type === 'irAoBaralho')];
    const mine = !locked && myTurn(view);
    const rivalTurn = !locked && rivalActing(view);

    return <div ref={rootRef} className="space-y-3">
        {/* Score: always on top of the table, with the target and whose turn it is. */}
        <div className="flex items-stretch gap-2">
            <dl className="flex min-w-0 flex-1 gap-2" aria-label="Placar">
                <ScoreTile name="Você" value={view.score[me]} target={view.config.target} color="bg-[#31453b]" active={mine} mao={view.mao === me} note={myNote} />
                <ScoreTile name={rival.label} value={view.score[opponent]} target={view.config.target} color="bg-[#7e402b]" active={rivalTurn} mao={view.mao === opponent} note={rivalNote} />
            </dl>
            {tools}
        </div>
        {children}
        <GameStatus tone={status.tone}>{status.text}</GameStatus>

        {/* Table. Phones held sideways get two columns: tricks on the left, hands and actions on the right. */}
        <div className="grid gap-3 rounded-2xl bg-[#2f4a3c] p-3 text-[#f5f0e6] shadow-inner sm:p-5 landscape-short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] landscape-short:gap-x-4 landscape-short:p-3">
            <div className="landscape-short:col-start-2">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-wide text-[#d4dccf] sm:tracking-wider">
                    <span className="flex min-w-0 items-center gap-2"><span className="truncate">{rival.label}</span>{rivalTurn && <span className="shrink-0 rounded-full bg-[#f0b49a] px-2 py-0.5 normal-case tracking-normal text-[#3a2216] motion-safe:animate-pulse">pensando…</span>}</span>
                    <span>Mão {view.handNumber} · vale {HAND_VALUES[view.trucoLevel]}</span>
                </div>
                <div className="mt-2 flex justify-center gap-2" aria-label={view.opponentReveal ? `Cartas que sobraram (${rival.label}): ${view.opponentReveal.map(cardName).join(', ') || 'nenhuma'}` : `Cartas na mão ${rival.of}: ${view.opponentCardCount}`} role="img">
                    {view.opponentReveal
                        ? view.opponentReveal.map(card => <CardFace key={card} id={card} size="sm" />)
                        : Array.from({ length: view.opponentCardCount }, (_, index) => <CardBack key={index} size="sm" />)}
                    {(view.opponentReveal?.length ?? view.opponentCardCount) === 0 && <CardSlot size="sm" />}
                </div>
            </div>

            <div className="relative landscape-short:col-start-1 landscape-short:row-span-3 landscape-short:row-start-1 landscape-short:self-center">
                <ol className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Vazas">
                    {[0, 1, 2].map(index => {
                        const trick = view.tricks[index];
                        const result = view.results[index];
                        const active = index === current && view.phase !== 'handOver' && view.phase !== 'matchOver';
                        const label = trick ? `${index + 1}ª vaza: ${rival.label} ${trick[opponent] ? cardName(trick[opponent]) : 'ainda não jogou'}; você ${trick[me] ? cardName(trick[me]) : 'ainda não jogou'}${result !== undefined ? `; resultado: ${resultLabel(result, me, rival).toLowerCase()}` : ''}.` : `${index + 1}ª vaza: não disputada.`;
                        return <li key={index} aria-label={label} className={`flex flex-col items-center gap-1 rounded-xl py-2 ${active ? 'bg-white/10 ring-1 ring-[#d4a476]/60' : ''}`}>
                            <span aria-hidden="true" className="text-[0.65rem] font-semibold uppercase tracking-wider text-[#d4dccf] short:hidden">{index + 1}ª vaza</span>
                            {trick?.[opponent] ? <CardFace id={trick[opponent]!} size="table" /> : <CardSlot size="table" />}
                            <div className="-mt-3 sm:-mt-4">{trick?.[me] ? <CardFace id={trick[me]!} size="table" /> : <CardSlot size="table" />}</div>
                            <span className={`min-h-5 rounded-full px-2 text-xs font-bold ${result === me ? 'bg-[#b9e0a5] text-[#1f2f27]' : result === opponent ? 'bg-[#f0b49a] text-[#3a2216]' : result === 'parda' ? 'bg-[#f5f0e6] text-[#1f2f27]' : ''}`}>{resultLabel(result, me, rival)}</span>
                        </li>;
                    })}
                </ol>
                {view.pending && <CallBanner pending={view.pending} score={view.score} target={view.config.target} me={me} rival={rival} />}
            </div>

            <div className={`rounded-xl p-2 landscape-short:col-start-2 ${mine ? 'bg-white/10 ring-2 ring-[#d4a476]' : ''}`}>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#d4dccf]">
                    <span>Suas cartas</span>
                    {mine && <span className="rounded-full bg-[#d4a476] px-2 py-0.5 text-[#1f2f27]">Sua vez</span>}
                </div>
                <div className="mt-2 flex justify-center gap-2 sm:gap-3">
                    {view.myCards.map(card => {
                        const playable = canPlay(card);
                        return <button key={card} type="button" disabled={!playable || busy} aria-busy={sending === card || undefined} onClick={() => send({ type: 'play', card })} aria-label={`Jogar ${cardName(card)}`}
                            className={`rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4] ${sending === card ? '-translate-y-2 opacity-70' : playable ? 'cursor-pointer motion-safe:transition-transform motion-safe:hover:-translate-y-1' : 'cursor-default opacity-80'}`}>
                            <CardFace id={card} size="lg" />
                        </button>;
                    })}
                    {view.myCards.length === 0 && <CardSlot size="lg" />}
                </div>
            </div>

            {/* Contextual actions, next to the thumb on phones. The row keeps its height to avoid jumps. */}
            <div role="group" aria-label="Pedidos e respostas" className="flex min-h-11 flex-wrap justify-center gap-1.5 sm:gap-2 landscape-short:col-start-2">
                {view.phase === 'handOver' && !locked && <button type="button" disabled={busy} onClick={() => send({ type: 'nextHand' })} className="min-h-11 rounded-full border-2 border-[#f5f0e6] bg-[#f5f0e6] px-5 text-sm font-bold text-[#1f2f27] hover:bg-white disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4]">Próxima mão</button>}
                {ordered.map(action => <ActionButton key={action.type} action={action} pending={view.pending} disabled={busy} onSend={send} />)}
            </div>
        </div>
    </div>;
}

export function TrucoHistory({ view, rival }: { view: PlayerView; rival: Rival }) {
    return <details open className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><History aria-hidden="true" className="h-4 w-4" />Histórico da mão</summary>
    <ol className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm leading-6 text-[#3c3a31]">
        {view.log.map((event, index) => <li key={index}>{describeEvent(event, view.seat, rival)}</li>)}
    </ol>
</details>;
}

export function TrucoHowTo() {
    return <details className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><BookOpen aria-hidden="true" className="h-4 w-4" />Como jogar (resumo)</summary>
    <div className="mt-3 space-y-3 text-sm leading-6 text-[#3c3a31]">
        <p>Cada mão tem até três vazas: ganha a mão quem fizer duas. Jogue tocando numa carta. O mão abre a primeira vaza e leva os empates.</p>
        <p className="font-semibold">As quatro manilhas, da mais forte para a mais fraca:</p>
        <div className="flex flex-wrap gap-3">
            {(['1-espadas', '1-paus', '7-espadas', '7-ouros'] as CardId[]).map(card => <figure key={card} className="flex w-16 flex-col items-center gap-1 text-center"><CardFace id={card} size="sm" /><figcaption className="text-xs leading-4">{card === '1-espadas' ? 'Espadão' : card === '1-paus' ? 'Bastião' : cardName(card)}</figcaption></figure>)}
        </div>
        <p>Depois vêm os 3, os 2, os ases falsos (copas e ouros), os reis (12), os cavalos (11), as sotas (10), os setes falsos (copas e paus), os 6, os 5 e os 4.</p>
        <ul className="list-disc space-y-1 pl-5">
            <li><strong>Truco</strong> faz a mão valer 2; quem aceitou pode pedir <strong>retruco</strong> (3) e depois <strong>vale-quatro</strong> (4). Recusar dá ao outro o valor anterior.</li>
            <li><strong>Envido</strong> só antes da primeira carta da mão, na rodada de cantos (o mão canta ou passa, depois o pé) ou respondendo a um truco: duas cartas do mesmo naipe somam 20 mais os valores (figuras valem 0). Envido vale 2, real envido 3 e falta envido o que falta para o líder fechar a partida.</li>
            <li><strong>Flor</strong> (opcional): três cartas do mesmo naipe valem 3 pontos e anulam o envido. Cante antes de jogar sua primeira carta.</li>
            <li><strong>Ir ao baralho</strong> entrega a mão pelo valor atual; sem ter jogado nem falado nada, entrega 2 (ou 4 se o adversário tiver flor).</li>
        </ul>
    </div>
</details>;
}
