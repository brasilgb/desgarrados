/* Tables of four: what changes in the room and in the hall when the seats are not the teams. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GameTable } from '../../../packages/games-core/core/table.ts';
import { trucoGaucho } from '../../../packages/games-core/games/truco-gaucho/module.ts';
import type { TrucoAction, TrucoEvent } from '../../../packages/games-core/games/truco-gaucho/types.ts';
import { CLOSE } from '../../../packages/games-core/transports/protocol.ts';
import type { LobbyTimes } from '../src/lobby.ts';
import type { RoomTimes } from '../src/room.ts';
import { acting, Client, makeHub, makeLobby, MemoryPortal, playOut, sleep, startMatch, step, until, Viewer } from './support.ts';

const CONFIG = { target: 12, flor: true };

async function match(times: Partial<RoomTimes> = {}, config = { target: 12, flor: false }) {
    const portal = new MemoryPortal();
    const made = makeHub(portal, { times });
    return { portal, ...made, ...await startMatch(portal, made.hub, config, 'duplas') };
}

/** Walks until a bet waits for both partners of a team. */
async function untilBet(clients: readonly Client[]) {
    for (;;) {
        const turn = acting(clients);
        const { seq } = turn.state;
        const { legal, phase } = turn.state.view!;
        if (phase === 'responding') return clients.filter(client => client.myTurn);
        const type = ['truco', 'passo', 'play', 'nextHand'].find(item => legal.some(action => action.type === item));
        turn.act(legal.find(action => action.type === type));
        await until(() => clients.every(client => client.state.seq > seq));
    }
}

test('pairs: whole matches with hidden cards, the same end for the four and a record that rebuilds it', async () => {
    for (const flor of [true, false]) {
        const { portal, id, clients } = await match({}, { target: 12, flor });
        while (clients[0].state.room.match.status === 'playing') {
            const tricks = clients[0].state.view!.tricks.flat();
            for (const me of clients) for (const other of clients) if (me !== other) {
                const last = JSON.stringify(me.messages.at(-1));
                for (const card of other.state.view!.myCards) if (!tricks.includes(card)) assert.ok(!last.includes(`"${card}"`), `${me.seat} sees ${card} of ${other.seat}`);
            }
            await step(clients);
        }
        const { match: end } = clients[0].state.room;
        for (const client of clients) assert.deepEqual(client.state.room.match, end);
        assert.deepEqual([end.status, end.score!.length, end.score![end.winner!]], ['finished', 2, 12]);
        const stored = portal.rooms.get(id)!.match;
        const copy = GameTable.replay(trucoGaucho, {
            recordVersion: 1, game: 'truco-gaucho', moduleVersion: stored.module_version!, rules: { id: 'truco-gaucho-2x2', version: '2024.1' }, config: { target: 12, flor }, format: 'duplas', firstSeat: stored.first_seat!, seed: stored.seed!,
            entries: stored.entries.map(entry => ({ seq: entry.seq, seat: entry.seat, actionId: entry.action_id, action: entry.action as TrucoAction, events: entry.events as TrucoEvent[] })),
        });
        assert.deepEqual(copy.result?.score, end.score);
    }
});

test('pairs: starts only with the four seats taken and the four ready', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const id = portal.addRoom(3, CONFIG, 'private', 'duplas');
    const room = (await hub.open(id))!;
    const clients = [0, 1, 2].map(seat => new Client(room, seat));
    clients.forEach(client => client.ready());
    await room.settled();
    assert.equal(clients[0].state.room.match.status, 'waiting');
    portal.sit(id, 'quarta', 3);
    room.refresh();
    await room.settled();
    const last = new Client(room, 3);
    last.ready();
    await until(() => last.state.room.match.status === 'playing');
});

test('pairs: partners answering at the same time with opposite answers count once', async () => {
    for (let round = 0; round < 10; round += 1) {
        const { portal, id, room, clients } = await match();
        const pair = await untilBet(clients);
        assert.equal(pair.length, 2);
        assert.equal(pair[0].seat % 2, pair[1].seat % 2);
        assert.equal(pair[0].state.room.clock!.kind, 'turn');
        const before = portal.rooms.get(id)!.match.entries.length;
        const [first, second] = round % 2 ? pair : [...pair].reverse();
        first.act({ type: 'quero' });
        second.act({ type: 'naoQuero' });
        await room.settled();
        assert.equal(portal.rooms.get(id)!.match.entries.length, before + 1);
        assert.deepEqual([first.results.at(-1)!.status, second.results.at(-1)!.status, second.results.at(-1)!.reason], ['accepted', 'rejected', 'stale']);
        assert.equal(clients[0].state.view!.trucoLevel, 1);
        // Who asked, and the partner, never answer.
        assert.ok(clients.filter(client => !pair.includes(client)).every(client => client.results.every(result => result.status !== 'rejected')));
    }
});

