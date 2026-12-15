import { BookOpen, History, Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cardName, parseCard } from '#games-core/games/truco-gaucho/cards.ts';
import { HAND_VALUES, other, teamOf } from '#games-core/games/truco-gaucho/engine.ts';
import type { CardId, PlayerView, Seat, TrickResult, TrucoAction } from '#games-core/games/truco-gaucho/types.ts';
import { useTablePrefs } from '@/hooks/use-table-prefs';
import { playSound } from '@/lib/games/sounds';
import { audibleVolume } from '@/lib/games/table-prefs';
import { isMyTurn, isRivalTurn, seatsToAct, soundsFor, speechOf } from '@/lib/truco/cues';
import { actionLabel, CALL_SHOUTS, describeEvent, nameOf, pendingQuestion, type Rival } from '@/lib/truco/text';
import { trucoTip } from '@/lib/truco/tips';
import PairsTable, { placeOf, TeamMark, type SeatNote } from './pairs-table';
import { GameStatus } from '../game-ui';
import { CardBack, CardFace, CardSlot } from './truco-card';

/*
 * The Truco table as one seat sees it. It knows nothing about who the rival is nor where the match runs:
 * the computer (truco-game.tsx) and the online tables (pages/portal/games/room.tsx) use the same one.
 */

export type TrucoStatus = { tone: 'info' | 'win' | 'lose'; text: string };

/** What is happening, in one line read aloud by screen readers. */
export function trucoStatus(view: PlayerView, rival: Rival): TrucoStatus {
    const me = view.seat;
    const team = teamOf(me);
    const last = [...view.log].reverse();
    if (view.phase === 'matchOver') {
        const won = view.matchWinner === team;
        return { tone: won ? 'win' : 'lose', text: `${describeEvent({ type: 'match', winner: view.matchWinner! }, me, rival).slice(0, -1)}: ${view.score[team]} a ${view.score[other(me)]}.` };
    }
    if (view.phase === 'handOver') {
        const hand = last.find(event => event.type === 'hand');
        return { tone: view.handWinner === team ? 'win' : 'lose', text: hand ? describeEvent(hand, me, rival) : 'Mão encerrada.' };
    }
    if (view.phase === 'responding' && view.pending && isMyTurn(view)) return { tone: 'info', text: pendingQuestion(view.pending, rival) };
    if (view.phase === 'responding') return { tone: 'info', text: `Aguardando a resposta ${view.pending && teamOf(view.pending.caller) !== team ? 'do seu parceiro' : rival.of}…` };
    if (isRivalTurn(view)) return { tone: 'info', text: `Vez ${rival.people ? `de ${nameOf(view.turn, rival)}` : rival.of}…` };
    if (view.canto === me) return { tone: 'info', text: view.legal.some(action => action.type === 'envido' || action.type === 'flor') ? 'Cantos: envido, flor ou passo?' : 'Cantos: diga passo para seguir.' };
    // Repeat the outcome of the last bet (envido, flor, an answer) until a card is played.
    const latest = last[0];
    const prefix = latest && (latest.type === 'envido' || latest.type === 'flor' || latest.type === 'answered') ? `${describeEvent(latest, me, rival)} ` : '';
    return { tone: 'info', text: `${prefix}Sua vez: jogue ou faça um pedido.` };
}

