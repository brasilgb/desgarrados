import { BarChart3, BookOpen, History, RotateCcw, Settings2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cardName } from '@/lib/truco/cards';
import { widgetMinHeights } from '@/lib/features/widgets';
import { HAND_VALUES, newMatch, TrucoError } from '@/lib/truco/engine';
import { defaultSave, loadTruco, saveTruco, type TrucoPrefs, type TrucoSave } from '@/lib/truco/storage';
import { actionLabel, describeEvent, pendingQuestion } from '@/lib/truco/text';
import { LocalTrucoTable } from '@/lib/truco/transport';
import type { CardId, Difficulty, PlayerView, TrickResult, TrucoAction, TrucoEvent, TrucoState } from '@/lib/truco/types';
import { ChoiceGroup, GameStatus } from '../game-ui';
import { CardBack, CardFace, CardSlot } from './truco-card';

const ME = 0;
const LEVELS: { value: Difficulty; label: string }[] = [{ value: 'easy', label: 'Fácil' }, { value: 'medium', label: 'Médio' }, { value: 'hard', label: 'Difícil' }];
const levelLabel = (level: Difficulty) => LEVELS.find(item => item.value === level)!.label;

const freshMatch = (prefs: TrucoPrefs): TrucoState => newMatch({ target: prefs.target, flor: prefs.flor }, Math.random, Math.random() < 0.5 ? 0 : 1);

/** Counts won and lost hands and matches for the level being played. */
function withStats(save: TrucoSave, events: TrucoEvent[], level: Difficulty): TrucoSave {
    const relevant = events.filter(event => event.type === 'hand' || event.type === 'match');
    if (relevant.length === 0) return save;
    const stats = structuredClone(save.stats);
    for (const event of relevant) {
        const won = 'winner' in event && event.winner === ME;
        if (event.type === 'hand') stats[level][won ? 'handsWon' : 'handsLost'] += 1;
        else stats[level][won ? 'wins' : 'losses'] += 1;
    }
    return { ...save, stats };
}

/** The computer is the one expected to act. */
const computerActing = (view: PlayerView) => (view.phase === 'playing' && view.turn !== ME) || (view.phase === 'responding' && view.pending?.caller === ME);

function statusOf(view: PlayerView): { tone: 'info' | 'win' | 'lose'; text: string } {
    const last = [...view.log].reverse();
    if (view.phase === 'matchOver') {
        const won = view.matchWinner === ME;
        return { tone: won ? 'win' : 'lose', text: `${won ? 'Você venceu a partida' : 'O computador venceu a partida'}: ${view.score[ME]} a ${view.score[1]}.` };
    }
    if (view.phase === 'handOver') {
        const hand = last.find(event => event.type === 'hand');
        return { tone: view.handWinner === ME ? 'win' : 'lose', text: hand ? describeEvent(hand, ME) : 'Mão encerrada.' };
    }
    if (view.phase === 'responding' && view.pending && view.pending.caller !== ME) return { tone: 'info', text: pendingQuestion(view.pending) };
    if (view.phase === 'responding') return { tone: 'info', text: 'Aguardando a resposta do computador…' };
    if (computerActing(view)) return { tone: 'info', text: 'Vez do computador…' };
    // Repeat the outcome of the last bet (envido, flor, an answer) until a card is played.
    const latest = last[0];
    const prefix = latest && (latest.type === 'envido' || latest.type === 'flor' || latest.type === 'answered') ? `${describeEvent(latest, ME)} ` : '';
    return { tone: 'info', text: `${prefix}Sua vez: escolha uma carta ou faça um pedido.` };
}

const resultLabel = (result: TrickResult | undefined) => (result === undefined ? '' : result === 'parda' ? 'Parda' : result === ME ? 'Sua' : 'Do PC');

/** Envido and flor (side bets) look different from the truco raises. */
const ENVIDO_STYLE = 'border-[#d4a476] bg-[#f6e6d3] text-[#5e3420] hover:bg-[#efd5b8]';

