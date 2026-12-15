/* The doors of the service: messages, signature, generator, and real sockets against the hub. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { WebSocket } from 'ws';
import { secureRng } from '../../../packages/games-core/core/secure-random.ts';
import { CLOSE, MAX_CLIENT_MESSAGE, PROTOCOL_VERSION, type ServerMessage } from '../../../packages/games-core/transports/protocol.ts';
import { readConfig } from '../src/config.ts';
import { internalServer } from '../src/internal.ts';
import { parseClientMessage } from '../src/messages.ts';
import { opensslRng } from '../src/rng.ts';
import { isSigned, sign } from '../src/signature.ts';
import { Sockets } from '../src/sockets.ts';
import { makeHub, MemoryPortal, until } from './support.ts';

const ORIGIN = 'http://portal.test';

test('generator: OpenSSL and games-core give the same numbers for any seed, stream and block', () => {
    for (let i = 0; i < 50; i += 1) {
        const seed = randomBytes(32).toString('hex');
        const stream = i < 3 ? i : randomBytes(4).readUInt32LE();
        const [a, b] = [secureRng(seed, stream), opensslRng(seed, stream)];
        for (let n = 0; n < 60; n += 1) assert.equal(a(), b());
    }
    assert.throws(() => opensslRng('00', 0));
});

test('messages: only the exact shapes pass', () => {
    const id = crypto.randomUUID();
    const action = { type: 'action', matchId: id, actionId: 'a'.repeat(32), expectedSeq: 3, action: { type: 'play', card: '1-espadas' } };
    assert.deepEqual(parseClientMessage(JSON.stringify(action)), action);
    for (const bad of [
        '', '{', '[]', 'null', '{"type":"nope"}',
        { ...action, seat: 1 }, { ...action, expectedSeq: -1 }, { ...action, expectedSeq: 1.5 }, { ...action, actionId: 'auto-4' }, { ...action, matchId: '1' },
        { ...action, action: { type: 'play', card: { deep: true } } }, { ...action, action: 'passo' },
        { type: 'expression', id: 'texto livre' }, { type: 'expression', id: 'toString' }, { type: 'auth', version: 1, ticket: '../etc' }, { type: 'ready', ready: 'sim' },
    ]) assert.equal(parseClientMessage(typeof bad === 'string' ? bad : JSON.stringify(bad)), null, JSON.stringify(bad));
});

test('signature: matches Laravel and refuses changes and old requests', () => {
    const secret = 's'.repeat(40);
    // Same vector as in tests/Feature/OnlineGamesTest.php.
    assert.equal(sign(secret, '1765800000', 'post', '/internal/jogos/commit', '{"a":1}'), '9219e994b4c48d52a1bdd79cee979393fac760ed91adffdc3d9c7901aafdd0db');
    const now = 1765800000000;
    const headers = { 'x-games-timestamp': '1765800000', 'x-games-signature': sign(secret, '1765800000', 'POST', '/x', 'body') };
    assert.ok(isSigned(secret, headers, 'POST', '/x', 'body', now));
    assert.ok(!isSigned(secret, headers, 'POST', '/x', 'other', now));
    assert.ok(!isSigned(secret, headers, 'GET', '/x', 'body', now));
    assert.ok(!isSigned(secret, headers, 'POST', '/x', 'body', now + 61_000));
    assert.ok(!isSigned(secret, {}, 'POST', '/x', 'body', now));
});

test('configuration: a weak secret stops the service without being printed', () => {
    const env = { GAMES_INTERNAL_SECRET: 'fraco', PORTAL_INTERNAL_URL: 'http://a', REDIS_URL: 'redis://b', ALLOWED_ORIGINS: ORIGIN };
    assert.throws(() => readConfig(env), (error: Error) => error.message.includes('GAMES_INTERNAL_SECRET') && !error.message.includes('fraco'));
    const config = readConfig({ ...env, GAMES_INTERNAL_SECRET: 'x'.repeat(32), ACTION_SECONDS: '5' });
    assert.deepEqual([config.actionMs, config.reconnectMs], [5000, 120_000]);
    // The rules approved for the tables (DESG-11).
    const approved = readConfig({ ...env, GAMES_INTERNAL_SECRET: 'x'.repeat(32) });
    assert.deepEqual([approved.actionMs, approved.reconnectMs, approved.maxConsecutiveTimeouts, approved.maxTimeouts], [60_000, 120_000, 2, 3]);
});

async function open(limits: { maxConnectionsPerIp?: number; maxNewConnectionsPerMinute?: number } = {}) {
    const portal = new MemoryPortal();
    const { hub, store } = makeHub(portal);
    const sockets = new Sockets({ config: { origins: new Set([ORIGIN]), publicPath: '/mesa', trustedProxies: 0, maxConnectionsPerIp: 10, maxNewConnectionsPerMinute: 100, ...limits }, hub, portal, store, log: () => undefined });
    sockets.server.listen(0);
    await once(sockets.server, 'listening');
    const url = `ws://127.0.0.1:${(sockets.server.address() as AddressInfo).port}`;
    const ticket = (room: string, seat: number) => { const key = randomBytes(32).toString('hex'); portal.tickets.set(key, { room, seat }); return key; };
    const connect = (path = '/mesa', origin: string | undefined = ORIGIN) => {
        const socket = new WebSocket(url + path, { origin });
        const messages: ServerMessage[] = [];
        let code: number | null = null;
        let refused: number | undefined;
        socket.on('message', data => messages.push(JSON.parse(String(data)) as ServerMessage));
        socket.on('close', value => { code = value; });
        socket.on('unexpected-response', (_request, response) => { refused = response.statusCode; socket.terminate(); });
        socket.on('error', () => undefined);
        return { socket, messages, get code() { return code; }, get refused() { return refused; }, opened: () => until(() => socket.readyState === WebSocket.OPEN), say: (message: unknown) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)) };
    };
    return { portal, hub, store, connect, ticket, stop: () => sockets.stop() };
}

test('sockets: other origins, other paths and too many connections do not get in', async () => {
    const { connect, stop } = await open({ maxConnectionsPerIp: 2 });
    const foreign = connect('/mesa', 'http://evil.test');
    const missing = connect('/mesa', '');
    const path = connect('/outra');
    await until(() => [foreign, missing, path].every(client => client.refused !== undefined));
    assert.deepEqual([foreign.refused, missing.refused, path.refused], [403, 403, 404]);
    const kept = [connect(), connect()];
    await Promise.all(kept.map(client => client.opened()));
    const third = connect();
    await until(() => third.refused === 429);
    await stop();
});

test('sockets: tickets and sessions work once, and nothing is accepted before them', async () => {
    const { portal, connect, ticket, stop } = await open();
    const room = portal.addRoom();
    const auth = (key: string) => ({ type: 'auth', version: PROTOCOL_VERSION, ticket: key });

    const eager = connect();
    await eager.opened();
    eager.say({ type: 'ready', ready: true });
    await until(() => eager.code === CLOSE.unauthorized);

    const key = ticket(room, 0);
    const first = connect();
    await first.opened();
    first.say(auth(key));
    await until(() => first.messages.some(message => message.type === 'state'));
    const welcome = first.messages[0] as Extract<ServerMessage, { type: 'welcome' }>;
    assert.equal(welcome.seat, 0);

    const replay = connect();
    await replay.opened();
    replay.say(auth(key));
    await until(() => replay.code === CLOSE.unauthorized);

    // The same seat from another tab replaces the first one.
    const tab = connect();
    await tab.opened();
    tab.say({ type: 'auth', version: PROTOCOL_VERSION, resume: welcome.resume });
    await until(() => first.code === CLOSE.replaced && tab.messages.length > 1);
    const again = connect();
    await again.opened();
    again.say({ type: 'auth', version: PROTOCOL_VERSION, resume: welcome.resume });
    await until(() => again.code === CLOSE.unauthorized);
    await stop();
});

test('sockets: malformed, oversized, binary and too frequent messages end the connection', async () => {
    const { portal, connect, ticket, stop } = await open();
    const room = portal.addRoom();
    const enter = async () => {
        const client = connect();
        await client.opened();
        client.say({ type: 'auth', version: PROTOCOL_VERSION, ticket: ticket(room, 0) });
        await until(() => client.messages.length > 1);
        return client;
    };
    const malformed = await enter();
    malformed.say('{"type":"action"}');
    await until(() => malformed.code === CLOSE.protocol);
    const large = await enter();
    large.say(JSON.stringify({ type: 'ready', ready: true, padding: 'x'.repeat(MAX_CLIENT_MESSAGE) }));
    await until(() => large.code === 1009);
    const binary = await enter();
    binary.socket.send(Buffer.from('{"type":"resync"}'));
    await until(() => binary.code === CLOSE.protocol);
    const fast = await enter();
    for (let i = 0; i < 40; i += 1) fast.say({ type: 'resync' });
    await until(() => fast.code === CLOSE.tooFast);
    await stop();
});

test('internal door: health is open, the rest needs the signature', async () => {
    const secret = 'k'.repeat(40);
    const refreshed: string[] = [];
    const server = internalServer({ secret, ready: () => false, stats: () => ({ rooms: 1 }), refresh: rooms => refreshed.push(...rooms) });
    server.listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const call = (method: string, path: string, body = '') => {
        const now = String(Math.floor(Date.now() / 1000));
        return fetch(base + path, { method, headers: { 'x-games-timestamp': now, 'x-games-signature': sign(secret, now, method, path, body) }, ...(body ? { body } : {}) });
    };
    assert.equal((await fetch(`${base}/health/live`)).status, 200);
    assert.equal((await fetch(`${base}/health/ready`)).status, 503);
    assert.equal((await fetch(`${base}/internal/stats`)).status, 404);
    assert.deepEqual(await (await call('GET', '/internal/stats')).json(), { rooms: 1 });
    const id = crypto.randomUUID();
    assert.equal((await call('POST', '/internal/refresh', JSON.stringify({ rooms: [id] }))).status, 202);
    assert.equal((await call('POST', '/internal/refresh', '{"rooms":["x"]}')).status, 422);
    assert.deepEqual(refreshed, [id]);
    server.close();
});
