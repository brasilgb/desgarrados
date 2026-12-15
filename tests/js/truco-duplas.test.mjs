/* What the screen says and plays in pairs. The rules are tested in packages/games-core/tests. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { seededRng } from '../../packages/games-core/core/random.ts';
import { apply, newMatch, viewFor } from '../../packages/games-core/games/truco-gaucho/engine.ts';
import { isMyTurn, isRivalTurn, seatsToAct, soundsFor } from '../../resources/js/lib/truco/cues.ts';
import { describeEvent, pairRival, pendingQuestion } from '../../resources/js/lib/truco/text.ts';
import { trucoTip } from '../../resources/js/lib/truco/tips.ts';

const names = pairRival(['ana', 'beto', 'caio', 'duda']);
const HANDS = [['3-espadas', '1-espadas', '5-ouros'], ['2-paus', '1-paus', '6-ouros'], ['2-copas', '12-copas', '4-ouros'], ['1-ouros', '12-ouros', '5-paus']];
function rig(hands = HANDS) {
    const state = newMatch({ target: 12, flor: true }, seededRng(1), 0, 'duplas');
    state.hand.dealt = hands.map(cards => [...cards]);
    state.hand.hands = hands.map(cards => [...cards]);
    state.hand.canto = null;
    return state;
}
const run = (state, ...steps) => steps.reduce((now, [seat, type, card]) => apply(now, { seat, action: card ? { type, card } : { type } }).state, state);

test('pairs: the history names the person who acted and speaks of the pairs in the results', () => {
    const say = (event, me = 0) => describeEvent(event, me, names);
    assert.equal(say({ type: 'played', seat: 2, card: '4-ouros', trick: 0 }), 'caio jogou 4 de ouros.');
    assert.equal(say({ type: 'played', seat: 2, card: '4-ouros', trick: 0 }, 2), 'Você jogou 4 de ouros.');
    assert.equal(say({ type: 'dealt', hand: 2, mao: 3 }), 'Mão 2: duda é o mão e começa.');
    assert.deepEqual([0, 1, 2, 3].map(me => say({ type: 'trick', trick: 0, result: 0 }, me)), ['1ª vaza: nossa.', '1ª vaza: da outra dupla.', '1ª vaza: nossa.', '1ª vaza: da outra dupla.']);
    assert.equal(say({ type: 'envido', winner: 1, amount: 2, points: [24, 30, null, null] }), 'Envido para a outra dupla: +2 (você 24, beto 30).');
    assert.equal(say({ type: 'hand', winner: 0, amount: 1 }, 2), 'A sua dupla ganhou a mão: +1.');
    assert.equal(say({ type: 'match', winner: 0 }, 2), 'A sua dupla venceu a partida!');
    assert.equal(say({ type: 'match', winner: 1 }, 2), 'A outra dupla venceu a partida.');
    assert.equal(pendingQuestion({ kind: 'truco', caller: 3, call: 'truco', resume: 3 }, names), 'duda pediu truco. Quer?');
});

test('pairs: either partner is called to answer, and nobody else', () => {
    const asked = run(rig(), [0, 'truco']);
    assert.deepEqual([0, 1, 2, 3].map(seat => isMyTurn(viewFor(asked, seat))), [false, true, false, true]);
    assert.deepEqual([0, 1, 2, 3].map(seat => isRivalTurn(viewFor(asked, seat))), [true, false, true, false]);
    assert.deepEqual(seatsToAct(viewFor(asked, 2)), [1, 3]);
    assert.deepEqual(seatsToAct(viewFor(rig(), 2)), [0]);
});

test('pairs: both partners hear the victory, and the other pair the defeat', () => {
    const state = rig();
    state.score = [11, 3];
    const before = run(state, [0, 'truco']);
    const after = run(before, [1, 'naoQuero']);
    assert.deepEqual([0, 1, 2, 3].map(seat => soundsFor(viewFor(before, seat), viewFor(after, seat))), [['win'], ['lose'], ['win'], ['lose']]);
});

test('pairs: the tip looks at what the other side played and spares a trick the partner is winning', () => {
    assert.match(trucoTip(viewFor(run(rig(), [0, 'play', '5-ouros'], [1, 'play', '6-ouros']), 2)), /ganhar esta vaza gastando pouco, jogue Rei de copas/);
    assert.match(trucoTip(viewFor(run(rig(), [0, 'play', '1-espadas'], [1, 'play', '6-ouros']), 2)), /do seu parceiro está ganhando a vaza.*4 de ouros/);
    assert.match(trucoTip(viewFor(run(rig(), [0, 'truco']), 1)), /a outra dupla leva 1 tento/);
});
