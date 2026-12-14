import type { ComponentType } from 'react';

/** Interactive part of each feature page, split into its own chunk and loaded after hydration. */
export type WidgetProps = { slug: string };
type Loader = () => Promise<{ default: ComponentType<WidgetProps> }>;

const formTool: Loader = () => import('@/components/features/tools/form-tool');
const quiz: Loader = () => import('@/components/features/games/quiz-game');

/** Height reserved while a tall widget loads, so the text below does not jump (layout shift). */
export const widgetMinHeights: Record<string, string> = {
    'truco-gaucho': 'min-h-[77rem] min-[360px]:min-h-[73rem] sm:min-h-[69rem]',
};

export const widgetLoaders: Record<string, Loader> = {
    'calculadora-de-porcentagem': formTool,
    'calculadora-de-desconto': formTool,
    'calculadora-de-juros': formTool,
    'calculadora-de-idade': formTool,
    'diferenca-entre-datas': formTool,
    'calculadora-de-horas-trabalhadas': formTool,
    'calculadora-de-imc': formTool,
    'conversor-de-temperatura': formTool,
    'conversor-de-comprimento': formTool,
    'gerador-de-senhas': () => import('@/components/features/tools/password-generator'),
    'contador-de-palavras': () => import('@/components/features/tools/word-counter'),
    'truco-gaucho': () => import('@/components/features/games/truco/truco-game'),
    'jogo-da-memoria': () => import('@/components/features/games/memory-game'),
    'jogo-da-velha': () => import('@/components/features/games/tic-tac-toe-game'),
    'desafios-matematicos': () => import('@/components/features/games/math-game'),
    'jogo-da-forca': () => import('@/components/features/games/hangman-game'),
    'caca-palavras': () => import('@/components/features/games/word-search-game'),
    'quiz-cultura-gaucha': quiz,
    'quiz-conhecimentos-gerais': quiz,
};
