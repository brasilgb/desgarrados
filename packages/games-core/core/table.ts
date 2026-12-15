/*
 * One match run with authority: the host of a future online table sends it what each seat submitted and
 * delivers the updates. It checks every submission, numbers what it accepts, ignores repeats, and keeps the
 * record that rebuilds the match. No sockets, clocks or storage here: those belong to the host.
 *
 * Two kinds of data, never mixed:
 *   MatchRecord – internal: seed, every action and the full events. It must stay on the server.
 *   TableUpdate – public: what one seat may receive, through the module's `viewFor` and `publicEvent`.
 */
import { FORMATS, type GameAction, type GameEvent, type GameModule, type GameResult, type GameState, type MatchFormat, type PlayerView, type Seat } from './contracts.ts';
import { clone } from './runtime.ts';
import { isSeed, newSeed, secureRng, type RngFactory } from './secure-random.ts';

/** What a client sends. The seat comes from its authenticated connection, never from the message. */
export type Submission = {
    /** Chosen by the client, unique per seat: resending the same one after a lost reply is harmless. */
    actionId: string;
    /** Last `seq` the client has seen, so a late or double tap cannot answer something it did not see. */
    expectedSeq: number;
    action: unknown;
};

export type Rejection =
    | 'malformed'
    /** The id was already used for another action. */
    | 'idReused'
    /** The table moved on: the client must update its view. */
    | 'stale'
    | 'notYourTurn'
    | 'illegal'
    | 'matchOver';

export type SubmissionResult =
    | { status: 'accepted' | 'duplicate'; seq: number }
    | { status: 'rejected'; reason: Rejection; seq: number };

/** A valid action that has not happened yet: `commit` makes it happen. */
export type PreparedSubmission<Action, Event> =
    | { status: 'ready'; seq: number; entry: MatchEntry<Action, Event>; result: GameResult | null; commit: () => void }
    | { status: 'duplicate'; seq: number }
    | { status: 'rejected'; reason: Rejection; seq: number };

export type MatchEntry<Action, Event> = { seq: number; seat: Seat; actionId: string; action: Action; events: Event[] };

export type MatchRecord<Config, Action, Event> = {
    recordVersion: 1;
    game: string;
    moduleVersion: string;
    rules: { id: string; version: string };
    config: Config;
    format: MatchFormat;
    firstSeat: Seat;
    seed: string;
    entries: MatchEntry<Action, Event>[];
};

export type TableUpdate<View, Event> = { seq: number; view: View; events: { seq: number; event: Event }[] };

export type TableOptions = {
    format?: MatchFormat;
    /** Version of the regulation; the current one when omitted. */
    rulesVersion?: string;
    config?: unknown;
    firstSeat?: Seat;
    /** Only for tests and replays: a new match draws its own. */
    seed?: string;
    /** Same numbers as `secureRng`, from another implementation (the server uses the one of OpenSSL). */
    rng?: RngFactory;
};

