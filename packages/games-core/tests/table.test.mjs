import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv } from 'node:crypto';
import { FORMATS, teamOf } from '../core/contracts.ts';
import { seededRng, pick, shuffle } from '../core/random.ts';
import { chacha20Block, newSeed, secureRng } from '../core/secure-random.ts';
import { GameTable, sameJson } from '../core/table.ts';
import { chooseAction } from '../games/truco-gaucho/bot.ts';
import { DECK } from '../games/truco-gaucho/cards.ts';
import { trucoGaucho } from '../games/truco-gaucho/module.ts';

const SEED = '07'.repeat(32);
const wire = value => JSON.parse(JSON.stringify(value));
const create = (options = {}) => GameTable.create(trucoGaucho, { seed: SEED, ...options });
const send = (table, seat, action, actionId = `a${table.seq}`) => table.submit(seat, wire({ actionId, expectedSeq: table.seq, action }));

/** Plays until the match ends, each seat deciding only from the update it received. `each` runs before every action. */
function playOut(table, { levels = ['easy', 'easy'], rng = seededRng(3), each = () => {} } = {}) {
    while (!table.result) {
        assert.ok(table.seq < 3000, 'match must end');
        const seat = table.waitingFor[0];
        const { view } = wire(table.updateFor(seat));
        each(table);
        assert.equal(send(table, seat, chooseAction(view, levels[seat], rng)).status, 'accepted');
    }
    return table;
}

/* ---------- Generator ---------- */

test('secure generator: ChaCha20 matches the RFC 8439 vector and the one of OpenSSL', () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, i) => i);
    const key = new Uint32Array(bytes.buffer);
    const block = chacha20Block(key, 1, [0x09000000, 0x4a000000, 0]);
    assert.deepEqual([...block.slice(0, 4)], [0xe4e7f110, 0x15593bd1, 0x1fdd0f50, 0xc47120a3]);
    for (const counter of [0, 1, 77]) {
        const iv = Buffer.alloc(16);
        iv.writeUInt32LE(counter, 0);
        iv.writeUInt32LE(5, 4);
        const expected = createDecipheriv('chacha20', bytes, iv).update(Buffer.alloc(64));
        assert.deepEqual(Buffer.from(chacha20Block(key, counter, [5, 0, 0]).buffer), expected);
    }
});

test('secure generator: reproducible per stream, uniform and with a fresh seed per match', () => {
    const take = (seed, stream) => { const rng = secureRng(seed, stream); return Array.from({ length: 2000 }, rng); };
    const values = take(SEED, 4);
    assert.deepEqual(values, take(SEED, 4));
    assert.notDeepEqual(values, take(SEED, 5));
    assert.ok(values.every(value => value >= 0 && value < 1));
    assert.ok(Math.abs(values.reduce((sum, value) => sum + value, 0) / values.length - 0.5) < 0.03);
    assert.match(newSeed(), /^[0-9a-f]{64}$/);
    assert.notEqual(newSeed(), newSeed());
    assert.throws(() => secureRng('123', 0));
});

/* ---------- Contracts ---------- */

test('formats: seats and teams of each format; Truco does not run trios yet', () => {
    for (const { seats, teams } of Object.values(FORMATS)) assert.deepEqual(teams.flat().sort(), Array.from({ length: seats }, (_, i) => i));
    assert.equal(teamOf('trios', 3), 1);
    assert.equal(teamOf('duplas', 2), 0);
    assert.throws(() => create({ format: 'trios' }), /Formato/);
    assert.deepEqual([create().record().rules.id, create({ format: 'duplas' }).record().rules.id], ['truco-gaucho-1x1', 'truco-gaucho-2x2']);
});

test('a table refuses unknown rules, bad configuration, seats and seeds', () => {
    assert.throws(() => create({ rulesVersion: '1999' }), /Regulamento/);
    assert.throws(() => create({ config: { target: 15, flor: true } }), /Configuração/);
    assert.throws(() => create({ firstSeat: 2 }), /Assento/);
    assert.throws(() => create({ seed: 'abc' }), /Semente/);
    for (const seat of [-1, 2, 0.5, '0', undefined]) {
        assert.throws(() => create().submit(seat, { actionId: 'x', expectedSeq: 0, action: { type: 'passo' } }), /Assento/);
        assert.throws(() => create().updateFor(seat), /Assento/);
    }
    const { rules, config } = create({ config: { target: 24, flor: false, extra: 1 } }).record();
    assert.deepEqual(rules, { id: 'truco-gaucho-1x1', version: '2024.1' });
    assert.deepEqual(config, { target: 24, flor: false });
});

