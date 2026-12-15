import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE } from '../../packages/games-core/transports/protocol.ts';
import { LobbyClosed, LobbyFeed, since } from '../../resources/js/lib/games/lobby-feed.ts';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hall = (change = {}) => ({ type: 'lobby', now: Date.now() + 60_000, open: true, stale: false, players: 1, playing: 0, tables: [], ...change });

function setup(access = async () => ({ url: 'ws://x/mesa', pass: 'p', expiresIn: 600 })) {
    const sockets = [];
    let asked = 0;
    const feed = new LobbyFeed({
        firstDelay: 5, access: () => { asked += 1; return access(asked); },
        socket: () => {
            const socket = { readyState: 0, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close() { this.readyState = 3; }, onopen: null, onmessage: null, onclose: null };
            sockets.push(socket);
            queueMicrotask(() => { socket.readyState = 1; socket.onopen?.(); });
            return socket;
        },
    });
    return { feed, sockets, say: message => sockets.at(-1).onmessage({ data: JSON.stringify(message) }), cut: code => sockets.at(-1).onclose({ code }), get asked() { return asked; } };
}

test('hall: the first message asks for the list, and each list replaces the one before', async () => {
    const t = setup();
    t.feed.start();
    await sleep(2);
    assert.deepEqual(t.sockets[0].sent, [{ type: 'lobby', version: 1, pass: 'p' }]);
    assert.deepEqual([t.feed.getState().connection, t.feed.getState().hall], ['connecting', null]);
    t.say(hall({ tables: [{ room: 'a' }, { room: 'b' }] }));
    t.say(hall({ tables: [{ room: 'b' }] }));
    const state = t.feed.getState();
    assert.deepEqual([state.connection, state.hall.tables], ['online', [{ room: 'b' }]]);
    assert.ok(Math.abs(state.offset - 60_000) < 100);
    t.feed.dispose();
});

test('hall: it reconnects alone with the same pass and keeps the last list on the screen', async () => {
    const t = setup();
    t.feed.start();
    await sleep(2);
    t.say(hall({ players: 7 }));
    t.cut(1006);
    assert.deepEqual([t.feed.getState().connection, t.feed.getState().hall.players], ['reconnecting', 7]);
    await sleep(15);
    assert.deepEqual([t.sockets.length, t.asked], [2, 1]);
    t.say(hall({ players: 3 }));
    assert.deepEqual([t.feed.getState().connection, t.feed.getState().hall.players, t.feed.getState().attempts], ['online', 3, 0]);
    // A refused pass is thrown away.
    t.cut(CLOSE.unauthorized);
    await sleep(15);
    assert.deepEqual([t.sockets.length, t.asked], [3, 2]);
    t.feed.dispose();
});

test('hall: an old pass is renewed; a closed hall stops; a failure counts the attempts', async () => {
    const old = setup(async () => ({ url: 'ws://x', pass: null, expiresIn: 10 }));
    old.feed.start();
    await sleep(2);
    old.cut(1006);
    await sleep(15);
    assert.equal(old.asked, 2);
    old.feed.dispose();

    const closed = setup(async () => { throw new LobbyClosed(); });
    closed.feed.start();
    await sleep(20);
    assert.deepEqual([closed.feed.getState().connection, closed.asked], ['closed', 1]);

    const failing = setup(async () => { throw new Error('HTTP 500'); });
    failing.feed.start();
    await sleep(60);
    assert.ok(failing.feed.getState().attempts >= 3);
    const { asked } = failing;
    failing.feed.dispose();
    await sleep(40);
    assert.equal(failing.asked, asked, 'nothing more after the page is closed');
});

test('hall: coming back to the page does not open a second connection', async () => {
    const t = setup();
    t.feed.start();
    await sleep(2);
    t.say(hall());
    t.feed.connect();
    assert.equal(t.sockets.length, 1);
    t.sockets[0].readyState = 3;
    t.feed.connect();
    await sleep(2);
    assert.equal(t.sockets.length, 2);
    t.feed.dispose();
});

test('hall: how long ago', () => {
    assert.deepEqual([0, 59_000, 60_000, 3_599_000, 7_200_000, -5000].map(ms => since(0, ms)), ['agora', 'agora', 'há 1 min', 'há 59 min', 'há 2 h', 'agora']);
});
