import assert from 'node:assert/strict';
import test from 'node:test';
import { GameTable, sameJson } from '../../../packages/games-core/core/table.ts';
import { DECK } from '../../../packages/games-core/games/truco-gaucho/cards.ts';
import { trucoGaucho } from '../../../packages/games-core/games/truco-gaucho/module.ts';
import type { TrucoEvent, TrucoAction } from '../../../packages/games-core/games/truco-gaucho/types.ts';
import { CLOSE } from '../../../packages/games-core/transports/protocol.ts';
import { acting, Client, makeHub, MemoryPortal, MemoryStore, playOut, sleep, startMatch, step, until } from './support.ts';

/** The record in the database must rebuild the same match on its own. */
function replayed(portal: MemoryPortal, id: string) {
    const { match, rules, config } = portal.rooms.get(id)!;
    return GameTable.replay(trucoGaucho, {
        recordVersion: 1, game: 'truco-gaucho', moduleVersion: match.module_version!, rules, config: config as { target: 12; flor: boolean }, format: 'individual', firstSeat: match.first_seat!, seed: match.seed!,
        entries: match.entries.map(entry => ({ seq: entry.seq, seat: entry.seat, actionId: entry.action_id, action: entry.action as TrucoAction, events: entry.events as TrucoEvent[] })),
    });
}

for (const target of [12, 24]) for (const flor of [true, false]) {
    test(`whole match of ${target} tentos ${flor ? 'with' : 'without'} flor: both see the same end, the database can replay it`, async () => {
        const portal = new MemoryPortal();
        const { hub } = makeHub(portal);
        const { id, clients } = await startMatch(portal, hub, { target, flor });
        await playOut(clients);
        const { match } = clients[0].state.room;
        assert.equal(match.status, 'finished');
        assert.deepEqual(clients[1].state.room.match, match);
        assert.equal(match.score![match.winner!], target);
        assert.deepEqual(replayed(portal, id).result?.score, match.score);
    });
}

test('hidden information: each browser only receives its own cards, never the seed', async () => {
    const portal = new MemoryPortal();
    const { hub, logs } = makeHub(portal);
    const { id, clients } = await startMatch(portal, hub);
    while (clients[0].state.room.match.status === 'playing') {
        const played = (clients[0].state.view!.tricks.flat()).filter(Boolean);
        for (const [me, other] of [[clients[0], clients[1]], [clients[1], clients[0]]]) {
            const last = JSON.stringify(me.messages.at(-1));
            for (const card of other.state.view!.myCards) if (!played.includes(card)) assert.ok(!last.includes(`"${card}"`), `leaked ${card}`);
            assert.equal(me.state.view!.opponentReveal, null);
        }
        await step(clients);
    }
    const everything = JSON.stringify([clients.map(client => client.messages), logs]);
    assert.ok(!everything.includes(portal.rooms.get(id)!.match.seed!));
    assert.ok(!everything.includes('seed'));
});

test('starts only with both present and ready; leaving clears the ready mark', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const room = (await hub.open(portal.addRoom()))!;
    const host = new Client(room, 0);
    host.ready();
    const guest = new Client(room, 1);
    host.leave();
    guest.ready();
    await room.settled();
    assert.equal(guest.state.room.match.status, 'waiting');
    assert.deepEqual(guest.state.room.players.map(player => [player.online, player.ready]), [[false, false], [true, true]]);
    new Client(room, 0).ready();
    await until(() => guest.state.room.match.status === 'playing');
});

test('a problem at the start is told and clears the marks', async () => {
    const portal = new MemoryPortal();
    portal.startProblem = 'disabled';
    const { hub } = makeHub(portal);
    const room = (await hub.open(portal.addRoom()))!;
    const clients = [new Client(room, 0), new Client(room, 1)];
    clients.forEach(client => client.ready());
    await until(() => clients.every(client => client.messages.some(message => message.type === 'notice' && message.code === 'disabled')));
    assert.ok(clients[0].state.room.players.every(player => !player.ready));
});

test('actions that no page sends are counted by seat and told with the result', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { room, clients } = await startMatch(portal, hub);
    const turn = acting(clients);
    const other = clients.find(client => client !== turn)!;
    other.act({ type: 'passo' });
    turn.act({ type: 'win', points: 12 });
    turn.act({ type: 'play', card: other.state.view!.myCards[0] });
    // A late click is not a fault.
    turn.say({ type: 'action', matchId: crypto.randomUUID(), actionId: 'f'.repeat(32), expectedSeq: 0, action: { type: 'passo' } });
    other.say({ type: 'forfeit', matchId: other.state.room.match.id });
    await room.settled();
    const expected = [0, 0];
    expected[turn.seat] = 2;
    expected[other.seat] = 1;
    assert.deepEqual(portal.commits.at(-1)!.finish!.refused, expected);
});

