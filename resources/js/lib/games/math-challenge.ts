import { defaultRng, pick, randomInt, type Rng } from '#games-core/core/random.ts';

export type MathLevel = 'easy' | 'medium' | 'hard';
export type MathProblem = { text: string; answer: number };

/** Every answer is a whole number; division is always exact so no rounding rules are needed. */
export function newProblem(level: MathLevel, rng: Rng = defaultRng): MathProblem {
    const op = pick(level === 'easy' ? ['+', '−'] : ['+', '−', '×', '÷'], rng);
    const max = level === 'easy' ? 20 : level === 'medium' ? 100 : 1000;
    if (op === '+') {
        const a = randomInt(1, max, rng);
        const b = randomInt(1, max, rng);
        return { text: `${a} + ${b}`, answer: a + b };
    }
    if (op === '−') {
        const a = randomInt(1, max, rng);
        const b = randomInt(1, a, rng);
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const a = randomInt(2, level === 'hard' ? 25 : 10, rng);
    const b = randomInt(2, level === 'hard' ? 20 : 10, rng);
    return op === '×' ? { text: `${a} × ${b}`, answer: a * b } : { text: `${a * b} ÷ ${a}`, answer: b };
}

export const ROUND_SIZE = 10;
export const POINTS = { easy: 10, medium: 20, hard: 30 } as const;
/** Consecutive hits add 10% of the base points each, up to +50%. */
export const pointsFor = (level: MathLevel, streak: number) => Math.round(POINTS[level] * (1 + Math.min(streak, 5) / 10));

/** Accepts "-12", " 12 " and "12,0"; anything else counts as not answered. */
export function parseAnswer(raw: string): number | null {
    const text = raw.trim().replace(',', '.');
    return /^-?\d+(?:\.0+)?$/.test(text) ? Number(text) : null;
}

export type MathState = { level: MathLevel; problem: MathProblem; index: number; score: number; streak: number; correct: number; last: { ok: boolean; expected: number; text: string } | null };

export const newMathRound = (level: MathLevel, rng: Rng = defaultRng): MathState => ({ level, problem: newProblem(level, rng), index: 0, score: 0, streak: 0, correct: 0, last: null });

export function submit(state: MathState, raw: string, rng: Rng = defaultRng): MathState {
    const value = parseAnswer(raw);
    if (mathFinished(state) || value === null) return state;
    const ok = value === state.problem.answer;
    return {
        ...state,
        index: state.index + 1,
        score: state.score + (ok ? pointsFor(state.level, state.streak) : 0),
        streak: ok ? state.streak + 1 : 0,
        correct: state.correct + (ok ? 1 : 0),
        last: { ok, expected: state.problem.answer, text: state.problem.text },
        problem: newProblem(state.level, rng),
    };
}

export const mathFinished = (state: MathState) => state.index >= ROUND_SIZE;
