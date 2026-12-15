import { useEffect, useRef, useState } from 'react';
import { mathFinished, newMathRound, parseAnswer, ROUND_SIZE, submit, type MathLevel, type MathState } from '@/lib/games/math-challenge';
import { readRecord, saveRecord } from '@/lib/games/records';
import SupportNudge from '@/components/support-nudge';
import { ChoiceGroup, GameBar, GameStatus } from './game-ui';

const LEVELS: { value: MathLevel; label: string }[] = [{ value: 'easy', label: 'Fácil' }, { value: 'medium', label: 'Médio' }, { value: 'hard', label: 'Difícil' }];

export default function MathGame() {
    const [state, setState] = useState<MathState>(() => newMathRound('easy'));
    const [answer, setAnswer] = useState('');
    const [invalid, setInvalid] = useState(false);
    const [record, setRecord] = useState<number | null>(() => readRecord('matematica:easy'));
    const [newRecord, setNewRecord] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const finished = mathFinished(state);

    useEffect(() => {
        if (finished && saveRecord(`matematica:${state.level}`, state.score)) { setRecord(state.score); setNewRecord(true); }
    }, [finished, state.level, state.score]);

    function start(level: MathLevel) {
        setState(newMathRound(level)); setAnswer(''); setInvalid(false); setNewRecord(false);
        setRecord(readRecord(`matematica:${level}`));
        input.current?.focus();
    }

    function send(event: React.FormEvent) {
        event.preventDefault();
        if (parseAnswer(answer) === null) { setInvalid(true); return; }
        setState(current => submit(current, answer)); setAnswer(''); setInvalid(false);
        input.current?.focus();
    }

    return <div className="space-y-4">
        <ChoiceGroup label="Nível" value={state.level} onChange={start} options={LEVELS} />
        <GameBar stats={[{ label: 'Conta', value: `${Math.min(state.index + 1, ROUND_SIZE)}/${ROUND_SIZE}` }, { label: 'Pontos', value: state.score }, { label: 'Acertos seguidos', value: state.streak }, { label: 'Recorde', value: record ?? '—' }]} onRestart={() => start(state.level)} restartLabel="Recomeçar" />
        {state.last && !finished && <GameStatus tone={state.last.ok ? 'win' : 'lose'}>{state.last.ok ? 'Certo!' : `Não foi: ${state.last.text} = ${state.last.expected}.`}</GameStatus>}
        {finished ? <div className="space-y-3 rounded-2xl bg-[#31453b] p-6 text-center text-white">
            <p className="font-serif text-2xl font-bold">{state.correct} de {ROUND_SIZE} acertos</p>
            <p>{state.score} pontos{newRecord ? ' · novo recorde!' : ''}</p>
            <GameStatus tone="win">Rodada encerrada com {state.score} pontos.</GameStatus>
            <button type="button" onClick={() => start(state.level)} className="min-h-11 rounded-lg bg-[#f5f0e6] px-5 font-semibold text-[#31453b]">Jogar de novo</button>
        </div> : null}
        {finished ? <SupportNudge show /> : <form onSubmit={send} className="rounded-2xl bg-[#31453b] p-6 text-center text-white">
            <label htmlFor="math-answer" className="block font-serif text-4xl font-bold tracking-wide sm:text-5xl">{state.problem.text} = ?</label>
            <div className="mx-auto mt-5 flex max-w-xs gap-2">
                <input ref={input} id="math-answer" value={answer} onChange={event => { setAnswer(event.target.value); setInvalid(false); }} inputMode="numeric" autoComplete="off" enterKeyHint="send" aria-invalid={invalid} aria-describedby={invalid ? 'math-error' : undefined} className="h-12 min-w-0 flex-1 rounded-lg px-3 text-center text-2xl text-[#28271f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a476]" />
                <button type="submit" className="min-h-12 rounded-lg bg-[#a4532f] px-5 font-semibold">Responder</button>
            </div>
            {invalid && <p id="math-error" role="alert" className="mt-2 text-sm text-[#f1d6c1]">Digite um número inteiro.</p>}
        </form>}
    </div>;
}
