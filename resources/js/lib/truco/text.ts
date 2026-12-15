/* Portuguese wording of the calls, buttons and history lines. Pure, so it can be tested and reused online. */
import { cardName } from '#games-core/games/truco-gaucho/cards.ts';
import type { EnvidoCall, PendingBet, Seat, TrucoAction, TrucoCall, TrucoEvent } from '#games-core/games/truco-gaucho/types.ts';

export const CALL_LABELS = {
    truco: 'Truco', retruco: 'Retruco', valeQuatro: 'Vale-quatro',
    envido: 'Envido', realEnvido: 'Real envido', faltaEnvido: 'Falta envido', flor: 'Flor',
} as const;

/** The same calls said out loud. */
export const CALL_SHOUTS: Record<TrucoCall | EnvidoCall | 'flor', string> = {
    truco: 'Truco!', retruco: 'Quero retruco!', valeQuatro: 'Quero vale-quatro!', envido: 'Envido!', realEnvido: 'Real envido!', faltaEnvido: 'Falta envido!', flor: 'Flor!',
};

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

/** How the other side is called in each position of a sentence. */
export type Rival = { label: string; subject: string; of: string; mark: string };
export const COMPUTER: Rival = { label: 'Computador', subject: 'o computador', of: 'do computador', mark: 'Do PC' };
export const personRival = (nickname: string): Rival => ({ label: nickname, subject: nickname, of: `de ${nickname}`, mark: 'Do rival' });

const start = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line of the hand history, from the point of view of `me`. */
export function describeEvent(event: TrucoEvent, me: Seat, rival: Rival = COMPUTER): string {
    const who = (seat: Seat) => (seat === me ? 'Você' : rival.label);
    const inside = (seat: Seat) => (seat === me ? 'você' : rival === COMPUTER ? 'computador' : rival.label);
    switch (event.type) {
        case 'dealt': return `Mão ${event.hand}: ${event.mao === me ? 'você é o mão e começa' : `${rival.subject} é o mão e começa`}.`;
        case 'played': return `${who(event.seat)} jogou ${cardName(event.card)}.`;
        case 'called': return `${who(event.seat)}: ${event.call === 'retruco' ? 'quero retruco' : event.call === 'valeQuatro' ? 'quero vale-quatro' : CALL_LABELS[event.call].toLowerCase()}!`;
        case 'answered': return `${who(event.seat)}: ${event.answer === 'quero' ? 'quero' : 'não quero'}.`;
        case 'trick': return `${event.trick + 1}ª vaza: ${event.result === 'parda' ? 'empate (parda)' : event.result === me ? 'sua' : rival.of}.`;
        case 'envido': {
            const shown = event.points ? ` (${event.points.map((value, seat) => `${inside(seat as Seat)} ${value ?? 'são boas'}`).join(', ')})` : '';
            return `Envido para ${event.winner === me ? 'você' : rival.subject}: +${event.amount}${shown}.`;
        }
        case 'flor': {
            const shown = event.points ? ` (${event.points.map((value, seat) => `${inside(seat as Seat)} ${value}`).join(', ')})` : '';
            return `Flor para ${event.winner === me ? 'você' : rival.subject}: +${event.amount}${shown}.`;
        }
        case 'fold': return `${who(event.seat)} foi ao baralho.`;
        case 'passed': return `${who(event.seat)}: passo.`;
        case 'hand': return `${event.winner === me ? 'Você ganhou' : `${start(rival.subject)} ganhou`} a mão: +${event.amount}.`;
        case 'match': return event.winner === me ? 'Você venceu a partida!' : `${start(rival.subject)} venceu a partida.`;
    }
}

/** What the rival is asking, shown above the answer buttons. */
export function pendingQuestion(pending: PendingBet, rival: Rival = COMPUTER): string {
    const name = start(rival.subject);
    if (pending.kind === 'flor') return `${name} cantou flor, e você também tem flor. Compara (contraflor) ou se achica?`;
    if (pending.kind === 'truco') return `${name} pediu ${pending.call === 'truco' ? 'truco' : pending.call === 'retruco' ? 'retruco' : 'vale-quatro'}. Quer?`;
    const last = pending.chain[pending.chain.length - 1];
    return `${name} cantou ${CALL_LABELS[last].toLowerCase()}. Quer?`;
}
