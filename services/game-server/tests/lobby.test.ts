/* The hall over rooms in memory: what is shown, who counts as present and what happens to abandoned tables. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE } from '../../../packages/games-core/transports/protocol.ts';
import type { LobbyTimes } from '../src/lobby.ts';
import type { RoomTimes } from '../src/room.ts';
import { Client, makeHub, makeLobby, MemoryPortal, MemoryStore, playOut, sleep, until, Viewer } from './support.ts';

const CONFIG = { target: 12, flor: true };

function setup(times: Partial<LobbyTimes> = {}, store = new MemoryStore(), rooms: Partial<RoomTimes> = {}) {
    const portal = new MemoryPortal();
    const made = makeHub(portal, { store, times: rooms });
    const lobby = makeLobby(portal, made, times);
    lobby.start();
    const viewer = new Viewer();
    lobby.enter(viewer, null);
    const table = async (players = 1) => {
        const id = portal.addRoom(players, CONFIG, 'public');
        lobby.changed(true);
        const room = (await made.hub.open(id))!;
        return { id, room, host: new Client(room, 0) };
    };
    /** What Laravel does when someone takes the free seat. */
    const sit = async (id: string, key: string) => {
        portal.sit(id, key);
        made.hub.refresh([id]);
        lobby.changed(true);
        await until(() => made.hub.peek(id)!.has(1, key));
        return new Client(made.hub.peek(id)!, 1);
    };
    return { portal, ...made, lobby, viewer, table, sit };
}

test('hall: a table goes from waiting to starting, playing and ended, without showing who is inside', async () => {
    const t = setup();
    const { id, host } = await t.table();
    await until(() => t.viewer.last?.tables[0]?.status === 'waiting');
    assert.deepEqual(t.lobby.openTables(), [id]);

    const visitor = await t.sit(id, 'segredo');
    await until(() => t.viewer.last.tables[0].status === 'starting');
    assert.deepEqual(t.lobby.openTables(), []);
    assert.ok(host.state.room.public && typeof host.state.room.readyBy === 'number');
    host.ready();
    visitor.ready();
    await until(() => t.viewer.last.tables[0].status === 'playing');
    assert.deepEqual([t.viewer.last.playing, t.viewer.last.players, host.state.room.readyBy], [1, 2, null]);
    await playOut([host, visitor]);
    await until(() => t.viewer.last.tables[0].status === 'ended');
    assert.ok(!JSON.stringify(t.viewer.messages).includes('segredo'));
    await t.lobby.stop();
});

test('hall: private tables change nothing in it', async () => {
    const t = setup({ tickMs: 100_000 });
    await until(() => t.viewer.messages.length === 1);
    const { listings } = t.portal;
    const id = t.portal.addRoom(2);
    const room = (await t.hub.open(id))!;
    const clients = [new Client(room, 0), new Client(room, 1)];
    clients.forEach(client => client.ready());
    await until(() => clients.every(client => client.state.room.match.status === 'playing'));
    await playOut(clients);
    await sleep(30);
    assert.deepEqual([t.portal.listings, t.viewer.messages.length, t.viewer.last.players], [listings, 1, 0]);
    assert.equal(clients[0].state.room.readyBy, null);
    await t.lobby.stop();
});

test('hall: many changes become one question to the portal and one message', async () => {
    const t = setup({ gapMs: 60, tickMs: 100_000 });
    await until(() => t.viewer.messages.length === 1);
    const { listings } = t.portal;
    const others = Array.from({ length: 50 }, () => new Viewer());
    others.forEach((viewer, i) => t.lobby.enter(viewer, `p${i}`));
    for (let i = 0; i < 20; i += 1) t.lobby.changed(true);
    await until(() => t.viewer.last.players === 50);
    await sleep(80);
    assert.ok(t.portal.listings - listings <= 2, String(t.portal.listings - listings));
    assert.ok(t.viewer.messages.length <= 3);
    assert.ok(others.every(viewer => viewer.last.players === 50));
    await t.lobby.stop();
});

test('presence: it expires alone when the service dies, and works without Redis', async () => {
    const store = new MemoryStore();
    const dead = setup({}, store);
    dead.lobby.enter(new Viewer(), 'fantasma');
    await until(() => store.present.has('fantasma'));
    const left = store.present.get('fantasma')! - Date.now();
    assert.ok(left > 30_000 && left <= 45_000, String(left));
    // Another service, later: the one who stopped being confirmed no longer counts.
    store.present.set('fantasma', Date.now() - 1);
    const alive = setup({}, new MemoryStore('b', store));
    alive.lobby.enter(new Viewer(), 'real');
    await until(() => alive.viewer.last?.players === 1);

    store.ok = false;
    const alone = new MemoryStore('c');
    alone.ok = false;
    const noRedis = setup({}, alone);
    noRedis.lobby.enter(new Viewer(), 'a');
    noRedis.lobby.enter(new Viewer(), 'b');
    await until(() => noRedis.viewer.last?.players === 2);
    await Promise.all([dead, alive, noRedis].map(item => item.lobby.stop()));
});

