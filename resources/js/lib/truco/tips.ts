/* One line of advice for who is learning, from what the seat itself can see. Pure. */
import { cardName, compareCards, envidoPoints, florPoints } from '#games-core/games/truco-gaucho/cards.ts';
import { acceptedEnvidoValue, HAND_VALUES, refusedEnvidoValue, teamOf, TRUCO_CALLS } from '#games-core/games/truco-gaucho/engine.ts';
import type { CardId, PlayerView, Seat } from '#games-core/games/truco-gaucho/types.ts';
import { isMyTurn } from './cues.ts';

const points = (value: number) => `${value} ${value === 1 ? 'tento' : 'tentos'}`;

export function trucoTip(view: PlayerView): string | null {
    if (!isMyTurn(view)) return null;
    const pairs = view.format === 'duplas';
    const rival = pairs ? 'a outra dupla' : 'o adversário';
    const can = (type: string) => view.legal.some(action => action.type === type);
    const { pending } = view;

    if (pending?.kind === 'truco') {
        const level = (TRUCO_CALLS.indexOf(pending.call) + 1) as 1 | 2 | 3;
        return `Quero: a mão passa a valer ${points(HAND_VALUES[level])}. Não quero: ${rival} leva ${points(HAND_VALUES[level - 1])} e a mão acaba.${can('envido') ? ' Você ainda pode pedir envido antes de responder.' : ''}`;
    }
    if (pending?.kind === 'envido') {
        return `Você tem ${envidoPoints(view.myDealt)} de envido (o máximo é 33). ${pairs ? 'Vale o maior de cada dupla. ' : ''}Quero: o maior leva ${points(acceptedEnvidoValue(view, pending.chain))}. Não quero: ${rival} leva ${points(refusedEnvidoValue(pending.chain))}.`;
    }
    if (pending?.kind === 'flor') return `A sua flor soma ${florPoints(view.myDealt)}. ${pairs ? 'Contraflor: a maior leva 3 tentos por flor da mesa. Com flor me achico: a outra dupla leva as dela e mais 1 por flor da sua.' : 'Contraflor: a maior leva 6 tentos. Com flor me achico: o adversário leva 4.'}`;
    if (can('flor')) return 'Três cartas do mesmo naipe: você tem flor! Cante agora e garanta 3 tentos. Se jogar sem cantar, perde o direito.';
    if (view.canto === view.seat) return can('envido') ? `Você tem ${envidoPoints(view.myDealt)} de envido (o máximo é 33). Com 27 ou mais, costuma valer a pena pedir. Senão, diga passo.` : 'Diga passo para começar a jogar as cartas.';

    const trick = view.tricks.at(-1) ?? [];
    // Only what the other side put on the table has to be beaten.
    const table = trick.filter((card, seat) => card !== null && teamOf(seat as Seat) !== teamOf(view.seat)).sort((a, b) => compareCards(b!, a!))[0] ?? null;
    const ours = trick.find((card, seat) => card !== null && teamOf(seat as Seat) === teamOf(view.seat)) ?? null;
    const cards = [...view.myCards].sort(compareCards);
    if (cards.length === 0) return null;
    if (ours && table && compareCards(ours, table) > 0) return `A carta do seu parceiro está ganhando a vaza. Guarde as melhores e largue ${cardName(cards[0])}.`;
    if (table === null && ours) return `Só o seu parceiro jogou até aqui. A sua carta mais forte é ${cardName(cards.at(-1)!)}.`;
    if (table === null) return `Você abre a vaza. A sua carta mais forte é ${cardName(cards.at(-1)!)}.`;
    const wins = cards.filter(card => compareCards(card, table) > 0);
    if (wins.length > 0) return `Para ganhar esta vaza gastando pouco, jogue ${cardName(wins[0])}.`;
    const ties: CardId | undefined = cards.find(card => compareCards(card, table) === 0);
    return ties ? `Nenhuma carta sua ganha, mas ${cardName(ties)} empata a vaza.` : `Nenhuma carta sua ganha esta vaza. Guarde as melhores e largue ${cardName(cards[0])}.`;
}