test('actions out of turn, stale, repeated, altered or of another match change nothing', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { room, clients } = await startMatch(portal, hub);
    const turn = acting(clients);
    const other = clients.find(client => client !== turn)!;
    const last = () => ({ status: undefined as string | undefined, reason: undefined as string | undefined, ...other.results.at(-1) });

    other.act({ type: 'passo' });
    await room.settled();
    assert.equal(last().reason, 'notYourTurn');
    turn.act({ type: 'play', card: turn.state.view!.myCards[0] });
    await room.settled();
    assert.equal(turn.results.at(-1)!.reason, 'illegal', 'no card during the canto round');
    turn.act({ type: 'play', card: other.state.view!.myCards[0] });
    turn.act({ type: 'quero', extra: 1 });
    turn.say({ type: 'action', matchId: crypto.randomUUID(), actionId: 'f'.repeat(32), expectedSeq: 0, action: { type: 'passo' } });
    await room.settled();
    assert.equal(turn.results.at(-1)!.reason, 'stale');
    assert.equal(turn.state.seq, 0);

    const id = turn.act({ type: 'passo' });
    turn.say({ type: 'action', matchId: turn.state.room.match.id, actionId: id, expectedSeq: 0, action: { type: 'passo' } });
    await room.settled();
    assert.deepEqual(turn.results.slice(-2).map(result => [result.status, result.seq]), [['accepted', 1], ['duplicate', 1]]);
    turn.say({ type: 'action', matchId: turn.state.room.match.id, actionId: id, expectedSeq: 1, action: { type: 'irAoBaralho' } });
    await room.settled();
    assert.equal(turn.results.at(-1)!.reason, 'idReused');
    assert.equal(portal.commits.length, 1);
});

test('nobody sees an action before it is stored', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { room, clients } = await startMatch(portal, hub);
    let open = () => undefined as void;
    portal.gate = new Promise(resolve => { open = resolve; });
    const turn = acting(clients);
    turn.act({ type: 'passo' });
    await sleep(30);
    assert.equal(turn.results.length, 0);
    const again = new Client(room, turn.seat);
    assert.equal(again.state.seq, 0, 'a reconnection in the middle shows the stored state');
    assert.equal(turn.closedWith, CLOSE.replaced);
    portal.gate = null;
    open();
    await until(() => again.state.seq === 1);
});

test('Laravel away: the action waits, clocks stop, and it is confirmed once when it returns', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { actionMs: 120, recoveryMs: 100 } });
    const { room, clients } = await startMatch(portal, hub);
    portal.down = true;
    acting(clients).act({ type: 'passo' });
    await until(() => clients[1].state.room.paused);
    await sleep(300);
    assert.equal(portal.commits.length, 0);
    assert.equal(hub.counters.get('timeouts'), undefined, 'nobody loses time');
    portal.down = false;
    await until(() => clients[0].state.seq === 1 && !clients[0].state.room.paused);
    await room.settled();
    assert.equal(portal.commits.length, 1);
    assert.ok(clients[0].state.room.clock!.deadline > Date.now() + 40);
});

test('answer lost after storing: the repetition does not duplicate the action', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { id, clients } = await startMatch(portal, hub);
    portal.loseAnswer = true;
    await step(clients);
    assert.equal(portal.rooms.get(id)!.match.entries.length, 1);
    await playOut(clients);
    assert.equal(clients[0].state.room.match.status, 'finished');
});

test('first time-out plays a cautious action, the second in a row ends the match', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { actionMs: 60, betweenMs: 60 } });
    const { id, clients } = await startMatch(portal, hub);
    const lazy = acting(clients);
    const other = clients.find(client => client !== lazy)!;
    while (clients[0].state.room.match.status === 'playing') {
        if (other.myTurn && other.state.room.clock!.kind === 'turn' && other.state.view!.phase !== 'handOver') await step(clients);
        else await sleep(3);
    }
    const { match } = other.state.room;
    assert.deepEqual([match.endReason, match.winner], ['inactivity', other.seat]);
    const automatic = portal.rooms.get(id)!.match.entries.filter(entry => entry.automatic && entry.action.type !== 'nextHand');
    assert.equal(automatic.length, 1);
    assert.ok(['passo', 'naoQuero', 'play'].includes(automatic[0].action.type));
});

