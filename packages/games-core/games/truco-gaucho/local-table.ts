/*
 * The table of the mode against the computer: engine and opponent in the same place, with no server.
 * The interface talks to it only through TrucoTransport.
 */
import { defaultRng, type Rng } from '../../core/random.ts';
import { clone, timerScheduler, type Scheduler } from '../../core/runtime.ts';
import type { GameTransport } from '../../transports/transport.ts';
import { chooseAction } from './bot.ts';
import { actingSeat, apply, viewFor } from './engine.ts';
import type { Difficulty, PlayerView, Seat, TrucoAction, TrucoEvent, TrucoState } from './types.ts';

export type TrucoTransport = GameTransport<PlayerView, TrucoAction, TrucoEvent>;
export type TrucoListener = Parameters<TrucoTransport['subscribe']>[0];

export type LocalTableOptions = { seat?: 0 | 1; difficulty: Difficulty; rng?: Rng; scheduler?: Scheduler; botDelay?: number };

/** Human seat against the computer, entirely in this process. */
export class LocalTrucoTable implements TrucoTransport {
    readonly seat: Seat;
    readonly difficulty: Difficulty;
    private state: TrucoState;
    private readonly rng: Rng;
    private readonly scheduler: Scheduler;
    private readonly botDelay: number;
    private listeners = new Set<TrucoListener>();
    private cancelBot: (() => void) | null = null;

    constructor(state: TrucoState, options: LocalTableOptions) {
        this.state = state;
        this.seat = options.seat ?? 0;
        this.difficulty = options.difficulty;
        this.rng = options.rng ?? defaultRng;
        this.scheduler = options.scheduler ?? timerScheduler;
        this.botDelay = options.botDelay ?? 700;
        this.scheduleBot();
    }

    get botSeat(): Seat { return this.seat === 0 ? 1 : 0; }

    view(): PlayerView { return viewFor(this.state, this.seat); }

    /** Full state, for local saving only: never shown to the player. */
    snapshot(): TrucoState { return clone(this.state); }

    send(action: TrucoAction): void {
        this.commit(this.seat, action);
    }

    subscribe(listener: TrucoListener): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    dispose(): void {
        this.cancelBot?.();
        this.cancelBot = null;
        this.listeners.clear();
    }

    private commit(seat: Seat, action: TrucoAction) {
        const { state, events } = apply(this.state, { seat, action }, this.rng);
        this.state = state;
        const view = this.view();
        for (const listener of this.listeners) listener(view, events);
        this.scheduleBot();
    }

    /** The computer decides from its own filtered view, never from the full state. */
    private scheduleBot() {
        this.cancelBot?.();
        this.cancelBot = null;
        if (actingSeat(this.state) !== this.botSeat) return;
        this.cancelBot = this.scheduler(() => {
            this.cancelBot = null;
            const action = chooseAction(viewFor(this.state, this.botSeat), this.difficulty, this.rng);
            this.commit(this.botSeat, action);
        }, this.botDelay);
    }
}
