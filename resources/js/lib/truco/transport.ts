/*
 * Transport of actions between a seat and the table. The interface talks only to TrucoTransport:
 * today LocalTrucoTable runs the engine and the computer opponent in the browser; a future online
 * table would implement the same contract over a WebSocket, with the engine running on the server
 * (the client would send intentions and receive views already filtered for its seat).
 */
import { defaultRng, type Rng } from '../games/random.ts';
import { chooseAction } from './bot.ts';
import { actingSeat, apply, viewFor } from './engine.ts';
import type { Difficulty, PlayerView, Seat, TrucoAction, TrucoEvent, TrucoState } from './types.ts';

export type TrucoListener = (view: PlayerView, events: TrucoEvent[]) => void;

export interface TrucoTransport {
    /** The seat this client controls. */
    readonly seat: Seat;
    view(): PlayerView;
    /** Sends an intention; throws TrucoError when it is not allowed. */
    send(action: TrucoAction): void;
    subscribe(listener: TrucoListener): () => void;
    dispose(): void;
}

/** Delays the computer's moves; tests pass an immediate scheduler. Returns a cancel function. */
export type Scheduler = (task: () => void, delay: number) => () => void;

export const timerScheduler: Scheduler = (task, delay) => {
    const id = setTimeout(task, delay);
    return () => clearTimeout(id);
};

export type LocalTableOptions = { seat?: Seat; difficulty: Difficulty; rng?: Rng; scheduler?: Scheduler; botDelay?: number };

/** Human seat against the computer, entirely in this browser. */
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
    snapshot(): TrucoState { return structuredClone(this.state); }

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