test('pairs: one who leaves or gives up takes the team along, whoever the partner is', async () => {
    for (const seat of [0, 1, 2, 3]) {
        const { portal, id, clients } = await match();
        clients[seat].say({ type: 'forfeit', matchId: clients[0].state.room.match.id });
        await until(() => clients.every(client => client.state.room.match.status === 'abandoned'));
        const { match: end } = portal.rooms.get(id)!;
        assert.deepEqual([end.end_reason, end.winner, end.left], ['forfeit', 1 - seat % 2, seat]);
    }
    const { clients } = await match({ reconnectMs: 100 });
    clients[2].leave();
    await until(() => clients[0].state.room.match.status === 'abandoned');
    const { endReason, winner, left } = clients[0].state.room.match;
    assert.deepEqual([endReason, winner, left], ['disconnected', 1, 2]);
});

test('pairs: with nobody of the other team there, nobody wins', async () => {
    const { portal, id, clients } = await match({ reconnectMs: 100 });
    clients.slice(1).forEach(client => client.leave());
    await until(() => portal.rooms.get(id)!.match.status === 'abandoned');
    // Seat 1 or 3 goes first or seat 2 does: 2 has the present partner, so the others are the ones without anybody.
    const { end_reason, winner } = portal.rooms.get(id)!.match;
    assert.ok((end_reason === 'both_absent' && winner === null) || (end_reason === 'disconnected' && winner === 0), JSON.stringify([end_reason, winner]));
});

test('pairs: the four come back, each one to the own cards', async () => {
    const { room, clients } = await match();
    for (let i = 0; i < 6; i += 1) await step(clients);
    const before = clients.map(client => client.state.view!);
    clients.forEach(client => client.leave());
    const back = clients.map((_, seat) => new Client(room, seat));
    assert.deepEqual(back.map(client => client.state.view), before);
    await playOut(back);
    assert.equal(back[3].state.room.match.status, 'finished');
});

test('pairs: silence of both partners refuses once and then costs the match', async () => {
    const { portal, id, clients } = await match({ actionMs: 80, betweenMs: 40 });
    const pair = await untilBet(clients);
    const { seq } = clients[0].state;
    await until(() => clients[0].state.seq > seq);
    const entry = portal.rooms.get(id)!.match.entries.at(-1)!;
    assert.deepEqual([entry.automatic, entry.action.type, pair.some(client => client.seat === entry.seat)], [true, 'naoQuero', true]);
    await until(() => portal.rooms.get(id)!.match.status === 'abandoned');
    assert.equal(portal.rooms.get(id)!.match.end_reason, 'inactivity');
});

test('pairs: the rematch needs the four and gives the first hand to the next seat', async () => {
    const { portal, id, clients, room } = await match();
    const first = clients[0].state.view!.mao;
    const matchId = clients[0].state.room.match.id;
    clients[3].say({ type: 'forfeit', matchId });
    await until(() => clients[0].state.room.match.status === 'abandoned');
    clients.slice(0, 3).forEach(client => client.say({ type: 'rematch', matchId }));
    await room.settled();
    assert.equal(portal.rooms.get(id)!.match.number, 1);
    clients[3].say({ type: 'rematch', matchId });
    await until(() => clients[0].state.room.match.status === 'playing');
    assert.equal(clients[0].state.view!.mao, (first + 1) % 4);
    await playOut(clients);
});

