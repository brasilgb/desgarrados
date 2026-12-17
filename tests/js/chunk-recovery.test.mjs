import assert from 'node:assert/strict';
import test from 'node:test';
import { markLoaded, recoverOnce, reloadWhenReachable } from '../../resources/js/lib/chunk-recovery.ts';

function setup({ answers = [true], blocked = false } = {}) {
    const data = new Map();
    const log = { reloads: 0, probes: 0, refreshed: 0 };
    const env = {
        store: () => {
            if (blocked) throw new Error('SecurityError');
            return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
        },
        path: () => '/jogos/truco-gaucho',
        reachable: async () => answers[Math.min(log.probes++, answers.length - 1)],
        refresh: async () => { log.refreshed++; },
        reload: () => {
            assert.ok(log.refreshed > log.reloads, 'os arquivos são buscados de novo antes de cada recarga');
            log.reloads++;
        },
        wait: async () => {},
    };
    return { env, log };
}

test('falha passageira recarrega a página uma única vez', async () => {
    const { env, log } = setup();
    assert.equal(await recoverOnce(env), true);
    assert.equal(await recoverOnce(env), false, 'a segunda falha seguida fica para o visitante');
    assert.equal(log.reloads, 1);
});

test('depois de carregar, uma nova falha tem a sua própria tentativa', async () => {
    const { env, log } = setup();
    await recoverOnce(env);
    markLoaded(env);
    assert.equal(await recoverOnce(env), true);
    assert.equal(log.reloads, 2);
});

test('espera o site responder e nunca recarrega sem conexão', async () => {
    const slow = setup({ answers: [false, false, true] });
    assert.equal(await recoverOnce(slow.env), true);
    assert.equal(slow.log.reloads, 1);

    const offline = setup({ answers: [false] });
    assert.equal(await recoverOnce(offline.env), false);
    assert.equal(offline.log.probes, 3);
    assert.equal(await reloadWhenReachable(offline.env), false);
    assert.equal(offline.log.reloads, 0);
});

test('sem armazenamento não há recarga automática, que poderia se repetir sem fim', async () => {
    const { env, log } = setup({ blocked: true });
    assert.equal(await recoverOnce(env), false);
    markLoaded(env);
    assert.equal(log.reloads, 0);
});

test('quem já saiu da página não é recarregado', async () => {
    const { env, log } = setup();
    assert.equal(await recoverOnce(env, () => false), true);
    assert.equal(log.reloads, 0);
});