/** Name of the button of a card. It begins with what is printed on it, so it can be asked for by voice: "12, rei de ouros". */
function cardLabel(id: CardId): string {
    const name = cardName(id);
    const { rank } = parseCard(id);
    return name.startsWith(String(rank)) ? name : `${rank}, ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

const resultLabel = (result: TrickResult | undefined, me: Seat, rival: Rival) => (result === undefined ? '' : result === 'parda' ? 'Parda' : result === me ? 'Sua' : rival.mark);

/** Envido and flor (side bets) look different from the truco raises, on the dark table too. */
const ENVIDO_STYLE = 'border-[#ecd2b4] bg-[#f6e6d3] text-[#5e3420] hover:bg-[#efd5b8]';

function ActionButton({ action, pending, disabled, confirming = false, onSend }: { action: TrucoAction; pending: PlayerView['pending']; disabled: boolean; confirming?: boolean; onSend: (action: TrucoAction) => void }) {
    const styles: Partial<Record<TrucoAction['type'], string>> = {
        quero: 'border-[#f5f0e6] bg-[#f5f0e6] text-[#1f2f27] hover:bg-white',
        passo: 'border-[#f5f0e6] bg-[#f5f0e6] text-[#1f2f27] hover:bg-white',
        naoQuero: 'border-[#f0b49a] bg-transparent text-[#fbe3d6] hover:bg-white/10',
        irAoBaralho: 'border-white/30 bg-transparent text-[#d4dccf] hover:border-white/60',
        envido: ENVIDO_STYLE, realEnvido: ENVIDO_STYLE, faltaEnvido: ENVIDO_STYLE, flor: ENVIDO_STYLE,
    };
    const style = confirming ? 'border-[#f0b49a] bg-[#f0b49a] text-[#3a2216]' : styles[action.type] ?? 'border-[#c96a44] bg-[#b4582f] text-white hover:bg-[#9c4a26]';
    return <button type="button" disabled={disabled} onClick={() => onSend(action)} className={`min-h-11 touch-manipulation disabled:opacity-60 rounded-full border-2 px-3 text-sm font-bold sm:px-4 tiny:px-2.5 tiny:text-[.8125rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4] ${style}`}>{confirming ? 'Toque de novo para largar a mão' : actionLabel(action, pending)}</button>;
}

/** Big call in the middle of the table while a bet waits for its answer. */
function CallBanner({ pending, score, target, me, rival, answering }: { me: Seat; /** This seat may answer. */ answering: boolean; rival: Rival; pending: NonNullable<PlayerView['pending']>; score: [number, number]; target: number }) {
    const call = pending.kind === 'truco' ? pending.call : pending.kind === 'envido' ? pending.chain[pending.chain.length - 1] : 'flor';
    const mine = pending.caller === me;
    const ours = teamOf(pending.caller) === teamOf(me);
    let stake: string;
    if (pending.kind === 'truco') stake = `Se aceito, a mão vale ${HAND_VALUES[(['truco', 'retruco', 'valeQuatro'].indexOf(pending.call) + 1) as 1 | 2 | 3]}.`;
    else if (pending.kind === 'flor') stake = rival.people ? 'Contraflor: 3 por flor da mesa.' : 'Contraflor vale 6; achicar dá 4.';
    else if (call === 'faltaEnvido') stake = `Vale ${target - Math.max(...score)} tento(s): o que falta ao líder.`;
    else stake = `Em jogo: ${pending.chain.reduce((sum, item) => sum + (item === 'envido' ? 2 : item === 'realEnvido' ? 3 : 0), 0)} tento(s).`;
    const tone = pending.kind === 'truco' ? 'border-[#f0b49a] bg-[#a4532f] text-white' : 'border-[#7e402b] bg-[#f6e6d3] text-[#3a2216]';
    return <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 -translate-y-1/2 motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:fade-in">
        <div className={`mx-auto max-w-sm rounded-2xl border-2 px-4 py-3 text-center shadow-xl ${tone}`}>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-90">{mine ? 'Você pediu' : `${nameOf(pending.caller, rival)} pediu`}</p>
            <p className="font-serif text-3xl font-bold leading-tight">{CALL_SHOUTS[call]}</p>
            <p className="mt-1 text-sm font-semibold">{stake} {ours || !answering ? 'Aguardando a resposta…' : rival.people && pending.kind !== 'flor' ? 'Vale a primeira resposta da dupla.' : 'Responda abaixo.'}</p>
        </div>
    </div>;
}

/** One mark per tento, twelve to a row, so a match of 24 fills two rows. */
function Tentos({ value, target }: { value: number; target: number }) {
    return <span aria-hidden="true" className="grid grid-cols-[repeat(12,minmax(0,1fr))] gap-[3px]">
        {Array.from({ length: target }, (_, index) => <span key={index} className={`h-1.5 rounded-full motion-safe:transition-colors motion-safe:duration-700 ${index < value ? 'bg-[#f3d9b5]' : 'bg-white/20'}`} />)}
    </span>;
}

function ScoreTile({ name, value, target, color, active, mao, note, mark }: { note?: ReactNode; /** Shape of the pair. */ mark?: ReactNode; name: string; value: number; target: number; color: string; active: boolean; mao: boolean }) {
    return <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 text-white short:py-1.5 tiny:py-1 ${color} ${active ? 'ring-4 ring-[#d4a476]' : ''}`}>
        <dt className="flex items-center justify-between gap-2 text-sm font-semibold"><span className="flex min-w-0 items-center gap-1.5">{mark}<span className="truncate">{name}</span></span>{mao && <span className="shrink-0 rounded-full bg-white/20 px-2 text-xs">mão</span>}</dt>
        <dd className="flex min-h-8 items-center justify-between gap-2"><span className="flex shrink-0 items-baseline gap-1"><span className="font-serif text-3xl font-bold leading-none tabular-nums">{value}</span><span className="text-sm">/ {target}<span className="sr-only sm:not-sr-only"> tentos</span></span></span>{note && <span className="flex min-w-0 flex-1 justify-end text-xs font-semibold">{note}</span>}</dd>
        <dd className="mt-1.5 tiny:hidden"><Tentos value={value} target={target} /></dd>
    </div>;
}

