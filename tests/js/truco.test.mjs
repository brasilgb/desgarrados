import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRng } from '#games-core/core/random.ts';
import { chooseAction } from '#games-core/games/truco-gaucho/bot.ts';
import { actingSeat, apply, legalActions, newMatch, viewFor } from '#games-core/games/truco-gaucho/engine.ts';
import { isValidState } from '#games-core/games/truco-gaucho/state.ts';
import { defaultSave, loadTruco, saveTruco, STORAGE_KEY } from '../../resources/js/lib/truco/storage.ts';
import { actionLabel, describeEvent, pendingQuestion } from '../../resources/js/lib/truco/text.ts';

/* What the page adds to the engine: local storage and wording. The rules are tested in packages/games-core/tests. */

/**
 * A match whose first hand has the given cards (seat 0 is the mão unless `mao` says otherwise). The canto round
 * is skipped (both said "passo") unless `canto` is true.
 */
function rig(cards0, cards1, { mao = 0, target = 12, flor = true, score = [0, 0], canto = false } = {}) {
    const state = newMatch({ target, flor }, seededRng(1), mao);
    state.hand.dealt = [[...cards0], [...cards1]];
    state.hand.hands = [[...cards0], [...cards1]];
    state.score = [...score];
    if (!canto) state.hand.canto = null;
    return state;
}
const memoryStorage = () => {
    const data = new Map();
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key), data };
};

/* ---------- Storage ---------- */

test('saves made before the canto round load with the round over', () => {
    const storage = memoryStorage();
    const state = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    delete state.hand.canto;
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultSave(), match: { state, difficulty: 'easy' } }));
    const loaded = loadTruco(storage);
    assert.equal(loaded.match.state.hand.canto, null);
    assert.ok(legalActions(loaded.match.state, 0).some(action => action.type === 'play'));
    const bad = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    bad.hand.canto = 7;
    assert.equal(isValidState(bad), false);
});

test('storage: versioned round trip, invalid data discarded, blocked storage tolerated, SSR safe', () => {
    const storage = memoryStorage();
    const save = defaultSave();
    save.prefs = { difficulty: 'hard', target: 24, flor: false };
    save.stats.hard.wins = 3;
    save.match = { state: newMatch({ target: 24, flor: false }, seededRng(2)), difficulty: 'hard' };
    assert.ok(saveTruco(save, storage));
    assert.deepEqual(loadTruco(storage), save);

    storage.setItem(STORAGE_KEY, '{nope');
    assert.deepEqual(loadTruco(storage), defaultSave());
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...save, version: 2 }));
    assert.deepEqual(loadTruco(storage), defaultSave(), 'other versions are ignored');

    const tampered = structuredClone(save);
    tampered.match.state.hand.hands[0][0] = tampered.match.state.hand.hands[1][0];
    tampered.stats.easy.wins = -4;
    storage.setItem(STORAGE_KEY, JSON.stringify(tampered));
    const loaded = loadTruco(storage);
    assert.equal(loaded.match, null, 'a duplicated card voids the saved match');
    assert.equal(loaded.prefs.difficulty, 'hard', 'preferences survive');
    assert.equal(loaded.stats.easy.wins, 0);
    assert.equal(loaded.stats.hard.wins, 3);

    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    assert.deepEqual(loadTruco(blocked), defaultSave());
    assert.equal(saveTruco(save, blocked), false);
    assert.deepEqual(loadTruco(), defaultSave(), 'no window during SSR');
    assert.equal(saveTruco(save), false);
    assert.ok(!isValidState({ version: 1 }));
});

/* ---------- Texts ---------- */

test('texts: every event, action and question of real matches has Portuguese wording', () => {
    const seen = new Set();
    for (let seed = 1; seed <= 8; seed += 1) {
        const rng = seededRng(seed * 31);
        let state = newMatch({ target: 12, flor: true }, rng);
        while (state.phase !== 'matchOver') {
            const seat = actingSeat(state) ?? 0;
            const view = viewFor(state, seat);
            for (const action of view.legal) assert.ok(actionLabel(action, view.pending).length > 1, action.type);
            if (view.pending) assert.match(pendingQuestion(view.pending), /\?$/);
            const { state: next, events } = apply(state, { seat, action: chooseAction(view, 'easy', rng) }, rng);
            for (const event of events) {
                seen.add(event.type);
                for (const me of [0, 1]) assert.ok(!/undefined|null|NaN/.test(describeEvent(event, me)), describeEvent(event, me));
            }
            state = next;
        }
    }
    for (const type of ['dealt', 'played', 'called', 'answered', 'trick', 'envido', 'hand', 'match']) assert.ok(seen.has(type), type);
    assert.equal(actionLabel({ type: 'naoQuero' }, { kind: 'flor', caller: 1 }), 'Com flor me achico');
    assert.equal(describeEvent({ type: 'envido', winner: 1, amount: 2, points: [27, 30] }, 0), 'Envido para o computador: +2 (você 27, computador 30).');
    assert.equal(describeEvent({ type: 'envido', winner: 0, amount: 2, points: [33, null] }, 0), 'Envido para você: +2 (você 33, computador são boas).');
    assert.deepEqual([0, 1].map(seat => describeEvent({ type: 'passed', seat }, 0)), ['Você: passo.', 'Computador: passo.']);
});