test('a third time-out in the match ends it, even with plays in between', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { actionMs: 60, betweenMs: 60 } });
    const { id, clients } = await startMatch(portal, hub, { target: 24, flor: false });
    const lazy = acting(clients);
    const entries = () => portal.rooms.get(id)!.match.entries.filter(entry => entry.seat === lazy.seat && entry.action.type !== 'nextHand');
    const playing = () => clients[0].state.room.match.status === 'playing';
    while (playing()) {
        const turn = acting(clients);
        const skips = turn === lazy && entries().at(-1)?.automatic !== true;
        if (turn.state.room.clock!.kind === 'turn' && !skips) {
            const { legal } = turn.state.view!;
            turn.act(legal.find(action => ['passo', 'naoQuero', 'play'].includes(action.type)));
        }
        const { seq } = turn.state;
        await until(() => !playing() || turn.state.seq > seq);
    }
    const { match } = clients[0].state.room;
    assert.deepEqual([match.endReason, match.winner], ['inactivity', 1 - lazy.seat]);
    assert.equal(entries().filter(entry => entry.automatic).length, 2);
});

test('hostile browsers: everything that is sent at every moment, and only legal actions of the right seat get in', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { id, room, clients } = await startMatch(portal, hub, { target: 12, flor: true });
    const everything = [...DECK.map(card => ({ type: 'play', card })), ...['truco', 'retruco', 'valeQuatro', 'envido', 'realEnvido', 'faltaEnvido', 'flor', 'quero', 'naoQuero', 'irAoBaralho', 'passo', 'nextHand'].map(type => ({ type })),
        { type: 'play', card: '8-copas' }, { type: 'score', value: 12 }, { type: 'win' }, { type: '__proto__' }];
    for (let round = 0; round < 400 && clients[0].state.room.match.status === 'playing'; round += 1) {
        const before = clients.map(client => client.state);
        const accepted = clients.map(client => client.results.filter(result => result.status === 'accepted').length);
        const order = [...everything].sort(() => Math.random() - 0.5);
        // Two connections shouting at the same time, with the winner of the match forged in the same breath.
        for (const action of order) for (const client of clients) client.act({ ...action, winner: client.seat, seat: 1 - client.seat });
        await room.settled();
        const gained = clients.map((client, seat) => client.results.filter(result => result.status === 'accepted').length - accepted[seat]);
        assert.equal(gained[0] + gained[1], 1, 'one action per position');
        const entry = portal.rooms.get(id)!.match.entries.at(-1)!;
        assert.equal(gained[entry.seat], 1);
        assert.ok(before[entry.seat].view!.legal.some(legal => sameJson(legal, entry.action)), JSON.stringify(entry.action));
    }
    const seqs = portal.rooms.get(id)!.match.entries.map(entry => entry.seq);
    assert.deepEqual(seqs, seqs.map((_, index) => index + 1));
    replayed(portal, id);
});

test('the browser is told how long each clock is and for how long its seat is kept', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { actionMs: 4321, reconnectMs: 8765 } });
    const { clients } = await startMatch(portal, hub);
    assert.equal(clients[0].state.room.clock!.total, 4321);
    assert.ok(clients[0].messages.some(message => message.type === 'welcome' && message.reconnectMs === 8765));
});

test('the pause between hands moves on by itself and is nobody\'s fault', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { betweenMs: 40 } });
    const { clients } = await startMatch(portal, hub);
    acting(clients).act({ type: 'irAoBaralho' });
    await until(() => clients[0].state.room.clock?.kind === 'between');
    await until(() => clients[0].state.view!.handNumber === 2);
    assert.equal(hub.counters.get('timeouts'), undefined);
});

test('who does not come back in time loses; coming back keeps the seat and the cards', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { reconnectMs: 150 } });
    const { room, clients: [host, guest] } = await startMatch(portal, hub);
    const cards = host.state.view!.myCards;
    host.leave();
    assert.ok(guest.state.room.players[0].returnBy! > Date.now());
    await sleep(60);
    const back = new Client(room, 0);
    assert.deepEqual(back.state.view!.myCards, cards);
    assert.equal(guest.state.room.players[0].returnBy, null);
    await sleep(150);
    assert.equal(guest.state.room.match.status, 'playing');
    back.leave();
    await until(() => guest.state.room.match.status === 'abandoned');
    assert.deepEqual([guest.state.room.match.endReason, guest.state.room.match.winner], ['disconnected', 1]);
});

test('with both away nobody wins, and leaving does not stop the clock of the turn', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal, { times: { reconnectMs: 120, actionMs: 50 } });
    const { id, clients } = await startMatch(portal, hub);
    clients.forEach(client => client.leave());
    await until(() => portal.rooms.get(id)!.match.status === 'abandoned');
    assert.deepEqual([portal.rooms.get(id)!.match.end_reason, portal.rooms.get(id)!.match.winner], ['both_absent', null]);
    assert.ok(portal.rooms.get(id)!.match.entries.some(entry => entry.automatic));
});