const STAKES = ['Mão simples', 'Truco', 'Retruco', 'Vale-quatro'] as const;

/** What the hand is worth, from 1 to 4, with the raise that waits for an answer. */
function Stakes({ view }: { view: PlayerView }) {
    const asked = view.pending?.kind === 'truco' ? (['truco', 'retruco', 'valeQuatro'].indexOf(view.pending.call) + 1) : null;
    return <span role="img" aria-label={`A mão vale ${HAND_VALUES[view.trucoLevel]} (${STAKES[view.trucoLevel].toLowerCase()})${asked ? `; ${STAKES[asked].toLowerCase()} pedido` : ''}`} className="flex items-center gap-1">
        <span className="mr-0.5 text-xs font-semibold text-[#d4dccf]">Vale</span>
        {HAND_VALUES.map((value, level) => <span key={value} title={STAKES[level]} className={`grid size-5 place-items-center rounded text-xs font-bold ${level === view.trucoLevel ? 'bg-[#ecd2b4] text-[#3a2216]' : level === asked ? 'bg-[#b4582f] text-white ring-2 ring-[#f0b49a] motion-safe:animate-pulse' : level < view.trucoLevel ? 'bg-white/25 text-white' : 'border border-white/30 text-[#d4dccf]'}`}>{value}</span>)}
    </span>;
}

export type Speech = { seat: Seat; text: string };

const BUBBLES = { mine: 'bottom-0 left-1/2 -translate-x-1/2 rounded-br-sm', front: 'top-0 left-1/2 -translate-x-1/2 rounded-tl-sm', left: 'top-[36%] left-0 rounded-bl-sm', right: 'top-[36%] right-0 rounded-br-sm' } as const;

/** What each side says, next to its cards. Words of the game are already in the status line, so these are only drawn. */
function Bubble({ speech, place }: { speech: Speech | null; place: ReturnType<typeof placeOf> }) {
    if (!speech) return null;
    return <span aria-hidden="true" className={`pointer-events-none absolute z-20 w-max max-w-[calc(100%-1rem)] rounded-2xl bg-[#fffdf7] px-4 py-1.5 text-center text-sm font-bold text-[#31453b] shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 ${BUBBLES[place]}`}>{speech.text}</span>;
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
    /** In pairs: the clock and the connection of each seat, and who is expected to act. */
    seats?: Readonly<Record<number, SeatNote>>;
    turns?: readonly number[];
    /** Beside the score of each side, such as the clock. */
    myNote?: ReactNode;
    rivalNote?: ReactNode;
    /** Icon buttons at the right of the status line. */
    tools?: ReactNode;
    /** Time left for the next hand, inside its button. */
    nextHandNote?: ReactNode;
    /** Phrase sent by someone at the table. */
    speech?: Speech | null;
    /** Between the score and the status line, such as a confirmation. */
    children?: ReactNode;
};

