import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE } from '../../packages/games-core/transports/protocol.ts';
import { OnlineRoom, TicketRefused } from '../../resources/js/lib/games/online-room.ts';
import { personRival, describeEvent } from '../../resources/js/lib/truco/text.ts';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const state = (seq = 0, match = 'm1') => ({
    type: 'state', now: Date.now() + 60_000,
    room: { match: { id: match, number: 1, status: 'playing', endReason: null, winner: null, score: null }, players: [], clock: null, paused: false },
    table: { seq, view: { seq }, events: [] },
});

/** A room whose sockets are controlled by the test. */
function setup(ticket = async () => ({ ticket: 't'.repeat(64), url: 'ws://x/mesa' })) {
    const sockets = [];
    let tickets = 0;
    let serverDown = false;
    const room = new OnlineRoom({
        seat: 0, firstDelay: 5, ticket: () => { tickets += 1; return ticket(); },
        socket: () => {
            const socket = { readyState: 0, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close() { this.readyState = 3; }, onopen: null, onmessage: null, onclose: null };
            sockets.push(socket);
            queueMicrotask(() => {
                if (serverDown) return socket.onclose?.({ code: 1006 });
                socket.readyState = 1;
                socket.onopen?.();
            });
            return socket;
        },
    });
    const say = message => sockets.at(-1).onmessage({ data: JSON.stringify(message) });
    const cut = code => sockets.at(-1).onclose({ code });
    return { room, sockets, say, cut, stopServer(value) { serverDown = value; }, get tickets() { return tickets; } };
}

test('online room: an action only counts after the server confirms, one at a time', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    assert.equal(t.sockets[0].sent[0].ticket.length, 64);
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(3));
    assert.ok(t.room.getState().offset > 59_000);
    t.room.send({ type: 'passo' });
    t.room.send({ type: 'passo' });
    const actions = t.sockets[0].sent.filter(message => message.type === 'action');
    assert.equal(actions.length, 1);
    assert.match(actions[0].actionId, /^[0-9a-f]{32}$/);
    assert.equal(actions[0].expectedSeq, 3);
    assert.deepEqual([t.room.getState().pending, t.room.getState().seq], [{ type: 'passo' }, 3]);
    t.say({ type: 'result', actionId: actions[0].actionId, status: 'accepted', seq: 4 });
    t.room.send({ type: 'passo' });
    assert.equal(t.sockets[0].sent.filter(message => message.type === 'action').length, 1, 'the old table is not playable');
    t.say(state(4));
    assert.deepEqual([t.room.getState().pending, t.room.view().seq], [null, 4]);
    t.room.dispose();
});

test('online room: after a drop it resumes and repeats the unanswered action with the same id', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(1));
    t.room.send({ type: 'passo' });
    const id = t.sockets[0].sent.at(-1).actionId;
    t.cut(1006);
    assert.equal(t.room.getState().connection, 'reconnecting');
    await sleep(40);
    assert.equal(t.sockets.length, 2);
    assert.equal(t.sockets[1].sent[0].resume, 'r'.repeat(64));
    assert.equal(t.tickets, 1);
    t.say({ type: 'welcome', seat: 0, resume: 's'.repeat(64) });
    t.say(state(2));
    assert.equal(t.sockets[1].sent.at(-1).actionId, id);
    t.say({ type: 'result', actionId: id, status: 'duplicate', seq: 2 });
    assert.equal(t.room.getState().pending, null);
    t.room.dispose();
});

test('online room: attempts against a stopped server keep the session key and ask the portal for nothing', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(1));
    t.stopServer(true);
    t.cut(1006);
    await sleep(60);
    assert.ok(t.sockets.length >= 4);
    assert.equal(t.tickets, 1);
    t.stopServer(false);
    await sleep(250);
    assert.equal(t.sockets.at(-1).sent[0].resume, 'r'.repeat(64));
    t.say({ type: 'welcome', seat: 0, resume: 's'.repeat(64) });
    t.say(state(1));
    assert.deepEqual([t.room.getState().connection, t.tickets], ['online', 1]);
    t.room.dispose();
});