/* ---------- Authority ---------- */

test('malformed submissions are refused and change nothing', () => {
    const table = create();
    const before = JSON.stringify([table.record(), table.updateFor(0), table.updateFor(1)]);
    const good = { actionId: 'x', expectedSeq: 0, action: { type: 'passo' } };
    for (const bad of [
        null, 'passo', 7, {}, { ...good, actionId: '' }, { ...good, actionId: 'x'.repeat(65) }, { ...good, actionId: 1 }, { ...good, expectedSeq: '0' },
        ...[null, 'passo', {}, { type: 1 }, { type: 'xyz' }, { type: 'toString' }, { type: '__proto__' }, { type: 'play' }, { type: 'play', card: '8-copas' }, { type: 'play', card: ['1-copas'] }]
            .map(action => ({ ...good, action })),
    ]) assert.deepEqual(table.submit(0, bad), { status: 'rejected', reason: 'malformed', seq: 0 }, JSON.stringify(bad));
    assert.equal(JSON.stringify([table.record(), table.updateFor(0), table.updateFor(1)]), before);
    // Extra fields never reach the record.
    table.submit(0, { ...good, action: { type: 'passo', seat: 1, note: '<script>' } });
    assert.deepEqual(table.record().entries[0].action, { type: 'passo' });
});

test('turns: only the seat the table waits for may act, and only with a legal action', () => {
    const table = create();
    assert.deepEqual(table.waitingFor, [0]);
    assert.equal(send(table, 1, { type: 'passo' }).reason, 'notYourTurn');
    assert.equal(send(table, 0, { type: 'quero' }).reason, 'illegal');
    assert.equal(send(table, 0, { type: 'play', card: table.updateFor(0).view.myCards[0] }).reason, 'illegal', 'no card during the canto round');
    send(table, 0, { type: 'passo' });
    send(table, 1, { type: 'passo' });
    const mine = table.updateFor(0).view.myCards;
    const notMine = DECK.find(card => !mine.includes(card));
    assert.equal(send(table, 0, { type: 'play', card: notMine }).reason, 'illegal');
    assert.equal(table.seq, 2);
});

test('repeats are acknowledged once; reused ids and late actions are refused', () => {
    const table = create();
    const first = { actionId: 'tap', expectedSeq: 0, action: { type: 'passo' } };
    assert.deepEqual(table.submit(0, first), { status: 'accepted', seq: 1 });
    assert.deepEqual(table.submit(0, first), { status: 'duplicate', seq: 1 });
    assert.equal(table.submit(0, { ...first, action: { type: 'irAoBaralho' } }).reason, 'idReused');
    // The same id from the other seat is another submission.
    assert.equal(table.submit(1, first).reason, 'stale');
    assert.deepEqual(table.submit(1, { ...first, expectedSeq: 1 }), { status: 'accepted', seq: 2 });
    assert.equal(table.submit(0, { actionId: 'late', expectedSeq: 1, action: { type: 'irAoBaralho' } }).reason, 'stale');
    assert.equal(table.seq, 2);
});

test('both seats may open the next hand, but only one does', () => {
    const table = create();
    send(table, 0, { type: 'irAoBaralho' });
    assert.deepEqual(table.waitingFor, [0, 1]);
    const submission = { actionId: 'next', expectedSeq: 1, action: { type: 'nextHand' } };
    assert.equal(table.submit(1, submission).status, 'accepted');
    assert.equal(table.submit(0, submission).reason, 'stale');
    assert.equal(table.updateFor(0).view.handNumber, 2);
});

test('the sequence has no gaps, and a match that ended only acknowledges repeats', () => {
    const table = playOut(create());
    const { entries } = table.record();
    assert.deepEqual(entries.map(entry => entry.seq), entries.map((_, i) => i + 1));
    assert.deepEqual(table.waitingFor, []);
    assert.equal(table.result.score[table.result.winner], 12);
    assert.deepEqual(table.result.winners, [table.result.winner]);
    const last = entries.at(-1);
    assert.equal(send(table, last.seat, last.action, 'other').reason, 'matchOver');
    assert.equal(send(table, last.seat, last.action, last.actionId).status, 'duplicate');
});

/* ---------- Replay ---------- */