export default function TrucoBoard({ view, rival, onSend, pending = null, locked = false, status = trucoStatus(view, rival), seats, turns, myNote, rivalNote, nextHandNote, tools, speech = null, children }: BoardProps) {
    const prefs = useTablePrefs();
    const rootRef = useRef<HTMLDivElement>(null);
    /** Keyboard players keep their place: true while the focus is in the game, even if the button that had it goes away. */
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

    // Sounds and speech come from comparing the view with the one before it.
    const before = useRef<PlayerView | null>(null);
    const [said, setSaid] = useState<Speech | null>(null);
    const volume = useRef(0);
    volume.current = audibleVolume(prefs);
    useEffect(() => {
        const previous = before.current;
        before.current = view;
        if (previous === view) return;
        soundsFor(previous, view).forEach((name, index) => (index === 0 ? playSound(name, volume.current) : setTimeout(() => playSound(name, volume.current), 260)));
        setSaid(speechOf(previous, view));
    }, [view]);
    useEffect(() => {
        if (!said) return;
        const id = setTimeout(() => setSaid(null), 2200);
        return () => clearTimeout(id);
    }, [said]);

    /** Giving the hand away takes two taps: the button is beside the ones used all the time. */
    const [folding, setFolding] = useState(false);
    useEffect(() => setFolding(false), [view]);
    useEffect(() => {
        if (!folding) return;
        const id = setTimeout(() => setFolding(false), 4000);
        return () => clearTimeout(id);
    }, [folding]);

    function send(action: TrucoAction) {
        if (action.type === 'irAoBaralho' && !folding) return setFolding(true);
        onSend(action);
    }

    const me = view.seat;
    const pairs = view.format === 'duplas';
    const opponent = other(me);
    const busy = locked || pending !== null;
    const sending = pending?.type === 'play' ? pending.card : null;
    const current = view.tricks.length - 1;
    const canPlay = (card: CardId) => view.legal.some(action => action.type === 'play' && action.card === card);
    const actions = locked ? [] : view.legal.filter(action => action.type !== 'play' && action.type !== 'nextHand');
    const ordered = [...actions.filter(action => action.type !== 'irAoBaralho'), ...actions.filter(action => action.type === 'irAoBaralho')];
    const mine = !locked && isMyTurn(view);
    const rivalTurn = !locked && isRivalTurn(view);

    const tip = prefs.tips && !locked && !pending ? trucoTip(view) : null;
    const heard = speech ?? said;
    const rivalCards = { role: 'img', 'aria-label': view.opponentReveal ? `Cartas que sobraram (${rival.label}): ${view.opponentReveal.map(cardName).join(', ') || 'nenhuma'}` : `Cartas na mão ${rival.of}: ${view.opponentCardCount}` } as const;
    const dealt = (index: number) => ({ className: 'card-deal', style: { animationDelay: `${index * 90}ms` } });

    return <div ref={rootRef} onFocus={() => { keepFocus.current = true; }} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) keepFocus.current = false; }} className="space-y-2 sm:space-y-3 tiny:space-y-1">
        {/* Score: always on top of the table, with the target and whose turn it is. */}
        <dl className="flex items-stretch gap-2" aria-label="Placar">
            <ScoreTile name={pairs ? 'Nós' : 'Você'} value={view.score[teamOf(me)]} target={view.config.target} color="bg-[#31453b]" mark={pairs ? <TeamMark ours /> : null} active={mine} mao={view.mao === me} note={myNote} />
            <ScoreTile name={rival.label} value={view.score[opponent]} target={view.config.target} color="bg-[#7e402b]" mark={pairs ? <TeamMark ours={false} /> : null} active={pairs ? false : rivalTurn} mao={!pairs && view.mao === opponent} note={rivalNote} />
        </dl>
        {children}
        <div className="flex items-stretch gap-2">
            <GameStatus tone={status.tone} className="flex min-h-11 min-w-0 flex-1 items-center !px-3 !py-1.5 leading-5 sm:!px-4 tiny:text-[.8125rem] tiny:leading-4">{status.text}</GameStatus>
            {tools && <div className="flex shrink-0 items-center gap-2">{tools}</div>}
        </div>

        {/* Table. Phones held sideways get two columns: tricks on the left, hands and actions on the right. */}
        <div className={`grid grid-cols-1 gap-2 rounded-2xl bg-[#2f4a3c] p-3 text-[#f5f0e6] shadow-inner sm:gap-3 sm:p-5 short:gap-2 short:p-3 tiny:gap-1 tiny:p-2 ${pairs ? 'landscape-short:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] landscape-short:gap-x-2' : 'landscape-short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] landscape-short:gap-x-4'} landscape-short:p-3`}>
            {pairs ? <div className="landscape-short:col-start-1 landscape-short:row-span-3 landscape-short:row-start-1 landscape-short:self-center">
                <PairsTable view={view} rival={rival} turns={locked ? [] : turns ?? seatsToAct(view)} seats={seats}>
                    {view.pending && <CallBanner pending={view.pending} score={view.score} target={view.config.target} me={me} rival={rival} answering={isMyTurn(view)} />}
                    {heard && <Bubble key={`${heard.seat}${heard.text}`} speech={heard} place={placeOf(heard.seat, me)} />}
                </PairsTable>
            </div> : <>
            <div className="landscape-short:col-start-2">
                <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[#d4dccf]">
                    <span className="flex min-w-0 items-center gap-2"><span className="truncate">{rival.label}</span>{rivalTurn && <span className="hidden shrink-0 rounded-full bg-[#f0b49a] px-2 py-0.5 text-xs text-[#3a2216] sm:inline">pensando…</span>}</span>
                    {/* In the same line, so the whole table fits on phones and on short notebooks. */}
                    {!view.opponentReveal && <span {...rivalCards} key={view.handNumber} className="flex min-h-[2.625rem] shrink-0 sm:min-h-[3.375rem] tiny:min-h-9 landscape-short:min-h-[2.625rem]">{Array.from({ length: view.opponentCardCount }, (_, index) => <span key={index} {...dealt(index)} className="card-deal -ml-2 first:ml-0"><CardBack size="mini" /></span>)}</span>}
                    <Stakes view={view} />
                </div>
                {view.opponentReveal && <div {...rivalCards} className="mt-2 flex justify-center gap-2 tiny:mt-0.5">
                    {view.opponentReveal.map(card => <CardFace key={card} id={card} size="sm" />)}
                    {view.opponentReveal.length === 0 && <CardSlot size="sm" />}
                </div>}
            </div>

            <div className="relative landscape-short:col-start-1 landscape-short:row-span-3 landscape-short:row-start-1 landscape-short:self-center">
                <ol className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Vazas">
                    {[0, 1, 2].map(index => {
                        const trick = view.tricks[index];
                        const result = view.results[index];
                        const active = index === current && view.phase !== 'handOver' && view.phase !== 'matchOver';
                        const label = trick ? `${index + 1}ª vaza: ${rival.label} ${trick[opponent] ? cardName(trick[opponent]) : 'ainda não jogou'}; você ${trick[me] ? cardName(trick[me]) : 'ainda não jogou'}${result !== undefined ? `; resultado: ${resultLabel(result, me, rival).toLowerCase()}` : ''}.` : `${index + 1}ª vaza: não disputada.`;
                        /* The card that took the trick stays on top and bright. */
                        const place = (seat: Seat) => (result === undefined || result === 'parda' ? '' : result === seat ? 'relative z-[1]' : 'brightness-[.72]');
                        return <li key={index} aria-label={label} className={`flex flex-col items-center gap-1 rounded-xl py-2 short:py-1 tiny:py-0.5 ${active ? 'bg-white/10 ring-1 ring-[#d4a476]/60' : ''}`}>
                            <span aria-hidden="true" className="text-xs font-semibold text-[#d4dccf] short:hidden">{index + 1}ª vaza</span>
                            <div className={place(opponent)}>{trick?.[opponent] ? <div key={`${view.handNumber}-${trick[opponent]}`} className="card-land-rival"><CardFace id={trick[opponent]!} size="table" /></div> : <CardSlot size="table" />}</div>
                            <div className={`-mt-3 sm:-mt-4 tiny:-mt-5 ${place(me)}`}>{trick?.[me] ? <div key={`${view.handNumber}-${trick[me]}`} className="card-land-mine"><CardFace id={trick[me]!} size="table" /></div> : <CardSlot size="table" />}</div>
                            <span className={`relative z-[2] min-h-5 rounded-full px-2 text-xs font-bold leading-5 short:-mt-3 ${result === me ? 'bg-[#b9e0a5] text-[#1f2f27]' : result === opponent ? 'bg-[#f0b49a] text-[#3a2216]' : result === 'parda' ? 'bg-[#f5f0e6] text-[#1f2f27]' : ''}`}>{resultLabel(result, me, rival)}</span>
                        </li>;
                    })}
                </ol>
                {view.pending && <CallBanner pending={view.pending} score={view.score} target={view.config.target} me={me} rival={rival} answering={isMyTurn(view)} />}
                {heard && <Bubble key={heard.text} speech={heard} place={heard.seat === me ? 'mine' : 'front'} />}
            </div>
            </>}

            <div className={`rounded-xl p-2 short:p-1 landscape-short:col-start-2 ${mine ? 'bg-white/10 ring-2 ring-[#d4a476]' : ''}`}>
                <div className={`flex min-h-5 items-center justify-between gap-2 text-sm font-semibold text-[#d4dccf] ${pairs ? 'short:min-h-0 short:pb-1' : 'short:sr-only'}`}>
                    <span className="whitespace-nowrap">Suas cartas{pairs && view.folded[me] && ': você foi ao baralho'}</span>
                    {pairs && <Stakes view={view} />}
                    {mine && <span className="whitespace-nowrap rounded-full bg-[#d4a476] px-2.5 max-[359px]:hidden py-0.5 text-xs text-[#1f2f27]">Sua vez</span>}
                </div>
                <div className="mt-2 flex justify-center gap-2 sm:gap-3 short:mt-0">
                    {view.myCards.map((card, index) => {
                        const playable = canPlay(card);
                        return <span key={`${view.handNumber}-${card}`} {...dealt(index)}><button type="button" disabled={!playable || busy} aria-busy={sending === card || undefined} onClick={() => send({ type: 'play', card })} aria-label={`Jogar ${cardLabel(card)}`}
                            className={`block touch-manipulation rounded-lg focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4] ${sending === card ? '-translate-y-2 opacity-70' : playable ? 'cursor-pointer motion-safe:transition-transform motion-safe:hover:-translate-y-1 motion-safe:active:-translate-y-2' : 'cursor-default'}`}>
                            <CardFace id={card} size="lg" />
                        </button></span>;
                    })}
                    {view.myCards.length === 0 && <CardSlot size="lg" />}
                </div>
            </div>

            {/* Contextual actions, next to the thumb on phones. The row keeps its height to avoid jumps. */}
            <div role="group" aria-label="Pedidos e respostas" className="flex min-h-11 flex-wrap justify-center gap-1.5 sm:gap-2 landscape-short:col-start-2">
                {view.phase === 'handOver' && !locked && <button type="button" disabled={busy} onClick={() => send({ type: 'nextHand' })} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[#f5f0e6] bg-[#f5f0e6] px-5 text-sm font-bold text-[#1f2f27] hover:bg-white disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd2b4]">Próxima mão{nextHandNote}</button>}
                {ordered.map(action => <ActionButton key={action.type} action={action} pending={view.pending} disabled={busy} confirming={action.type === 'irAoBaralho' && folding} onSend={send} />)}
            </div>
            {prefs.tips && <p className="flex min-h-10 items-start gap-2 text-sm leading-5 text-[#e6ebe2] landscape-short:col-span-2 landscape-short:min-h-5">{tip && <><Lightbulb aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#ecd2b4]" /><span><span className="sr-only">Dica: </span>{tip}</span></>}</p>}
        </div>
    </div>;
}

export function TrucoHistory({ view, rival }: { view: PlayerView; rival: Rival }) {
    return <details open className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><History aria-hidden="true" className="h-4 w-4" />Histórico da mão</summary>
    <ol tabIndex={0} aria-label="Lances da mão" className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm leading-6 text-[#3c3a31]">
        {view.log.map((event, index) => <li key={index}>{describeEvent(event, view.seat, rival)}</li>)}
    </ol>
</details>;
}

export function TrucoHowTo({ pairs = false }: { pairs?: boolean }) {
    return <details className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><BookOpen aria-hidden="true" className="h-4 w-4" />Como jogar (resumo)</summary>
    <div className="mt-3 space-y-3 text-sm leading-6 text-[#3c3a31]">
        <p>Cada mão tem até três vazas: ganha a mão quem fizer duas. Jogue tocando numa carta. O mão abre a primeira vaza e leva os empates.</p>
        <p className="font-semibold">As quatro manilhas, da mais forte para a mais fraca:</p>
        <div className="flex flex-wrap gap-3">
            {(['1-espadas', '1-paus', '7-espadas', '7-ouros'] as CardId[]).map(card => <figure key={card} className="flex w-16 flex-col items-center gap-1 text-center"><CardFace id={card} size="sm" /><figcaption className="text-xs leading-4">{card === '1-espadas' ? 'Espadão' : card === '1-paus' ? 'Bastião' : cardName(card)}</figcaption></figure>)}
        </div>
        <p>Depois vêm os 3, os 2, os ases falsos (copas e ouros), os reis (12), os cavalos (11), as sotas (10), os setes falsos (copas e paus), os 6, os 5 e os 4.</p>
        {pairs && <>
            <p className="font-semibold">O que muda em duplas:</p>
            <ul className="list-disc space-y-1 pl-5">
                <li>Os parceiros ficam frente a frente e somam no mesmo placar. O jogo corre para a direita, e o mão troca a cada mão.</li>
                <li>A maior carta da vaza vale para a dupla. Empate entre parceiros continua sendo da dupla; empate entre as duplas é parda.</li>
                <li>Qualquer um dos dois responde a um pedido, e a primeira resposta vale pela dupla. Quem aceitou o truco, um ou outro, pode aumentar.</li>
                <li>No envido vale o maior ponto de cada dupla. No empate, ganha quem está mais perto do mão na ordem de jogo.</li>
                <li>A flor vem antes do envido e é cantada sozinha pela mesa quando alguém pede envido. Cada flor da dupla vale 3.</li>
                <li>Quem vai ao baralho sai da mão, e o parceiro continua sozinho.</li>
                <li>As frases prontas aparecem para os quatro. Não há sinais nem conversa só entre parceiros.</li>
            </ul>
        </>}
        <ul className="list-disc space-y-1 pl-5">
            <li><strong>Truco</strong> faz a mão valer 2; quem aceitou pode pedir <strong>retruco</strong> (3) e depois <strong>vale-quatro</strong> (4). Recusar dá ao outro o valor anterior.</li>
            <li><strong>Envido</strong> só antes da primeira carta da mão, na rodada de cantos (o mão canta ou passa, depois o pé) ou respondendo a um truco: duas cartas do mesmo naipe somam 20 mais os valores (figuras valem 0). Envido vale 2, real envido 3 e falta envido o que falta para o líder fechar a partida.</li>
            <li><strong>Flor</strong> (opcional): três cartas do mesmo naipe valem 3 pontos e anulam o envido. Cante antes de jogar sua primeira carta.</li>
            <li><strong>Ir ao baralho</strong> entrega a mão pelo valor atual; sem ter jogado nem falado nada, entrega 2 (ou 4 se o adversário tiver flor).</li>
        </ul>
    </div>
</details>;
}
