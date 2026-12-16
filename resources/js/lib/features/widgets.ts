import type { ComponentType } from 'react';

/** Interactive part of each feature page, split into its own chunk and loaded after hydration. */
export type WidgetProps = { slug: string };
type Loader = () => Promise<{ default: ComponentType<WidgetProps> }>;

const formTool: Loader = () => import('@/components/features/tools/form-tool');
const quiz: Loader = () => import('@/components/features/games/quiz-game');

/** Height reserved while a tall widget loads, so the text below does not jump (layout shift). */
export const widgetMinHeights: Record<string, string> = {
    'truco-gaucho': 'min-h-[77rem] min-[360px]:min-h-[73rem] sm:min-h-[69rem]',
    'jogo-da-memoria': 'min-h-[39rem] sm:min-h-[84rem]',
    'jogo-da-velha': 'min-h-[37.5rem] sm:min-h-[31rem]',
    'desafios-matematicos': 'min-h-[22.5rem] sm:min-h-[17rem]',
    'jogo-da-forca': 'min-h-[41.5rem] sm:min-h-[31.5rem]',
    'caca-palavras': 'min-h-[54rem] sm:min-h-[30rem]',
    'quiz-cultura-gaucha': 'min-h-[25rem] sm:min-h-[17rem]',
    'quiz-conhecimentos-gerais': 'min-h-[25rem] sm:min-h-[17rem]',
    'calculadora-de-porcentagem': 'min-h-[35.5rem] sm:min-h-[17rem]',
    'calculadora-de-desconto': 'min-h-[39.5rem] sm:min-h-[19.5rem]',
    'calculadora-de-juros': 'min-h-[58.5rem] sm:min-h-[29rem]',
    'calculadora-de-idade': 'min-h-[21.5rem] sm:min-h-[17rem]',
    'diferenca-entre-datas': 'min-h-[25.5rem] sm:min-h-[17rem]',
    'calculadora-de-horas-trabalhadas': 'min-h-[44.5rem] sm:min-h-[23.5rem]',
    'calculadora-de-imc': 'min-h-[20.5rem] sm:min-h-[17rem]',
    'conversor-de-temperatura': 'min-h-[35.5rem] sm:min-h-[21rem]',
    'conversor-de-comprimento': 'min-h-[50.5rem] sm:min-h-[36rem]',
    'gerador-de-senhas': 'min-h-[37rem] sm:min-h-[22.5rem]',
    'contador-de-palavras': 'min-h-[34.5rem] sm:min-h-[24.5rem]',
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