/** Equality of JSON values, whatever the order of the keys (databases may reorder them). */
export function sameJson(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length
        && keys.every(key => Object.hasOwn(b, key) && sameJson((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

export class GameTable<Config, State extends GameState, Action extends GameAction, Event extends GameEvent, View extends PlayerView> {
    private readonly module: GameModule<Config, State, Action, Event, View>;
    private readonly match: MatchRecord<Config, Action, Event>;
    private readonly accepted = new Map<string, MatchEntry<Action, Event>>();
    private readonly rng: RngFactory;
    private state: State;

    private constructor(module: GameModule<Config, State, Action, Event, View>, match: MatchRecord<Config, Action, Event>, rng: RngFactory) {
        this.module = module;
        this.match = match;
        this.rng = rng;
        this.state = module.newMatch(match.config, match.format, match.firstSeat, rng(match.seed, 0));
    }

    static create<C, S extends GameState, A extends GameAction, E extends GameEvent, V extends PlayerView>(module: GameModule<C, S, A, E, V>, options: TableOptions = {}): GameTable<C, S, A, E, V> {
        const format = options.format ?? module.formats[0];
        if (!module.formats.includes(format)) throw new Error('Formato não disponível neste jogo.');
        const available = module.rules.filter(item => item.formats === undefined || item.formats.includes(format));
        const rules = options.rulesVersion === undefined ? available.at(-1) : available.find(item => item.version === options.rulesVersion);
        if (!rules) throw new Error('Regulamento desconhecido.');
        const config = options.config === undefined ? clone(rules.defaults) : module.parseConfig(options.config);
        if (config === null) throw new Error('Configuração inválida.');
        const firstSeat = options.firstSeat ?? 0;
        if (!Number.isInteger(firstSeat) || firstSeat < 0 || firstSeat >= FORMATS[format].seats) throw new Error('Assento inválido.');
        const seed = options.seed ?? newSeed();
        if (!isSeed(seed)) throw new Error('Semente inválida.');
        return new GameTable(module, {
            recordVersion: 1, game: module.id, moduleVersion: module.version, rules: { id: rules.id, version: rules.version },
            config, format, firstSeat, seed, entries: [],
        }, options.rng ?? secureRng);
    }

    /** Rebuilds a match by playing its record again. Throws if the record does not lead to the same events. */
    static replay<C, S extends GameState, A extends GameAction, E extends GameEvent, V extends PlayerView>(module: GameModule<C, S, A, E, V>, record: MatchRecord<C, A, E>, rng?: RngFactory): GameTable<C, S, A, E, V> {
        if (record.recordVersion !== 1 || record.game !== module.id || record.moduleVersion !== module.version) throw new Error('O registro é de outro jogo ou de outra versão do motor.');
        const table = GameTable.create(module, {
            format: record.format, rulesVersion: record.rules.version, config: record.config, firstSeat: record.firstSeat, seed: record.seed, rng,
        });
        if (table.match.rules.id !== record.rules.id) throw new Error('Regulamento desconhecido.');
        for (const entry of record.entries) {
            const result = table.submit(entry.seat, { actionId: entry.actionId, expectedSeq: entry.seq - 1, action: entry.action });
            if (result.status !== 'accepted' || !sameJson(table.match.entries.at(-1), entry)) throw new Error(`O registro diverge do motor na ação ${entry.seq}.`);
        }
        return table;
    }

    /** Number of accepted actions. */
    get seq(): number { return this.match.entries.length; }

    get result(): GameResult | null { return this.module.result(this.state); }

    /** Seats the table is waiting for: whose clock runs, or where a substitute must play. */
    get waitingFor(): readonly Seat[] { return this.module.waitingFor(this.state); }

    /** Cautious action for a seat whose time ran out, or null when it has nothing to do. */
    fallbackFor(seat: Seat): Action | null {
        return this.waitingFor.includes(seat) ? this.module.fallbackAction(this.module.viewFor(this.state, seat)) : null;
    }

    /** Validates and applies in one step. */
    submit(seat: Seat, submission: Submission): SubmissionResult {
        const prepared = this.prepare(seat, submission);
        if (prepared.status !== 'ready') return prepared;
        prepared.commit();
        return { status: 'accepted', seq: prepared.seq };
    }

    /**
     * Validates without applying, for hosts that must store the action before anyone sees it: nothing changes
     * until `commit`, and `updateFor` keeps answering with the previous state. Prepare one action at a time.
     */
    prepare(seat: Seat, submission: Submission): PreparedSubmission<Action, Event> {
        const reject = (reason: Rejection): { status: 'rejected'; reason: Rejection; seq: number } => ({ status: 'rejected', reason, seq: this.seq });
        if (!Number.isInteger(seat) || seat < 0 || seat >= FORMATS[this.match.format].seats) throw new Error('Assento inválido.');
        if (typeof submission !== 'object' || submission === null) return reject('malformed');
        const { actionId, expectedSeq } = submission;
        if (typeof actionId !== 'string' || actionId === '' || actionId.length > 64 || !Number.isInteger(expectedSeq)) return reject('malformed');
        const action = this.module.parseAction(submission.action);
        if (action === null) return reject('malformed');

        const key = `${seat}:${actionId}`;
        const previous = this.accepted.get(key);
        if (previous) return sameJson(previous.action, action) ? { status: 'duplicate', seq: previous.seq } : reject('idReused');
        if (this.result) return reject('matchOver');
        if (expectedSeq !== this.seq) return reject('stale');
        if (!this.waitingFor.includes(seat)) return reject('notYourTurn');
        if (!this.module.legalActions(this.state, seat).some(item => sameJson(item, action))) return reject('illegal');

        const seq = this.seq + 1;
        const { state, events } = this.module.apply(this.state, { seat, action }, this.rng(this.match.seed, seq));
        const entry = { seq, seat, actionId, action, events };
        return {
            status: 'ready', seq, entry: clone(entry), result: this.module.result(state),
            commit: () => {
                if (this.seq !== seq - 1) throw new Error('A mesa mudou depois da preparação.');
                this.state = state;
                this.match.entries.push(entry);
                this.accepted.set(key, entry);
            },
        };
    }

    /** What `seat` may receive now: its view and the events after `since` (to catch up when it reconnects). */
    updateFor(seat: Seat, since = this.seq - 1): TableUpdate<View, Event> {
        if (!Number.isInteger(seat) || seat < 0 || seat >= FORMATS[this.match.format].seats) throw new Error('Assento inválido.');
        const events = this.match.entries.filter(entry => entry.seq > since).flatMap(entry => entry.events.flatMap(event => {
            const visible = this.module.publicEvent(event, seat);
            return visible === null ? [] : [{ seq: entry.seq, event: clone(visible) }];
        }));
        return { seq: this.seq, view: this.module.viewFor(this.state, seat), events };
    }

    /** INTERNAL: holds the seed, which reveals every card. For the server's storage only. */
    record(): MatchRecord<Config, Action, Event> { return clone(this.match); }
}
