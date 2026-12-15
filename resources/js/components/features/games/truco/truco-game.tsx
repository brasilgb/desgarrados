import { BarChart3, RotateCcw, Settings2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { widgetMinHeights } from '@/lib/features/widgets';
import { newMatch, TrucoError } from '#games-core/games/truco-gaucho/engine.ts';
import { defaultSave, loadTruco, saveTruco, type TrucoPrefs, type TrucoSave } from '@/lib/truco/storage';
import { COMPUTER } from '@/lib/truco/text';
import { LocalTrucoTable } from '#games-core/games/truco-gaucho/local-table.ts';
import type { Difficulty, PlayerView, TrucoAction, TrucoEvent, TrucoState } from '#games-core/games/truco-gaucho/types.ts';
import SupportNudge from '@/components/support-nudge';
import { ChoiceGroup } from '../game-ui';
import TrucoBoard, { TrucoHistory, TrucoHowTo } from './truco-board';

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

    const opponent = 1;
    const stats = save.stats[level];

    return <div className="space-y-3">
        <TrucoBoard view={view} rival={COMPUTER} onSend={send} tools={<button type="button" onClick={() => ask('restart')} aria-label="Reiniciar partida" title="Reiniciar partida" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-[#cfc4b2] bg-white px-3 text-sm font-semibold text-[#31453b] hover:border-[#31453b]"><RotateCcw aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">Reiniciar</span></button>}>
            {confirming && <div role="alertdialog" aria-labelledby="truco-confirm" className="rounded-xl border-2 border-[#bb623e] bg-[#fbf3ec] p-4">
                <p id="truco-confirm" className="text-sm font-semibold text-[#3c3a31]">{confirming === 'rules' ? 'Começar uma nova partida com as novas regras? A partida atual será abandonada.' : 'Abandonar a partida atual e começar outra?'}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" autoFocus onClick={() => start(confirming === 'rules' ? draft : save.prefs)} className="min-h-11 rounded-full bg-[#a4532f] px-4 text-sm font-bold text-white">Sim, nova partida</button>
                    <button type="button" onClick={() => setConfirming(null)} className="min-h-11 rounded-full border border-[#cfc4b2] bg-white px-4 text-sm font-bold text-[#31453b]">Continuar jogando</button>
                </div>
            </div>}
        </TrucoBoard>

        {view.phase === 'matchOver' && <div className="rounded-2xl border-2 border-[#31453b] bg-white p-5 text-center">
            <p className="font-serif text-2xl font-bold text-[#31453b]">{view.matchWinner === ME ? 'Vitória!' : 'Não foi dessa vez.'}</p>
            <p className="mt-1 text-sm text-[#625f55]">Placar final: você {view.score[ME]} × {view.score[opponent]} computador · nível {levelLabel(level).toLowerCase()}. No nível: {stats.wins} vitória(s) e {stats.losses} derrota(s).</p>
            <button type="button" autoFocus onClick={() => start(save.prefs)} className="mt-4 min-h-11 rounded-full bg-[#31453b] px-5 text-sm font-bold text-white hover:bg-[#24352d]">Jogar novamente</button>
            <SupportNudge show className="mt-4" />
        </div>}
        <p className="text-xs text-[#625f55]">Partida até {view.config.target} pontos · nível {levelLabel(level).toLowerCase()} · {view.config.flor ? 'com flor' : 'sem flor'}. Mude em “Dificuldade e regras”.</p>
        {notice && <p role="alert" className="text-sm font-semibold text-[#7e402b]">{notice}</p>}

        <div className="grid gap-3 md:grid-cols-2">
            <TrucoHistory view={view} rival={COMPUTER} />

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

            <TrucoHowTo />
        </div>
    </div>;
}
