/*
 * What every table game of the platform has in common. States, actions, events and views are plain JSON
 * (no classes, no functions), so they can be stored, sent and replayed. A game implements GameModule;
 * GameTable (table.ts) runs any module with the checks an authoritative server needs.
 */
import type { Rng } from './random.ts';

/** Position at the table, counted to the right from 0. */
export type Seat = number;
/** Index in the `teams` of the match format. In individual matches each seat is its own team. */
export type Team = number;

export type MatchFormat = 'individual' | 'duplas' | 'trios';

/** Seats of each team. Partners never sit side by side. Games declare which formats they implement. */
export const FORMATS: Readonly<Record<MatchFormat, { seats: number; teams: readonly (readonly Seat[])[] }>> = {
    individual: { seats: 2, teams: [[0], [1]] },
    duplas: { seats: 4, teams: [[0, 2], [1, 3]] },
    trios: { seats: 6, teams: [[0, 2, 4], [1, 3, 5]] },
};

export const teamOf = (format: MatchFormat, seat: Seat): Team => FORMATS[format].teams.findIndex(seats => seats.includes(seat));

export interface GameState { readonly version: number }
export interface GameAction { readonly type: string }
export interface GameEvent { readonly type: string }
/** What one seat may know. It must never carry hidden cards of the others, nor anything that reveals them. */
export interface PlayerView { readonly seat: Seat }

/** A published regulation. It never changes: new rules get a new version, and matches record the one they used. */
export interface GameRules<Config> {
    readonly id: string;
    readonly version: string;
    readonly name: string;
    readonly defaults: Config;
    /** Formats it applies to; all of them when omitted. */
    readonly formats?: readonly MatchFormat[];
}

export interface GameResult {
    readonly winner: Team;
    /** Seats of the winning team. */
    readonly winners: readonly Seat[];
    /** Final score per team. */
    readonly score: readonly number[];
}

export interface GameModule<
    Config,
    State extends GameState,
    Action extends GameAction,
    Event extends GameEvent,
    View extends PlayerView,
> {
    readonly id: string;
    /** Changes whenever the same actions could lead to a different match. Replays require the same version. */
    readonly version: string;
    readonly formats: readonly MatchFormat[];
    /** Every regulation this version can run, the current one last. */
    readonly rules: readonly GameRules<Config>[];

    /** Untrusted input → clean value, or null when it is not one. */
    parseConfig(input: unknown): Config | null;
    parseAction(input: unknown): Action | null;

    newMatch(config: Config, format: MatchFormat, firstSeat: Seat, rng: Rng): State;
    /** Seats that may act now; empty when the match is over. */
    waitingFor(state: State): readonly Seat[];
    legalActions(state: State, seat: Seat): readonly Action[];
    /** Pure: returns a new state and leaves the given one untouched. Throws GameRuleError for illegal actions. */
    apply(state: State, input: { seat: Seat; action: Action }, rng: Rng): { state: State; events: Event[] };
    result(state: State): GameResult | null;
    /**
     * What to do for a seat whose time ran out: legal, cautious and decided only from its own view, so it
     * reveals nothing else. Null when the seat has nothing to do.
     */
    fallbackAction(view: View): Action | null;

    viewFor(state: State, seat: Seat): View;
    /** What `seat` may know of an internal event, or null when it must not learn of it. */
    publicEvent(event: Event, seat: Seat): Event | null;
}

/** An action outside the rules. */
export class GameRuleError extends Error {}