test('pairs: changing places before the match moves the person, and everybody confirms again', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const id = portal.addRoom(3, CONFIG, 'private', 'duplas');
    const room = (await hub.open(id))!;
    const clients = [0, 1, 2].map(seat => new Client(room, seat));
    clients.forEach(client => client.ready());
    await room.settled();
    portal.rooms.get(id)!.players.find(player => player.seat === 1)!.seat = 3;
    room.refresh();
    await room.settled();
    assert.equal(clients[1].place, 3);
    assert.equal(clients[1].closedWith, null);
    assert.deepEqual(clients[0].state.room.players.map(player => [player.seat, player.nickname, player.online, player.ready]), [[0, 'dono', true, false], [2, 'parceiro', true, false], [3, 'visita', true, false]]);

    // A start agreed by people who are no longer in those places is refused and read again.
    portal.sit(id, 'nova', 1);
    room.refresh();
    await room.settled();
    const last = new Client(room, 1);
    const players = portal.rooms.get(id)!.players;
    const [one, three] = [1, 3].map(seat => players.find(player => player.seat === seat)!);
    one.seat = 3;
    three.seat = 1;
    [...clients, last].forEach(client => client.ready());
    await until(() => last.place === 3);
    assert.equal(last.state.room.match.status, 'waiting');
    [...clients, last].forEach(client => client.ready());
    await until(() => last.state.room.match.status === 'playing');
});

/* ---------- Hall ---------- */

function hall(times: Partial<LobbyTimes> = {}) {
    const portal = new MemoryPortal();
    const made = makeHub(portal);
    const lobby = makeLobby(portal, made, times);
    lobby.start();
    const viewer = new Viewer();
    lobby.enter(viewer, null);
    const table = async () => {
        const id = portal.addRoom(1, CONFIG, 'public', 'duplas');
        lobby.changed(true);
        const room = (await made.hub.open(id))!;
        return { id, room, host: new Client(room, 0) };
    };
    const sit = async (id: string, key: string, seat: number, page = true) => {
        portal.sit(id, key, seat);
        made.hub.refresh([id]);
        lobby.changed(true);
        await until(() => made.hub.peek(id)!.has(seat, key));
        return page ? new Client(made.hub.peek(id)!, seat) : null;
    };
    return { portal, ...made, lobby, viewer, table, sit };
}

test('hall of pairs: the table counts its places, and the time to get ready starts with the fourth person', async () => {
    const t = hall();
    const { id, host } = await t.table();
    const shown = () => { const table = t.viewer.last?.tables[0]; return table && [table.format, table.status, table.taken, table.seats]; };
    await until(() => shown()?.[2] === 1);
    const others = [await t.sit(id, 'a', 2), await t.sit(id, 'b', 1)];
    await until(() => shown()?.[2] === 3);
    assert.deepEqual(shown(), ['duplas', 'waiting', 3, 4]);
    assert.equal(host.state.room.readyBy, null);
    others.push(await t.sit(id, 'c', 3));
    await until(() => typeof host.state.room.readyBy === 'number');
    await until(() => shown()![1] === 'starting');
    [host, ...others].forEach(client => client!.ready());
    await until(() => shown()![1] === 'playing');
    assert.equal(t.viewer.last.players, 4);
    await t.lobby.stop();
});

test('hall of pairs: only who did not get ready leaves', async () => {
    const t = hall({ readyMs: 100 });
    const { id, host } = await t.table();
    const a = await t.sit(id, 'a', 1);
    const b = await t.sit(id, 'b', 2);
    const c = await t.sit(id, 'c', 3);
    [host, a!, c!].forEach(client => client.ready());
    await until(() => b!.closedWith === CLOSE.released);
    assert.deepEqual(t.portal.cleared, [[id, 'b']]);
    assert.deepEqual([host.closedWith, a!.closedWith, c!.closedWith], [null, null, null]);
    await until(() => t.viewer.last.tables[0].status === 'waiting');
    await t.lobby.stop();
});

test('hall of pairs: while places are free, who goes away gives the seat back after the usual time', async () => {
    const t = hall({ reconnectMs: 100, readyMs: 60 });
    const { id, host } = await t.table();
    const stays = await t.sit(id, 'fica', 1);
    const goes = await t.sit(id, 'sai', 2);
    await t.sit(id, 'nunca', 3, false);
    // With the table full, the one who never opened the page leaves when the time to get ready ends.
    await until(() => t.portal.cleared.length === 1);
    assert.deepEqual(t.portal.cleared, [[id, 'nunca']]);
    await sleep(150);
    assert.equal(t.portal.cleared.length, 1, 'who is here waits for as long as it takes');
    goes!.leave();
    await until(() => t.portal.cleared.length === 2);
    assert.deepEqual(t.portal.cleared[1], [id, 'sai']);
    assert.deepEqual([host.closedWith, stays!.closedWith], [null, null]);
    await t.lobby.stop();
});
