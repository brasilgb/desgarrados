import type { GameAction, GameEvent, PlayerView, Seat } from '../core/contracts.ts';

/**
 * How an interface talks to its table, wherever the engine runs. Today the table lives in the same browser
 * (games/truco-gaucho/local-table.ts); an online one implements this same contract over a connection.
 */
export interface GameTransport<View extends PlayerView, Action extends GameAction, Event extends GameEvent> {
    /** The seat this client controls. */
    readonly seat: Seat;
    view(): View;
    /** Sends an intention. A local table throws GameRuleError when it is not allowed. */
    send(action: Action): void;
    subscribe(listener: (view: View, events: Event[]) => void): () => void;
    dispose(): void;
}
