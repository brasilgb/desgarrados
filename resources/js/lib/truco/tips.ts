/* One line of advice for who is learning, from what the seat itself can see. Pure. */
import { cardName, compareCards, envidoPoints, florPoints } from '#games-core/games/truco-gaucho/cards.ts';
import { acceptedEnvidoValue, HAND_VALUES, other, refusedEnvidoValue, TRUCO_CALLS } from '#games-core/games/truco-gaucho/engine.ts';
import type { CardId, PlayerView } from '#games-core/games/truco-gaucho/types.ts';
import { isMyTurn } from './cues.ts';

const points = (value: number) => `${value} ${value === 1 ? 'tento' : 'tentos'}`;

export function trucoTip(view: PlayerView): string | null {
    if (!isMyTurn(view)) return null;
    const can = (type: string) => view.legal.some(action => action.type === type);
    const { pending } = view;

    if (pending?.kind === 'truco') {
        const level = (TRUCO_CALLS.indexOf(pending.call) + 1) as 1 | 2 | 3;
        return `Quero: a mão passa a valer ${points(HAND_VALUES[level])}. Não quero: o adversário leva ${points(HAND_VALUES[level - 1])} e a mão acaba.${can('envido') ? ' Você ainda pode pedir envido antes de responder.' : ''}`;
    }
    if (pending?.kind === 'envido') {
        return `Você tem ${envidoPoints(view.myDealt)} de envido (o máximo é 33). Quero: o maior leva ${points(acceptedEnvidoValue(view, pending.chain))}. Não quero: o adversário leva ${points(refusedEnvidoValue(pending.chain))}.`;
    }
    if (pending?.kind === 'flor') return `A sua flor soma ${florPoints(view.myDealt)}. Contraflor: a maior leva 6 tentos. Com flor me achico: o adversário leva 4.`;
    if (can('flor')) return 'Três cartas do mesmo naipe: você tem flor! Cante agora e garanta 3 tentos. Se jogar sem cantar, perde o direito.';
    if (view.canto === view.seat) return can('envido') ? `Você tem ${envidoPoints(view.myDealt)} de envido (o máximo é 33). Com 27 ou mais, costuma valer a pena pedir. Senão, diga passo.` : 'Diga passo para começar a jogar as cartas.';

    const table = view.tricks.at(-1)?.[other(view.seat)] ?? null;
    const cards = [...view.myCards].sort(compareCards);
    if (cards.length === 0) return null;
    if (table === null) return `Você abre a vaza. A sua carta mais forte é ${cardName(cards.at(-1)!)}.`;
    const wins = cards.filter(card => compareCards(card, table) > 0);
    if (wins.length > 0) return `Para ganhar esta vaza gastando pouco, jogue ${cardName(wins[0])}.`;
    const ties: CardId | undefined = cards.find(card => compareCards(card, table) === 0);
    return ties ? `Nenhuma carta sua ganha, mas ${cardName(ties)} empata a vaza.` : `Nenhuma carta sua ganha esta vaza. Guarde as melhores e largue ${cardName(cards[0])}.`;
}
