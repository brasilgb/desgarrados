import { useEffect, useRef, useState } from 'react';
import { answer, newQuiz, nextQuestion, quizFinished, quizScore, type QuizState } from '@/lib/games/quiz';
import { GAUCHO_QUIZ } from '@/lib/games/quiz-gaucho';
import { GENERAL_QUIZ } from '@/lib/games/quiz-general';
import { readRecord, saveRecord } from '@/lib/games/records';
import type { WidgetProps } from '@/lib/features/widgets';
import SupportNudge from '@/components/support-nudge';
import { GameBar, GameStatus } from './game-ui';

const COUNT = 10;

export default function QuizGame({ slug }: WidgetProps) {
    const bank = slug === 'quiz-cultura-gaucha' ? GAUCHO_QUIZ : GENERAL_QUIZ;
    const key = `quiz:${slug}`;
    const [state, setState] = useState<QuizState>(() => newQuiz(bank, COUNT));
    const [record, setRecord] = useState<number | null>(() => readRecord(key));
    const [newRecord, setNewRecord] = useState(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const finished = quizFinished(state);
    const score = quizScore(state);

    useEffect(() => { if (finished && saveRecord(key, score)) { setRecord(score); setNewRecord(true); } }, [finished, key, score]);
    // Moves focus to each new question for keyboard and screen reader users, but not on page load.
    const mounted = useRef(false);
    useEffect(() => {
        if (mounted.current) heading.current?.focus();
        mounted.current = true;
    }, [state.current]);

    function restart() { setState(newQuiz(bank, COUNT)); setNewRecord(false); heading.current?.focus(); }

    const bar = <GameBar stats={[{ label: 'Pergunta', value: `${Math.min(state.current + 1, state.rounds.length)}/${state.rounds.length}` }, { label: 'Acertos', value: score }, { label: 'Recorde', value: record === null ? '—' : `${record}/${COUNT}` }]} onRestart={restart} restartLabel="Recomeçar" />;

    if (finished) {
        return <div className="space-y-4">{bar}
            <div className="rounded-2xl bg-[#31453b] p-6 text-center text-white">
                <h3 ref={heading} tabIndex={-1} className="font-serif text-3xl font-bold focus:outline-none">{score} de {state.rounds.length}</h3>
                <p className="mt-2 text-[#dbe0d8]">{score === state.rounds.length ? 'Gabaritou! Tchê, que conhecimento.' : score >= 7 ? 'Muito bom!' : score >= 4 ? 'Nada mal. Que tal mais uma rodada?' : 'Vale tentar de novo: as perguntas mudam a cada rodada.'}{newRecord ? ' Novo recorde!' : ''}</p>
                <button type="button" onClick={restart} className="mt-5 min-h-11 rounded-lg bg-[#f5f0e6] px-5 font-semibold text-[#31453b]">Jogar de novo</button>
            </div>
            <SupportNudge show />
        </div>;
    }

    const round = state.rounds[state.current];
    const chosen = state.answers[state.current];
    const answered = chosen !== null;

    return <div className="space-y-4">{bar}
        <fieldset>
            <legend className="w-full"><h3 ref={heading} tabIndex={-1} className="font-serif text-xl font-bold leading-snug text-[#31453b] focus:outline-none sm:text-2xl">{round.question}</h3></legend>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {round.options.map((option, index) => {
                    const correct = index === round.correct;
                    const style = !answered ? 'border-[#cfc4b2] bg-white hover:border-[#31453b]' : correct ? 'border-[#31453b] bg-[#dbe5d6]' : index === chosen ? 'border-[#a4532f] bg-[#f1d6c1]' : 'border-[#e2d9c9] bg-[#fbf8f1] text-[#625f55]';
                    return <button key={option} type="button" disabled={answered} onClick={() => setState(current => answer(current, index))} className={`min-h-12 rounded-xl border-2 px-4 py-3 text-left font-semibold text-[#31453b] ${style}`}>
                        {option}{answered && correct && <span className="sr-only"> (resposta certa)</span>}{answered && index === chosen && !correct && <span className="sr-only"> (sua resposta)</span>}
                    </button>;
                })}
            </div>
        </fieldset>
        {answered && <>
            <GameStatus tone={chosen === round.correct ? 'win' : 'lose'}>{chosen === round.correct ? 'Certo! ' : `Errou. A resposta é ${round.options[round.correct]}. `}{round.explanation}</GameStatus>
            <button type="button" onClick={() => setState(nextQuestion)} className="min-h-11 w-full rounded-lg bg-[#a4532f] px-5 font-semibold text-white sm:w-auto">{state.current + 1 === state.rounds.length ? 'Ver resultado' : 'Próxima pergunta'}</button>
        </>}
    </div>;
}