test('online room: while the connection is lost it counts the attempts, and tells when it is back', async () => {
    let offline = false;
    const t = setup(async () => { if (offline) throw new Error('offline'); return { ticket: 't'.repeat(64), url: 'ws://x/mesa' }; });
    t.room.start();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: null, reconnectMs: 120_000 });
    t.say(state(1));
    assert.deepEqual([t.room.getState().lost, t.room.getState().restoredAt, t.room.getState().reconnectMs], [null, null, 120_000]);
    offline = true;
    const before = Date.now();
    t.cut(1006);
    await sleep(40);
    const { lost, connection } = t.room.getState();
    assert.equal(connection, 'reconnecting');
    assert.ok(lost.attempts >= 2);
    assert.ok(lost.since >= before && lost.since < before + 20, 'the start of the loss does not move');
    offline = false;
    t.room.connect();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: null, reconnectMs: 120_000 });
    t.say(state(1));
    assert.equal(t.room.getState().lost, null);
    assert.ok(t.room.getState().restoredAt >= before);
    t.room.dispose();
});

test('online room: a lost session asks for a new ticket; another match drops the pending action', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(1));
    t.room.send({ type: 'passo' });
    t.cut(1006);
    await sleep(40);
    t.cut(4003);
    await sleep(40);
    assert.equal(t.tickets, 2);
    t.say({ type: 'welcome', seat: 0, resume: null });
    t.say(state(0, 'm2'));
    assert.equal(t.room.getState().pending, null);
    assert.ok(!t.sockets.at(-1).sent.some(message => message.type === 'action'));
    t.room.dispose();
});

test('online room: does not insist when replaced, closed or refused', async () => {
    for (const [code, expected] of [[4001, 'replaced'], [4010, 'closed']]) {
        const t = setup();
        t.room.start();
        await sleep(5);
        t.say(state());
        t.cut(code);
        await sleep(30);
        assert.deepEqual([t.room.getState().connection, t.sockets.length], [expected, 1]);
        t.room.dispose();
    }
    const refused = setup(async () => { throw new TicketRefused(); });
    refused.room.start();
    await sleep(30);
    assert.deepEqual([refused.room.getState().connection, refused.sockets.length], ['refused', 0]);
    const away = setup(async () => { throw new Error('HTTP 500'); });
    away.room.start();
    await sleep(60);
    assert.ok(away.tickets > 1);
    away.room.dispose();
});

test('truco text: the rival is called by the nickname', () => {
    const rival = personRival('tchê_bueno');
    assert.equal(describeEvent({ type: 'match', winner: 1 }, 0, rival), 'Tchê_bueno venceu a partida.');
    assert.equal(describeEvent({ type: 'match', winner: 1 }, 0), 'O computador venceu a partida.');
});

test('online room: a freed seat ends here, without trying to come back', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    t.say(state());
    t.cut(CLOSE.released);
    await sleep(20);
    assert.deepEqual([t.room.getState().connection, t.room.getState().room, t.sockets.length], ['released', null, 1]);
    t.room.dispose();
});

test('online room: when the network goes, it is shown at once, and the action waiting is repeated on the way back', async () => {
    const t = setup();
    t.room.start();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(1));
    t.room.send({ type: 'passo' });
    const id = t.sockets[0].sent.at(-1).actionId;
    t.stopServer(true);
    t.room.networkLost();
    assert.equal(t.room.getState().connection, 'reconnecting');
    assert.equal(t.room.getState().lost.attempts, 1);
    t.room.networkLost();
    assert.equal(t.room.getState().lost.attempts, 1, 'a second warning changes nothing');
    await sleep(30);
    t.stopServer(false);
    t.room.connect();
    await sleep(5);
    t.say({ type: 'welcome', seat: 0, resume: 's'.repeat(64) });
    t.say(state(1));
    assert.equal(t.sockets.at(-1).sent.at(-1).actionId, id);
    assert.deepEqual([t.room.getState().connection, t.tickets], ['online', 1]);
    t.room.dispose();
});

test('online room: with an action waiting, silence is noticed soon after one heartbeat', async context => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup();
    t.room.start();
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    t.say({ type: 'welcome', seat: 0, resume: 'r'.repeat(64) });
    t.say(state(1));
    context.mock.timers.tick(20_000);
    assert.equal(t.room.getState().connection, 'online');
    t.room.send({ type: 'passo' });
    context.mock.timers.tick(11_000);
    assert.equal(t.room.getState().connection, 'online');
    context.mock.timers.tick(1500);
    assert.equal(t.room.getState().connection, 'reconnecting');
    t.room.dispose();
});
