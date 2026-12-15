/* Tables of a championship: the bracket belongs to Laravel, and the room only shows it and asks for the next game. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Client, makeHub, makeLobby, MemoryPortal, playOut, until, Viewer } from './support.ts';

const series = (wins = [0, 0], more = {}) => ({ title: 'Copa', best_of: 3, wins, over: false, suspended: false, deadline: 1000, ...more });

function table(portal: MemoryPortal, format: 'individual' | 'duplas' = 'individual') {
    const id = portal.addRoom(format === 'duplas' ? 4 : 2, { target: 12, flor: true }, 'tournament', format);
    portal.rooms.get(id)!.series = series();
    return id;
}

test('a table of a championship never appears in the hall', async () => {
    const portal = new MemoryPortal();
    const made = makeHub(portal);
    const lobby = makeLobby(portal, made);
    lobby.start();
    const id = table(portal);
    // The hall shows a table only while its host is there.
    new Client((await made.hub.open(portal.addRoom(1, undefined, 'public')))!, 0);
    new Client((await made.hub.open(id))!, 0);
    const viewer = new Viewer();
    lobby.enter(viewer, null);
    await until(() => viewer.messages.length > 0 && viewer.last.tables.length > 0);
    assert.equal(viewer.last.tables.length, 1);
    assert.ok(!JSON.stringify(viewer.messages).includes(id));
    lobby.stop();
});

test('the next game starts when everybody agrees, and who agreed is known to the portal', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const id = table(portal);
    const room = (await hub.open(id))!;
    const clients = [new Client(room, 0), new Client(room, 1)];
    clients[0].ready();
    assert.deepEqual(hub.agreed, { [id]: [0] });
    assert.equal(clients[0].state.room.series?.readyBy, 1000);
    clients[1].ready();
    await until(() => clients[0].state.room.match.status === 'playing');
    assert.deepEqual(hub.agreed, {});
    assert.equal(clients[0].state.room.series?.readyBy, null);
    const first = portal.rooms.get(id)!.match.first_seat!;
    await playOut(clients);

    portal.rooms.get(id)!.series = series([1, 0], { deadline: 2000 });
    hub.refresh([id]);
    await until(() => clients[1].state.room.series?.wins[0] === 1);
    assert.equal(clients[1].state.room.series?.readyBy, 2000);
    const ended = clients[0].state.room.match.id;
    clients[1].say({ type: 'rematch', matchId: ended });
    assert.deepEqual(hub.agreed, { [id]: [1] });
    clients[0].say({ type: 'rematch', matchId: ended });
    await until(() => clients[0].state.room.match.number === 2 && clients[0].state.room.match.status === 'playing');
    assert.equal(portal.rooms.get(id)!.match.first_seat, (first + 1) % 2);
});

test('leaving takes the agreement back; a suspended championship refuses the next game', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const id = table(portal, 'duplas');
    const room = (await hub.open(id))!;
    const clients = [0, 1, 2, 3].map(seat => new Client(room, seat));
    clients.slice(0, 3).forEach(client => client.ready());
    clients[2].leave();
    assert.deepEqual(hub.agreed, { [id]: [0, 1] });
    portal.startProblem = 'suspended';
    const back = new Client(room, 2);
    back.ready();
    clients[3].ready();
    await until(() => back.messages.some(message => message.type === 'notice' && message.code === 'suspended'));
    assert.deepEqual(hub.agreed, {});
});

test('a table closed by the portal sends everybody away', async () => {
    const portal = new MemoryPortal();
    const { hub } = makeHub(portal);
    const id = table(portal);
    const client = new Client((await hub.open(id))!, 0);
    Object.assign(portal.rooms.get(id)!, { closed: true, series: null });
    hub.refresh([id]);
    await until(() => client.closedWith !== null);
    assert.equal(client.state.room.series, null);
});