test('replay: the stored record rebuilds the same match at any point, and play continues from there', () => {
    for (const levels of [['easy', 'easy'], ['medium', 'medium'], ['hard', 'hard']]) {
        const table = create({ seed: newSeed(), firstSeat: 1, config: { target: 24, flor: true } });
        const points = [];
        playOut(table, { levels, each: current => { if (current.seq % 25 === 0) points.push([wire(current.record()), current.updateFor(0), current.updateFor(1)]); } });
        points.push([wire(table.record()), table.updateFor(0), table.updateFor(1)]);
        for (const [record, zero, one] of points) {
            const copy = GameTable.replay(trucoGaucho, record);
            assert.deepEqual([copy.record(), copy.updateFor(0), copy.updateFor(1)], [record, zero, one]);
        }
        // A table restored in the middle keeps dealing the same cards and still knows the old ids.
        const restored = GameTable.replay(trucoGaucho, points[1][0]);
        for (const entry of table.record().entries.slice(restored.seq)) restored.submit(entry.seat, { ...entry, expectedSeq: entry.seq - 1 });
        assert.deepEqual(restored.record(), table.record());
        assert.equal(restored.submit(table.record().entries[0].seat, { ...table.record().entries[0], expectedSeq: 0 }).status, 'duplicate');
    }
});

test('replay: altered records and other versions are refused; the order of the keys does not matter', () => {
    const record = playOut(create()).record();
    const change = edit => { const copy = structuredClone(record); edit(copy); return () => GameTable.replay(trucoGaucho, copy); };
    assert.throws(change(copy => { copy.seed = '08'.repeat(32); }), /diverge/);
    assert.throws(change(copy => { copy.entries.splice(3, 1); }), /diverge/);
    assert.throws(change(copy => { copy.entries.find(entry => entry.events.some(event => event.type === 'hand')).events.find(event => event.type === 'hand').amount += 1; }), /diverge/);
    assert.throws(change(copy => { copy.moduleVersion = '0.9.0'; }), /versão/);
    assert.throws(change(copy => { copy.rules.version = '2030.1'; }), /Regulamento/);
    assert.throws(change(copy => { copy.rules.id = 'outro'; }), /Regulamento/);
    const reversed = value => (Array.isArray(value) ? value.map(reversed) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reversed(item)])) : value);
    assert.equal(GameTable.replay(trucoGaucho, reversed(record)).seq, record.entries.length);
    assert.ok(!sameJson({ a: 1 }, { b: 1 }) && !sameJson([], {}) && !sameJson({ a: undefined }, {}));
});

/* ---------- Hidden information ---------- */

test('isolation: no update carries the seed or a card the seat has not seen, in complete matches of every level', () => {
    let folded = 0;
    for (const [i, level] of ['easy', 'medium', 'hard'].entries()) {
        const seed = newSeed();
        const table = create({ seed, firstSeat: i % 2 });
        /** Cards each seat was dealt in the hand, learned from its own view. */
        const inspect = current => {
            const updates = [0, 1].map(seat => wire(current.updateFor(seat, 0)));
            for (const seat of [0, 1]) {
                const text = JSON.stringify(updates[seat]);
                assert.ok(!text.includes(seed) && !/"(seed|dealt|hands|entries|rng)":/.test(text));
                assert.equal(updates[seat].view.opponentReveal, null);
                // The whole current hand: what the other seat still holds must be absent from this view.
                const view = JSON.stringify(updates[seat].view);
                for (const card of updates[1 - seat].view.myCards) assert.ok(!view.includes(`"${card}"`), `${card} leaked to seat ${seat}`);
                if (updates[seat].view.phase === 'handOver' && updates[1 - seat].view.myCards.length) folded += 1;
            }
            for (const { event } of updates[0].events) if (event.type === 'envido' && event.points) assert.ok(event.points[0] !== null || event.points[1] !== null);
        };
        playOut(table, { levels: [level, level], rng: seededRng(i + 40), each: inspect });
        inspect(table);
    }
    assert.ok(folded > 0, 'hands that ended with unplayed cards were checked');
});

test('isolation: changing an update never changes the table, and internal events stay on the server', () => {
    const table = create();
    const update = table.updateFor(0);
    update.view.myCards.length = 0;
    update.view.score[0] = 12;
    table.record().entries.push('x');
    assert.equal(table.updateFor(0).view.myCards.length, 3);
    assert.equal(table.seq, 0);

    const secretive = GameTable.create({ ...trucoGaucho, publicEvent: (event, seat) => (event.type === 'passed' && seat === 1 ? null : event) }, { seed: SEED });
    send(secretive, 0, { type: 'passo' });
    assert.equal(secretive.record().entries[0].events.length, 1);
    assert.equal(secretive.updateFor(0).events.length, 1);
    assert.equal(secretive.updateFor(1).events.length, 0);
});

