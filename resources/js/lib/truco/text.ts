/* Portuguese wording of the calls, buttons and history lines. Pure, so it can be tested and reused online. */
import { cardName } from '#games-core/games/truco-gaucho/cards.ts';
import type { PendingBet, Seat, TrucoAction, TrucoEvent } from '#games-core/games/truco-gaucho/types.ts';

export const CALL_LABELS = {
    truco: 'Truco', retruco: 'Retruco', valeQuatro: 'Vale-quatro',
    envido: 'Envido', realEnvido: 'Real envido', faltaEnvido: 'Falta envido', flor: 'Flor',
} as const;

/** Button label of an action, in the context of the bet on the table. */
export function actionLabel(action: TrucoAction, pending: PendingBet | null): string {
    switch (action.type) {
        case 'quero': return 'Quero';
        case 'naoQuero': return pending?.kind === 'flor' ? 'Com flor me achico' : 'Não quero';
        case 'irAoBaralho': return 'Ir ao baralho';
        case 'passo': return 'Passo';
        case 'nextHand': return 'Próxima mão';
        case 'play': return cardName(action.card);
        case 'flor': return pending?.kind === 'flor' ? 'Contraflor' : 'Flor';
        case 'retruco': return 'Quero retruco';
        case 'valeQuatro': return 'Quero vale-quatro';
        default: return CALL_LABELS[action.type];
    }
}

const who = (seat: Seat, me: Seat) => (seat === me ? 'Você' : 'Computador');

/** One line of the hand history, from the point of view of `me`. */
export function describeEvent(event: TrucoEvent, me: Seat): string {
    switch (event.type) {
        case 'dealt': return `Mão ${event.hand}: ${event.mao === me ? 'você é o mão e começa' : 'o computador é o mão e começa'}.`;
        case 'played': return `${who(event.seat, me)} jogou ${cardName(event.card)}.`;
        case 'called': return `${who(event.seat, me)}: ${event.call === 'retruco' ? 'quero retruco' : event.call === 'valeQuatro' ? 'quero vale-quatro' : CALL_LABELS[event.call].toLowerCase()}!`;
        case 'answered': return `${who(event.seat, me)}: ${event.answer === 'quero' ? 'quero' : 'não quero'}.`;
        case 'trick': return `${event.trick + 1}ª vaza: ${event.result === 'parda' ? 'empate (parda)' : event.result === me ? 'sua' : 'do computador'}.`;
        case 'envido': {
            const shown = event.points ? ` (${event.points.map((value, seat) => `${who(seat as Seat, me).toLowerCase()} ${value ?? 'são boas'}`).join(', ')})` : '';
            return `Envido para ${event.winner === me ? 'você' : 'o computador'}: +${event.amount}${shown}.`;
        }
        case 'flor': {
            const shown = event.points ? ` (${event.points.map((value, seat) => `${who(seat as Seat, me).toLowerCase()} ${value}`).join(', ')})` : '';
            return `Flor para ${event.winner === me ? 'você' : 'o computador'}: +${event.amount}${shown}.`;
        }
        case 'fold': return `${who(event.seat, me)} foi ao baralho.`;
        case 'passed': return `${who(event.seat, me)}: passo.`;
        case 'hand': return `${event.winner === me ? 'Você ganhou' : 'O computador ganhou'} a mão: +${event.amount}.`;
        case 'match': return event.winner === me ? 'Você venceu a partida!' : 'O computador venceu a partida.';
    }
}

/** What the computer is asking, shown above the answer buttons. */
export function pendingQuestion(pending: PendingBet): string {
    if (pending.kind === 'flor') return 'O computador cantou flor, e você também tem flor. Compara (contraflor) ou se achica?';
    if (pending.kind === 'truco') return `O computador pediu ${pending.call === 'truco' ? 'truco' : pending.call === 'retruco' ? 'retruco' : 'vale-quatro'}. Quer?`;
    const last = pending.chain[pending.chain.length - 1];
    return `O computador cantou ${CALL_LABELS[last].toLowerCase()}. Quer?`;
}
