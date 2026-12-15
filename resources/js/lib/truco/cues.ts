/* What changed between two views of the same seat, for the sounds and the speech bubbles. Pure. */
import { teamOf } from '#games-core/games/truco-gaucho/engine.ts';
import type { PlayerView, Seat, TrucoEvent } from '#games-core/games/truco-gaucho/types.ts';
import type { SoundName } from '@/lib/games/sounds';
import { CALL_SHOUTS } from './text.ts';

/** In pairs, either partner may answer a bet; a flor, only who holds another one. */
export const isMyTurn = (view: PlayerView) => (view.phase === 'playing' && view.turn === view.seat) || (view.phase === 'responding' && view.pending !== null && teamOf(view.pending.caller) !== teamOf(view.seat) && view.legal.length > 0);
/** Someone else is expected to act: the rival or, in pairs, also the partner. */
export const isRivalTurn = (view: PlayerView) => (view.phase === 'playing' && view.turn !== view.seat) || (view.phase === 'responding' && !isMyTurn(view));

/** Seats expected to act, from what this seat can see. */
export const seatsToAct = (view: PlayerView): number[] => (view.phase === 'playing' ? [view.turn] : view.phase === 'responding' && view.pending
    ? view.cardCounts.map((_, seat) => seat).filter(seat => teamOf(seat as Seat) !== teamOf(view.pending!.caller) && !view.folded[seat]) : []);

/** Events that arrived with `next`; nothing at the first view, so opening the page is silent. */
export function newEvents(previous: PlayerView | null, next: PlayerView): TrucoEvent[] {
    if (!previous) return [];
    const same = previous.handNumber === next.handNumber && previous.log.length <= next.log.length;
    return same ? next.log.slice(previous.log.length) : next.log;
}

/** At most one sound for what happened, and one more when the turn arrived. */
export function soundsFor(previous: PlayerView | null, next: PlayerView): SoundName[] {
    const events = newEvents(previous, next);
    const match = events.find(event => event.type === 'match');
    if (match) return [match.winner === teamOf(next.seat) ? 'win' : 'lose'];
    const has = (type: TrucoEvent['type']) => events.some(event => event.type === type);
    const happened: SoundName | null = has('dealt') ? 'deal' : has('called') ? 'call' : has('answered') || has('fold') || has('passed') ? 'answer' : has('played') ? 'card' : null;
    const sounds = happened ? [happened] : [];
    return previous && isMyTurn(next) && !isMyTurn(previous) && happened !== 'call' ? [...sounds, 'turn'] : sounds;
}

/** What someone has just said. A call that waits for an answer has its own banner, so it is not repeated. */
export function speechOf(previous: PlayerView | null, next: PlayerView): { seat: Seat; text: string } | null {
    for (const event of newEvents(previous, next).reverse()) {
        if (event.type === 'answered') return { seat: event.seat, text: event.answer === 'quero' ? 'Quero!' : 'Não quero!' };
        if (event.type === 'passed') return { seat: event.seat, text: 'Passo.' };
        if (event.type === 'fold') return { seat: event.seat, text: 'Vou ao baralho.' };
        if (event.type === 'called') return next.pending ? null : { seat: event.seat, text: CALL_SHOUTS[event.call] };
    }
    return null;
}