test('reconnection: a seat that missed actions receives them once, in order', () => {
    const table = create();
    const rng = seededRng(9);
    while (table.seq < 12 && !table.result) {
        const seat = table.waitingFor[0];
        send(table, seat, pick(table.updateFor(seat).view.legal, rng));
    }
    const missed = table.updateFor(1, 4);
    const all = table.updateFor(1, 0);
    assert.deepEqual(missed.events, all.events.filter(event => event.seq > 4));
    assert.equal(missed.seq, table.seq);
    assert.deepEqual(table.updateFor(1, table.seq).events, []);
});

test('random play: thousands of arbitrary submissions never break a match', () => {
    const rng = seededRng(77);
    const actions = [...DECK.map(card => ({ type: 'play', card })), ...['truco', 'retruco', 'valeQuatro', 'envido', 'realEnvido', 'faltaEnvido', 'flor', 'quero', 'naoQuero', 'irAoBaralho', 'passo', 'nextHand'].map(type => ({ type }))];
    let finished = 0;
    for (let match = 0; match < 10; match += 1) {
        const table = create({ seed: newSeed() });
        for (let i = 0; i < 20000 && !table.result; i += 1) {
            const before = table.seq;
            const result = table.submit(rng() < 0.5 ? 0 : 1, { actionId: `r${i}`, expectedSeq: before, action: pick(actions, rng) });
            assert.equal(table.seq, before + (result.status === 'accepted' ? 1 : 0));
        }
        if (table.result) finished += 1;
        assert.equal(GameTable.replay(trucoGaucho, table.record()).seq, table.seq);
    }
    assert.equal(finished, 10);
});

/* ---------- Added for the online tables (DESG-10) ---------- */

test('prepare: nothing changes before commit, and a stale preparation cannot be applied', () => {
    const table = create();
    const seat = table.waitingFor[0];
    const before = JSON.stringify([table.updateFor(0), table.updateFor(1), table.record()]);
    const submission = { actionId: 'p1', expectedSeq: 0, action: { type: 'passo' } };
    const first = table.prepare(seat, submission);
    const second = table.prepare(seat, { ...submission, actionId: 'p2' });
    assert.equal(first.status, 'ready');
    assert.equal(JSON.stringify([table.updateFor(0), table.updateFor(1), table.record()]), before);
    first.commit();
    assert.equal(table.seq, 1);
    assert.deepEqual(table.record().entries.at(-1), wire(first.entry));
    assert.throws(() => second.commit());
    assert.throws(() => first.commit());
    assert.equal(table.prepare(seat, submission).status, 'duplicate');
    assert.equal(create().submit(seat, submission).status, 'accepted');
});

test('fallback: always legal and cautious, decided from the view alone, and it ends matches', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
        const table = create({ seed: seed.toString(16).padStart(64, '0'), config: { target: 12, flor: seed % 2 === 0 } });
        const rng = seededRng(seed);
        while (!table.result) {
            const seat = table.waitingFor[0];
            const { view } = wire(table.updateFor(seat));
            const action = seat === 0 ? table.fallbackFor(0) : chooseAction(view, 'easy', rng);
            if (seat === 0) {
                assert.deepEqual(action, trucoGaucho.fallbackAction(view));
                assert.ok(['passo', 'naoQuero', 'nextHand', 'play'].includes(action.type), action.type);
            }
            assert.equal(send(table, seat, action).status, 'accepted');
        }
        assert.equal(table.fallbackFor(0), null);
    }
});

test('shuffle: every card is equally likely in every position with the generator of the tables', () => {
    const deals = 20000;
    const counts = Array.from({ length: 6 }, () => new Map(DECK.map(card => [card, 0])));
    for (let stream = 0; stream < deals; stream += 1) {
        shuffle(DECK, secureRng(SEED, stream)).slice(0, 6).forEach((card, position) => counts[position].set(card, counts[position].get(card) + 1));
    }
    const expected = deals / DECK.length;
    for (const position of counts) {
        const chi = [...position.values()].reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
        assert.ok(chi < 80, `chi-square ${chi}`); // 39 degrees of freedom: p ≈ 0.0001 at 80.
    }
});