test('giving up, rematch with the other seat starting, and no rematch for one alone', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { room, clients: [host, guest] } = await startMatch(portal, hub);
    const first = host.state.room.match.id;
    const mao = host.state.view!.mao;
    host.say({ type: 'forfeit', matchId: crypto.randomUUID() });
    host.say({ type: 'forfeit', matchId: first });
    await until(() => guest.state.room.match.status === 'abandoned');
    assert.deepEqual([guest.state.room.match.endReason, guest.state.room.match.winner], ['forfeit', 1]);

    host.say({ type: 'rematch', matchId: first });
    await room.settled();
    assert.equal(guest.state.room.match.number, 1);
    assert.equal(guest.state.room.players[0].wantsRematch, true);
    guest.say({ type: 'rematch', matchId: first });
    await until(() => guest.state.room.match.number === 2);
    assert.equal(guest.state.view!.mao, 1 - mao);
    await playOut([host, guest]);
    assert.equal(host.state.room.match.status, 'finished');
});

test('restart: another process takes the match back from the database, with the clocks', async () => {
    const portal = new MemoryPortal();
    const first = makeHub(portal);
    const { id, clients } = await startMatch(portal, first.hub);
    for (let i = 0; i < 7; i += 1) await step(clients);
    clients[0].leave();
    const view = clients[1].state.view;
    const left = clients[1].state.room.players[0].returnBy!;
    first.store.alive = Date.now();
    first.store.owners.clear(); // the lock of the dead process expired

    const second = makeHub(portal, { store: new MemoryStore('b', first.store) });
    await sleep(40);
    await second.hub.start();
    assert.equal(second.hub.playing, 1);
    const room = (await second.hub.open(id))!;
    const guest = new Client(room, 1);
    assert.deepEqual(guest.state.view, view);
    const now = guest.state.room.players[0].returnBy!;
    assert.ok(now >= left && now < left + 400, 'keeps the time that was left, plus the stop');
    const host = new Client(room, 0);
    await playOut([host, guest]);
    assert.equal(host.state.room.match.status, 'finished');
    await second.hub.stop();
});

test('two servers with the same match: the second is refused, and the database stops a write out of order', async () => {
    const portal = new MemoryPortal();
    const store = new MemoryStore('a');
    const one = makeHub(portal, { store });
    const { id, clients } = await startMatch(portal, one.hub);
    const rival = new MemoryStore('b', store);
    const two = makeHub(portal, { store: rival });
    await assert.rejects(two.hub.open(id));

    rival.ok = false; // without Redis the lock is blind
    const copy = (await two.hub.open(id))!;
    const twins = [new Client(copy, 0), new Client(copy, 1)];
    await step(twins);
    acting(clients).act({ type: 'passo' });
    await until(() => clients[0].state.seq === 1);
    assert.equal(clients.flatMap(client => client.results).at(-1)!.reason, 'stale');
    assert.equal(portal.rooms.get(id)!.match.entries.length, 1);
    assert.deepEqual(clients[0].state.view, twins[0].state.view);
});

test('closed from the portal: both are told and sent away; a late action is refused', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const { id, clients } = await startMatch(portal, hub);
    const data = portal.rooms.get(id)!;
    Object.assign(data, { closed: true, match: { ...data.match, status: 'cancelled', end_reason: 'admin' } });
    acting(clients).act({ type: 'passo' }); // the notice was lost: the store refuses it
    await until(() => clients.every(client => client.closedWith === CLOSE.closed));
    assert.equal(clients[0].state.room.match.endReason, 'admin');
    assert.equal(data.match.entries.length, 0);
});

test('losing Redis does not stop a match nor lose an action', async () => {
    const portal = new MemoryPortal();
    const { hub, store } = makeHub(portal);
    const { id, clients } = await startMatch(portal, hub);
    await step(clients);
    store.ok = false;
    store.sessions.clear();
    store.clocks.clear();
    store.owners.clear();
    await step(clients);
    store.ok = true;
    await playOut(clients);
    assert.deepEqual(replayed(portal, id).result?.score, clients[0].state.room.match.score);
});

test('rooms are isolated, expressions are fixed and limited', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const one = await startMatch(portal, hub);
    const two = await startMatch(portal, hub);
    const quiet = two.clients[0].messages.length;
    one.clients[0].say({ type: 'expression', id: 'masBah' });
    one.clients[0].say({ type: 'expression', id: 'buenas' });
    await step(one.clients);
    assert.equal(one.clients[1].messages.filter(message => message.type === 'expression').length, 1);
    assert.equal(two.clients[0].messages.length, quiet);
    assert.equal(two.clients[0].state.seq, 0);
});