function ActionButton({ action, pending, onSend }: { action: TrucoAction; pending: PlayerView['pending']; onSend: (action: TrucoAction) => void }) {
    const styles: Partial<Record<TrucoAction['type'], string>> = {
        quero: 'border-[#31453b] bg-[#31453b] text-white hover:bg-[#24352d]',
        naoQuero: 'border-[#a4532f] bg-white text-[#7e402b] hover:bg-[#f7ebe2]',
        irAoBaralho: 'border-[#cfc4b2] bg-transparent text-[#625f55] hover:border-[#31453b]',
        envido: ENVIDO_STYLE, realEnvido: ENVIDO_STYLE, faltaEnvido: ENVIDO_STYLE, flor: ENVIDO_STYLE,
    };
    const style = styles[action.type] ?? 'border-[#a4532f] bg-[#a4532f] text-white hover:bg-[#8a4426]';
    return <button type="button" onClick={() => onSend(action)} className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold ${style}`}>{actionLabel(action, pending)}</button>;
}

export default function TrucoGame() {
    const tableRef = useRef<LocalTrucoTable | null>(null);
    const [save, setSave] = useState<TrucoSave>(defaultSave);
    const [view, setView] = useState<PlayerView | null>(null);
    const [level, setLevel] = useState<Difficulty>('medium');
    const [draft, setDraft] = useState<TrucoPrefs>(() => defaultSave().prefs);
    const [confirming, setConfirming] = useState<null | 'restart' | 'rules'>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const open = useCallback((state: TrucoState, difficulty: Difficulty) => {
        tableRef.current?.dispose();
        const table = new LocalTrucoTable(state, { difficulty });
        table.subscribe((next, events) => {
            setView(next);
            setSave(current => withStats(current, events, difficulty));
        });
        tableRef.current = table;
        setLevel(difficulty);
        setView(table.view());
    }, []);

    // Restores the saved match (or starts one) only in the browser.
    useEffect(() => {
        const loaded = loadTruco();
        setSave(loaded);
        setDraft(loaded.prefs);
        if (loaded.match) open(loaded.match.state, loaded.match.difficulty);
        else open(freshMatch(loaded.prefs), loaded.prefs.difficulty);
        return () => tableRef.current?.dispose();
    }, [open]);

    useEffect(() => {
        if (view && tableRef.current) saveTruco({ ...save, match: { state: tableRef.current.snapshot(), difficulty: level } });
    }, [view, save, level]);

    function send(action: TrucoAction) {
        try {
            tableRef.current?.send(action);
            setNotice(null);
        } catch (error) {
            if (!(error instanceof TrucoError)) throw error;
            setNotice('Essa jogada não é permitida agora.');
        }
    }

    function start(prefs: TrucoPrefs) {
        setSave(current => ({ ...current, prefs }));
        setConfirming(null);
        setNotice(null);
        open(freshMatch(prefs), prefs.difficulty);
    }

    const inProgress = Boolean(view && view.phase !== 'matchOver' && (view.score[0] + view.score[1] > 0 || view.log.length > 1 || view.handNumber > 1));
    const ask = (reason: 'restart' | 'rules') => (inProgress ? setConfirming(reason) : start(reason === 'rules' ? draft : save.prefs));

    if (!view) return <div aria-busy="true" className={`rounded-2xl bg-[#e8dfcf] motion-safe:animate-pulse ${widgetMinHeights['truco-gaucho']}`} />;

    const status = statusOf(view);
    const opponent = 1;
    const current = view.tricks.length - 1;
    const canPlay = (card: CardId) => view.legal.some(action => action.type === 'play' && action.card === card);
    const actions = view.legal.filter(action => action.type !== 'play' && action.type !== 'nextHand');
    const ordered = [...actions.filter(action => action.type !== 'irAoBaralho'), ...actions.filter(action => action.type === 'irAoBaralho')];
    const pendingValue = view.pending?.kind === 'truco' ? HAND_VALUES[(['truco', 'retruco', 'valeQuatro'].indexOf(view.pending.call) + 1) as 1 | 2 | 3] : null;
    const stats = save.stats[level];

    return <div className="space-y-4">
        {/* Score: always on top of the table. */}
        <div className="flex flex-wrap items-center justify-between gap-2">
            <dl className="flex flex-wrap items-center gap-2 text-sm text-[#31453b]" aria-label="Placar">
                <div className="rounded-full bg-[#31453b] px-3 py-1.5 font-bold text-white"><dt className="inline">Você </dt><dd className="inline tabular-nums">{view.score[ME]}</dd></div>
                <div className="rounded-full bg-[#7e402b] px-3 py-1.5 font-bold text-white"><dt className="inline">Computador </dt><dd className="inline tabular-nums">{view.score[opponent]}</dd></div>
                <div className="rounded-full bg-[#e8dfcf] px-3 py-1.5"><dt className="inline">Partida: </dt><dd className="inline">até {view.config.target} · {levelLabel(level)}{view.config.flor ? ' · com flor' : ''}</dd></div>
            </dl>
            <button type="button" onClick={() => ask('restart')} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#cfc4b2] bg-white px-4 text-sm font-semibold text-[#31453b] hover:border-[#31453b]"><RotateCcw aria-hidden="true" className="h-4 w-4" />Reiniciar</button>
        </div>

        {confirming && <div role="alertdialog" aria-labelledby="truco-confirm" className="rounded-xl border-2 border-[#bb623e] bg-[#fbf3ec] p-4">
            <p id="truco-confirm" className="text-sm font-semibold text-[#3c3a31]">{confirming === 'rules' ? 'Começar uma nova partida com as novas regras? A partida atual será abandonada.' : 'Abandonar a partida atual e começar outra?'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" autoFocus onClick={() => start(confirming === 'rules' ? draft : save.prefs)} className="min-h-11 rounded-full bg-[#a4532f] px-4 text-sm font-bold text-white">Sim, nova partida</button>
                <button type="button" onClick={() => setConfirming(null)} className="min-h-11 rounded-full border border-[#cfc4b2] bg-white px-4 text-sm font-bold text-[#31453b]">Continuar jogando</button>
            </div>
        </div>}

        <GameStatus tone={status.tone}>{status.text}</GameStatus>

        {/* Table */}
        <div className="rounded-2xl bg-[#2f4a3c] p-3 text-[#f5f0e6] shadow-inner sm:p-5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#d4dccf]">
                <span>Computador{view.mao === opponent && <span className="ml-2 rounded-full bg-[#ecd2b4] px-2 py-0.5 text-[#1f2f27]">mão</span>}</span>
                <span>Mão {view.handNumber} · vale {HAND_VALUES[view.trucoLevel]}{pendingValue ? ` (pedido: ${pendingValue})` : ''}</span>
            </div>
            <div className="mt-2 flex justify-center gap-2" aria-label={view.opponentReveal ? `Cartas que sobraram ao computador: ${view.opponentReveal.map(cardName).join(', ') || 'nenhuma'}` : `O computador tem ${view.opponentCardCount} cartas`} role="img">
                {view.opponentReveal
                    ? view.opponentReveal.map(card => <CardFace key={card} id={card} size="sm" />)
                    : Array.from({ length: view.opponentCardCount }, (_, index) => <CardBack key={index} size="sm" />)}
                {(view.opponentReveal?.length ?? view.opponentCardCount) === 0 && <CardSlot size="sm" />}
            </div>

            <ol className="my-4 grid grid-cols-3 gap-2 sm:gap-4" aria-label="Vazas">
                {[0, 1, 2].map(index => {
                    const trick = view.tricks[index];
                    const result = view.results[index];
                    const active = index === current && view.phase !== 'handOver' && view.phase !== 'matchOver';
                    const label = trick ? `${index + 1}ª vaza: computador ${trick[opponent] ? cardName(trick[opponent]) : 'ainda não jogou'}; você ${trick[ME] ? cardName(trick[ME]) : 'ainda não jogou'}${result !== undefined ? `; resultado: ${resultLabel(result).toLowerCase()}` : ''}.` : `${index + 1}ª vaza: não disputada.`;
                    return <li key={index} aria-label={label} className={`flex flex-col items-center gap-1 rounded-xl py-2 ${active ? 'bg-white/10 ring-1 ring-[#d4a476]/60' : ''}`}>
                        <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-[#d4dccf]">{index + 1}ª</span>
                        {trick?.[opponent] ? <CardFace id={trick[opponent]!} size="table" /> : <CardSlot size="table" />}
                        {trick?.[ME] ? <CardFace id={trick[ME]!} size="table" /> : <CardSlot size="table" />}
                        <span className={`min-h-5 text-xs font-bold ${result === ME ? 'text-[#b9e0a5]' : result === opponent ? 'text-[#f0b49a]' : 'text-[#f5f0e6]'}`}>{resultLabel(result)}</span>
                    </li>;
                })}
            </ol>

            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#d4dccf]">
                <span>Suas cartas{view.mao === ME && <span className="ml-2 rounded-full bg-[#ecd2b4] px-2 py-0.5 text-[#1f2f27]">mão</span>}</span>
                {view.phase === 'playing' && view.turn === ME && <span className="text-[#f5f0e6]">Sua vez</span>}
            </div>
            <div className="mt-2 flex min-h-24 justify-center gap-2 sm:gap-3">
                {view.myCards.map(card => {
                    const playable = canPlay(card);
                    return <button key={card} type="button" disabled={!playable} onClick={() => send({ type: 'play', card })} aria-label={`Jogar ${cardName(card)}`}
                        className={`rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a476] ${playable ? 'cursor-pointer motion-safe:transition-transform motion-safe:hover:-translate-y-1' : 'cursor-default opacity-80'}`}>
                        <CardFace id={card} size="lg" />
                    </button>;
                })}
            </div>
        </div>

        {/* Contextual actions */}
        {view.phase === 'handOver' && <div className="flex flex-wrap items-center gap-3">
            <button type="button" autoFocus onClick={() => send({ type: 'nextHand' })} className="min-h-11 rounded-full bg-[#31453b] px-5 text-sm font-bold text-white hover:bg-[#24352d]">Próxima mão</button>
        </div>}
        {view.phase === 'matchOver' && <div className="rounded-2xl border-2 border-[#31453b] bg-white p-5 text-center">
            <p className="font-serif text-2xl font-bold text-[#31453b]">{view.matchWinner === ME ? 'Vitória!' : 'Não foi dessa vez.'}</p>
            <p className="mt-1 text-sm text-[#625f55]">Placar final: você {view.score[ME]} × {view.score[opponent]} computador · nível {levelLabel(level).toLowerCase()}. No nível: {stats.wins} vitória(s) e {stats.losses} derrota(s).</p>
            <button type="button" autoFocus onClick={() => start(save.prefs)} className="mt-4 min-h-11 rounded-full bg-[#31453b] px-5 text-sm font-bold text-white hover:bg-[#24352d]">Jogar novamente</button>
        </div>}
        {ordered.length > 0 && <div role="group" aria-label="Pedidos e respostas" className="flex flex-wrap gap-2">
            {ordered.map(action => <ActionButton key={action.type} action={action} pending={view.pending} onSend={send} />)}
        </div>}
        {notice && <p role="alert" className="text-sm font-semibold text-[#7e402b]">{notice}</p>}

        <div className="grid gap-3 md:grid-cols-2">
            <details open className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><History aria-hidden="true" className="h-4 w-4" />Histórico da mão</summary>
                <ol className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm leading-6 text-[#3c3a31]">
                    {view.log.map((event, index) => <li key={index}>{describeEvent(event, ME)}</li>)}
                </ol>
            </details>

            <details className="rounded-xl bg-[#f3ede1] p-4">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><Settings2 aria-hidden="true" className="h-4 w-4" />Dificuldade e regras</summary>
                <div className="mt-3 space-y-3 text-sm text-[#3c3a31]">
                    <p className="font-semibold">Nível do computador</p>
                    <ChoiceGroup label="Nível do computador" value={draft.difficulty} options={LEVELS} onChange={difficulty => setDraft({ ...draft, difficulty })} />
                    <p className="font-semibold">Pontos da partida</p>
                    <ChoiceGroup label="Pontos da partida" value={String(draft.target) as '12' | '24'} options={[{ value: '12', label: '12 pontos' }, { value: '24', label: '24 pontos' }]} onChange={value => setDraft({ ...draft, target: value === '24' ? 24 : 12 })} />
                    <p className="font-semibold">Flor</p>
                    <ChoiceGroup label="Flor" value={draft.flor ? 'on' : 'off'} options={[{ value: 'on', label: 'Com flor' }, { value: 'off', label: 'Sem flor' }]} onChange={value => setDraft({ ...draft, flor: value === 'on' })} />
                    <button type="button" onClick={() => ask('rules')} className="min-h-11 rounded-full bg-[#31453b] px-4 font-bold text-white">Nova partida com estas regras</button>
                </div>
            </details>

            <details className="rounded-xl bg-[#f3ede1] p-4">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#31453b]"><BarChart3 aria-hidden="true" className="h-4 w-4" />Suas estatísticas</summary>
                <table className="mt-3 w-full text-left text-sm text-[#3c3a31]">
                    <thead><tr className="text-xs uppercase tracking-wider text-[#625f55]"><th className="py-1 font-semibold">Nível</th><th className="py-1 font-semibold">Vitórias</th><th className="py-1 font-semibold">Derrotas</th><th className="py-1 font-semibold">Mãos ganhas</th></tr></thead>
                    <tbody>{LEVELS.map(item => {
                        const row = save.stats[item.value];
                        const hands = row.handsWon + row.handsLost;
                        return <tr key={item.value} className="border-t border-[#ded5c5]"><td className="py-1.5">{item.label}</td><td className="tabular-nums">{row.wins}</td><td className="tabular-nums">{row.losses}</td><td className="tabular-nums">{hands ? `${Math.round((row.handsWon / hands) * 100)}%` : '—'}</td></tr>;
                    })}</tbody>
                </table>
                <p className="mt-2 text-xs text-[#625f55]">Guardadas só neste navegador.</p>
            </details>

            <details className="rounded-xl bg-[#f3ede1] p-4 md:col-span-2">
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
                        <li><strong>Envido</strong> só na primeira vaza, antes de jogar sua carta: duas cartas do mesmo naipe somam 20 mais os valores (figuras valem 0). Envido vale 2, real envido 3 e falta envido o que falta para o líder fechar a partida.</li>
                        <li><strong>Flor</strong> (opcional): três cartas do mesmo naipe valem 3 pontos e anulam o envido. Cante antes de jogar sua primeira carta.</li>
                        <li><strong>Ir ao baralho</strong> entrega a mão pelo valor atual.</li>
                    </ul>
                </div>
            </details>
        </div>
    </div>;
}