test('hall: a host who leaves keeps the table for a while, and then it ends', async () => {
    const t = setup({ reconnectMs: 120 });
    const { id, host, room } = await t.table();
    await until(() => t.viewer.last?.tables.length === 1);
    host.leave();
    await sleep(40);
    const back = new Client(room, 0);
    await sleep(120);
    assert.deepEqual(t.portal.cleared, [], 'came back in time');
    back.leave();
    await until(() => t.portal.cleared.length === 1);
    assert.deepEqual(t.portal.cleared, [[id, null]]);
    await until(() => t.viewer.last.tables.every(table => table.status === 'ended'));
    await t.lobby.stop();
});

test('hall: after a restart, tables whose host never comes back are not shown and end', async () => {
    const t = setup({ reconnectMs: 80 });
    const id = t.portal.addRoom(1, CONFIG, 'public');
    t.lobby.changed(true);
    await until(() => t.portal.cleared.length === 1);
    assert.deepEqual(t.portal.cleared[0], [id, null]);
    assert.ok(t.viewer.messages.every(message => message.tables.every(table => table.status !== 'waiting')));
    await t.lobby.stop();
});

test('hall: who does not get ready leaves, and the one who waited keeps the place', async () => {
    const t = setup({ readyMs: 80 });
    const { id, host } = await t.table();
    const slow = await t.sit(id, 'lento');
    host.ready();
    await until(() => slow.closedWith === CLOSE.released);
    assert.deepEqual(t.portal.cleared, [[id, 'lento']]);
    await until(() => host.state.room.players.length === 1);
    assert.deepEqual([host.state.room.players[0].ready, host.state.room.readyBy], [false, null], 'being ready was for who left');
    await until(() => t.viewer.last.tables[0]?.status === 'waiting');

    // Someone who took the seat and never opened the page: not the host's fault.
    t.portal.sit(id, 'sumido');
    t.hub.refresh([id]);
    t.lobby.changed(true);
    await until(() => t.portal.cleared.length === 2);
    assert.deepEqual(t.portal.cleared[1], [id, 'sumido']);

    // The host is the one who is not answering.
    const eager = await t.sit(id, 'ligeiro');
    eager.ready();
    await until(() => t.portal.cleared.length === 3);
    assert.deepEqual(t.portal.cleared[2], [id, null]);
    await until(() => eager.closedWith === CLOSE.closed && host.closedWith === CLOSE.closed);
    await t.lobby.stop();
});

test('hall: a change in the middle of an update is not shown as a failure', async () => {
    const t = setup({ tickMs: 100_000 });
    await until(() => t.viewer.messages.length === 1);
    const ask = t.portal.lobby.bind(t.portal);
    let during = 3;
    t.portal.lobby = async () => {
        const listing = await ask();
        if (during > 0) { during -= 1; t.portal.addRoom(2, CONFIG, 'public'); t.lobby.changed(true); }
        return listing;
    };
    t.lobby.changed(true);
    await until(() => during === 0);
    await sleep(60);
    assert.ok(t.viewer.messages.every(message => !message.stale));
    await t.lobby.stop();
});

test('hall: while the portal is away the list is marked and nobody loses a place', async () => {
    const t = setup({ reconnectMs: 60, readyMs: 60 });
    const { id, host } = await t.table();
    await until(() => t.viewer.last?.tables.length === 1);
    t.portal.down = true;
    t.hub.portalAnswered(false);
    host.leave();
    await until(() => t.viewer.last.stale);
    await sleep(150);
    assert.equal(t.viewer.last.tables.length, 1);
    t.portal.down = false;
    t.hub.portalAnswered(true);
    assert.deepEqual(t.portal.cleared, []);
    const back = new Client(t.hub.peek(id)!, 0);
    t.lobby.changed(true);
    await until(() => !t.viewer.last.stale);
    await sleep(80);
    assert.deepEqual([t.portal.cleared, back.closedWith], [[], null]);
    await t.lobby.stop();
});

test('hall: closing it empties the list at once', async () => {
    const t = setup();
    await t.table();
    await until(() => t.viewer.last?.tables.length === 1);
    t.portal.open = false;
    t.lobby.changed(true);
    await until(() => !t.viewer.last.open);
    assert.deepEqual(t.viewer.last.tables, []);
    await t.lobby.stop();
});

test('rooms: a nickname changed by the administration reaches the table', async () => {
    const t = setup();
    const { id, host } = await t.table();
    t.portal.rooms.get(id)!.players[0].nickname = 'vivente123';
    t.hub.refresh([id]);
    await until(() => host.state.room.players[0].nickname === 'vivente123');
    assert.equal(host.closedWith, null);
    await t.lobby.stop();
});
