import { defaultRng, shuffle, type Rng } from '#games-core/core/random.ts';

/** `answer` is always the first option in the bank; the game shuffles the options for display. */
export type QuizQuestion = { question: string; options: [string, string, string, string]; explanation: string };
export type QuizRound = { question: string; options: string[]; correct: number; explanation: string };
export type QuizState = { rounds: QuizRound[]; current: number; answers: (number | null)[] };

export function newQuiz(bank: QuizQuestion[], count: number, rng: Rng = defaultRng): QuizState {
    const rounds = shuffle(bank, rng).slice(0, Math.min(count, bank.length)).map(item => {
        const order = shuffle([0, 1, 2, 3], rng);
        return { question: item.question, options: order.map(index => item.options[index]), correct: order.indexOf(0), explanation: item.explanation };
    });
    return { rounds, current: 0, answers: rounds.map(() => null) };
}

export function answer(state: QuizState, option: number): QuizState {
    if (quizFinished(state) || state.answers[state.current] !== null || option < 0 || option > 3) return state;
    const answers = [...state.answers];
    answers[state.current] = option;
    return { ...state, answers };
}

export const nextQuestion = (state: QuizState): QuizState => (state.answers[state.current] === null ? state : { ...state, current: state.current + 1 });
export const quizFinished = (state: QuizState) => state.current >= state.rounds.length;
export const quizScore = (state: QuizState) => state.rounds.filter((round, index) => state.answers[index] === round.correct).length;
