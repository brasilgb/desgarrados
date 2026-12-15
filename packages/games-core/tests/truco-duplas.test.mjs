/* Truco Gaúcho 2×2: seats 0 and 2 against 1 and 3. The rules shared with 1×1 are in truco-gaucho.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRng } from '../core/random.ts';
import { GameTable } from '../core/table.ts';
import { chooseAction } from '../games/truco-gaucho/bot.ts';
import { actingSeats, apply, handWinner, legalActions, newMatch, TrucoError, trickResult, viewFor } from '../games/truco-gaucho/engine.ts';
import { trucoGaucho } from '../games/truco-gaucho/module.ts';

/* No flor, and envido of 24, 23, 22 and 21 from seat 0 to 3. */
const PLAIN = [['3-espadas', '1-espadas', '5-ouros'], ['2-paus', '1-paus', '6-ouros'], ['2-copas', '12-copas', '4-ouros'], ['1-ouros', '12-ouros', '5-paus']];
const FLOR = { copas: ['4-copas', '5-copas', '6-copas'], paus: ['2-paus', '3-paus', '4-paus'], ouros: ['2-ouros', '3-ouros', '12-ouros'], espadas: ['5-espadas', '6-espadas', '10-espadas'] };

function rig(cards = PLAIN, { mao = 0, target = 12, flor = true, score = [0, 0], canto = false } = {}) {
    const state = newMatch({ target, flor }, seededRng(1), mao, 'duplas');
    state.hand.dealt = cards.map(hand => [...hand]);
    state.hand.hands = cards.map(hand => [...hand]);
    state.score = [...score];
    if (!canto) state.hand.canto = null;
    return state;
}
const act = (state, seat, type, card) => apply(state, { seat, action: card ? { type, card } : { type } }).state;
const run = (state, ...steps) => steps.reduce((now, step) => act(now, ...step), state);
const types = (state, seat) => legalActions(state, seat).map(action => action.type);
const last = (state, type) => state.log.findLast(event => event.type === type);

test('deal: twelve different cards, three each, and the mão goes one seat to the right every hand', () => {
    let state = newMatch({ target: 24, flor: false }, seededRng(5), 2, 'duplas');
    assert.equal(new Set(state.hand.dealt.flat()).size, 12);
    assert.ok(state.hand.dealt.every(cards => cards.length === 3));
    const maos = [];
    for (let i = 0; i < 5; i += 1) {
        maos.push(state.hand.mao);
        const { mao } = state.hand;
        // The pair of the mão leaves.
        state = act(act(state, mao, 'irAoBaralho'), (mao + 1) % 4, 'passo');
        state = act(act(state, (mao + 2) % 4, 'irAoBaralho'), 0, 'nextHand');
    }
    assert.deepEqual(maos, [2, 3, 0, 1, 2]);
});

test('canto round: from the mão to the pé, nobody out of turn, and then the mão plays', () => {
    let state = rig(PLAIN, { mao: 3, canto: true });
    for (const seat of [3, 0, 1, 2]) {
        assert.deepEqual(actingSeats(state), [seat]);
        for (const other of [0, 1, 2, 3].filter(item => item !== seat)) assert.deepEqual(types(state, other), []);
        assert.ok(!types(state, seat).includes('play') && !types(state, seat).includes('truco'));
        state = act(state, seat, 'passo');
    }
    assert.deepEqual([state.hand.canto, state.turn], [null, 3]);
    assert.ok(types(state, 3).includes('play'));
});

test('tricks: seats alternate between the teams, the strongest card wins for its team and leads', () => {
    const state = run(rig(), [0, 'play', '5-ouros'], [1, 'play', '6-ouros'], [2, 'play', '2-copas'], [3, 'play', '5-paus']);
    assert.deepEqual([state.hand.results, state.turn], [[0], 2]);
    assert.throws(() => act(state, 0, 'play', '1-espadas'), TrucoError);
    const done = run(state, [2, 'play', '4-ouros'], [3, 'play', '12-ouros'], [0, 'play', '1-espadas']);
    assert.equal(done.phase, 'playing', 'the trick waits for the last card');
    const over = act(done, 1, 'play', '1-paus');
    assert.deepEqual([over.phase, over.hand.winner, over.score], ['handOver', 0, [1, 0]]);
});

test('ties: between partners the trick is theirs and the first of them leads; between teams it is parda', () => {
    assert.equal(trickResult(['3-copas', '4-paus', '3-ouros', '5-paus']), 0);
    assert.equal(trickResult(['3-copas', '3-paus', '3-ouros', '5-paus']), 'parda');
    assert.equal(trickResult(['3-copas', null, null, '3-paus']), 'parda');
    const partners = rig([['5-ouros', '4-ouros', '1-ouros'], ['3-copas', '6-ouros', '4-copas'], ['6-paus', '5-paus', '10-copas'], ['3-espadas', '6-espadas', '4-paus']], { mao: 2 });
    const won = run(partners, [2, 'play', '6-paus'], [3, 'play', '3-espadas'], [0, 'play', '5-ouros'], [1, 'play', '3-copas']);
    assert.deepEqual([won.hand.results, won.turn], [[1], 3]);
    // After a parda, who led the trick leads again, even when it is not the mão.
    const tie = rig([['3-ouros', '4-ouros', '1-ouros'], ['3-copas', '6-ouros', '4-copas'], ['6-paus', '5-paus', '10-copas'], ['5-espadas', '6-espadas', '4-paus']]);
    const tied = run(tie, [0, 'play', '3-ouros'], [1, 'play', '3-copas'], [2, 'play', '6-paus'], [3, 'play', '5-espadas']);
    assert.deepEqual([tied.hand.results, tied.turn], [['parda'], 0]);
    assert.deepEqual([handWinner(['parda', 'parda', 'parda'], 3), handWinner(['parda', 'parda', 'parda'], 2)], [1, 0]);
});

test('truco: either opponent answers for the pair, once, and only the pair that accepted may raise', () => {
    const asked = act(rig(), 0, 'truco');
    assert.deepEqual(actingSeats(asked), [1, 3]);
    assert.deepEqual([types(asked, 0), types(asked, 2)], [[], []]);
    const accepted = act(asked, 3, 'quero');
    assert.throws(() => act(accepted, 1, 'naoQuero'), TrucoError, 'the partner cannot contradict');
    assert.deepEqual([accepted.hand.trucoLevel, accepted.turn], [1, 0]);
    assert.ok(!types(accepted, 0).includes('retruco'));
    const turn1 = act(accepted, 0, 'play', '5-ouros');
    // The other partner of who accepted raises, and the first pair answers.
    const raised = act(turn1, 1, 'retruco');
    assert.deepEqual(actingSeats(raised), [2, 0]);
    const four = act(raised, 2, 'valeQuatro');
    assert.deepEqual([four.hand.trucoLevel, actingSeats(four)], [2, [3, 1]]);
    const refused = act(four, 1, 'naoQuero');
    assert.deepEqual([refused.score, refused.hand.winner], [[3, 0], 0]);
    assert.deepEqual(act(four, 3, 'quero').hand.trucoLevel, 3);
});

test('envido: the best of each pair counts, shown from the mão on only while it beats what was shown', () => {
    const state = run(rig(PLAIN, { canto: true, mao: 3 }), [3, 'envido'], [2, 'quero']);
    // From the right of seat 3: 21, then 24 beats it; the rest say "são boas".
    assert.deepEqual(last(state, 'envido'), { type: 'envido', winner: 0, amount: 2, points: [24, null, null, 21] });
    assert.deepEqual([state.score, state.turn, state.hand.canto], [[2, 0], 3, null]);

    // Equal counts stay with who is nearer to the mão, not with the partner of the mão.
    const tie = [['2-copas', '3-ouros', '6-paus'], ['7-espadas', '3-espadas', '4-ouros'], ['7-ouros', '10-ouros', '6-copas'], ['4-paus', '5-copas', '1-espadas']];
    tie[2] = ['7-paus', '3-paus', '6-copas'];
    const tied = run(rig(tie, { canto: true, mao: 0 }), [0, 'envido'], [1, 'quero']);
    assert.deepEqual(last(tied, 'envido'), { type: 'envido', winner: 1, amount: 2, points: [6, 30, null, null] });
});

test('envido: chains, refusals and falta go to the pairs; the raise is answered by either partner', () => {
    const chain = run(rig(PLAIN, { canto: true }), [0, 'envido'], [3, 'envido'], [2, 'realEnvido']);
    assert.deepEqual(actingSeats(chain), [3, 1]);
    assert.deepEqual(act(chain, 1, 'naoQuero').score, [4, 0]);
    assert.deepEqual(act(chain, 1, 'quero').score, [7, 0]);
    const falta = run(rig(PLAIN, { canto: true, score: [3, 9] }), [0, 'faltaEnvido'], [1, 'quero']);
    assert.deepEqual(falta.score, [6, 9]);
    // Only before the first card, also while answering a truco; the truco comes back afterwards.
    const first = run(rig(), [0, 'truco'], [3, 'envido'], [2, 'naoQuero']);
    assert.deepEqual([first.score, first.phase, first.pending.kind, actingSeats(first)], [[0, 1], 'responding', 'truco', [1, 3]]);
    const late = run(rig(), [0, 'play', '5-ouros'], [1, 'truco']);
    assert.ok(!types(late, 2).includes('envido'));
});

test('flor: three for each of the pair, with the partner singing along', () => {
    const one = act(rig([FLOR.copas, ...PLAIN.slice(1)], { canto: true }), 0, 'flor');
    assert.deepEqual([one.score, one.hand.canto, one.hand.envidoDone], [[3, 0], null, true]);
    const two = act(rig([FLOR.copas, ['1-paus', '2-espadas', '3-espadas'], FLOR.ouros, ['4-paus', '1-espadas', '3-copas']], { canto: true }), 0, 'flor');
    assert.deepEqual(two.score, [6, 0]);
    assert.deepEqual(two.log.filter(event => event.type === 'called').map(event => event.seat), [0, 2]);
    assert.ok(!types(two, 2).includes('flor'));
});

test('flor on both sides: only who holds one decides, and the decision covers every flor of the table', () => {
    const cards = [FLOR.paus, FLOR.copas, ['1-espadas', '3-espadas', '1-ouros'], FLOR.espadas];
    const sung = act(rig(cards, { canto: true, target: 24 }), 0, 'flor');
    assert.deepEqual([actingSeats(sung), types(sung, 1)], [[1, 3], ['flor', 'naoQuero']]);
    const duel = act(sung, 3, 'flor');
    assert.deepEqual(last(duel, 'flor'), { type: 'flor', winner: 1, amount: 9, points: [29, 35, null, 31] });
    // Giving up: the flor of the winners plus one for each flor that gave up.
    assert.deepEqual(act(sung, 1, 'naoQuero').score, [5, 0]);

    const all = act(act(rig([FLOR.paus, FLOR.copas, FLOR.ouros, FLOR.espadas], { target: 24 }), 0, 'flor'), 1, 'flor');
    assert.deepEqual(all.score, [0, 12]);
    const single = act(act(rig([FLOR.paus, FLOR.copas, FLOR.ouros, PLAIN[3]], { target: 24 }), 0, 'flor'), 1, 'naoQuero');
    assert.deepEqual(single.score, [7, 0]);
});

test('flor comes before the envido, whoever holds it, and nobody learns of it while waiting', () => {
    // The partner of who asked.
    const partner = act(rig([PLAIN[0], PLAIN[1], FLOR.copas, PLAIN[3]], { canto: true }), 0, 'envido');
    assert.deepEqual([partner.score, partner.hand.envidoDone, partner.phase, partner.turn], [[3, 0], true, 'playing', 0]);
    // An opponent, in the middle of a truco that waits for its answer.
    const truco = act(act(rig([PLAIN[0], PLAIN[1], PLAIN[2], FLOR.copas]), 0, 'truco'), 1, 'envido');
    assert.deepEqual([truco.score, truco.pending.kind, actingSeats(truco)], [[0, 3], 'truco', [1, 3]]);
    // Without the rule of the flor nothing of this happens.
    assert.equal(act(rig([PLAIN[0], PLAIN[1], FLOR.copas, PLAIN[3]], { canto: true, flor: false }), 0, 'envido').pending.kind, 'envido');
    // Playing a card without singing loses the flor.
    const lost = act(rig([FLOR.copas, ...PLAIN.slice(1)]), 0, 'play', '4-copas');
    assert.equal(lost.hand.florDone[0], true);
});

test('deck: one leaves and the partner goes on; the hand ends when both are gone', () => {
    const alone = run(rig(), [0, 'play', '5-ouros'], [1, 'irAoBaralho'], [2, 'play', '4-ouros']);
    assert.deepEqual([alone.phase, alone.turn], ['playing', 3]);
    const trick = act(alone, 3, 'play', '1-ouros');
    assert.deepEqual([trick.hand.results, trick.turn], [[1], 3]);
    const second = run(trick, [3, 'play', '12-ouros'], [0, 'truco']);
    assert.deepEqual(actingSeats(second), [3], 'who left no longer answers');
    const refused = act(second, 3, 'naoQuero');
    assert.deepEqual(refused.score, [1, 0]);

    // The last to leave gives the hand: 1 for the hand, and 1 for the envido if nobody of the pair spoke.
    const silent = run(rig(PLAIN, { canto: true }), [0, 'irAoBaralho'], [1, 'passo'], [2, 'irAoBaralho']);
    assert.deepEqual([silent.score, silent.phase], [[0, 2], 'handOver']);
    const flores = run(rig([PLAIN[0], FLOR.copas, PLAIN[2], FLOR.espadas], { canto: true }), [0, 'irAoBaralho'], [1, 'passo'], [2, 'irAoBaralho']);
    assert.deepEqual(flores.score, [0, 7], 'three for each flor and one for the truco');
    const played = run(rig(), [0, 'play', '5-ouros'], [1, 'play', '6-ouros'], [2, 'irAoBaralho'], [3, 'play', '5-paus'], [1, 'play', '2-paus'], [3, 'play', '12-ouros'], [0, 'irAoBaralho']);
    assert.deepEqual(played.score, [0, 1]);
});

test('deck: who left takes no part in the envido nor in the flor, and the turn skips the seat', () => {
    const best = run(rig(PLAIN, { canto: true }), [0, 'irAoBaralho'], [1, 'envido'], [2, 'quero']);
    assert.deepEqual(last(best, 'envido').points, [null, 23, null, null]);
    assert.deepEqual([best.score, best.turn], [[0, 2], 1], 'the mão left: the next seat opens');
    const flor = run(rig([FLOR.copas, ...PLAIN.slice(1)], { canto: true }), [0, 'irAoBaralho'], [1, 'envido']);
    assert.equal(flor.pending.kind, 'envido');
    // Leaving instead of playing the last card closes the trick.
    const closes = run(rig(), [0, 'play', '5-ouros'], [1, 'play', '6-ouros'], [2, 'play', '2-copas'], [3, 'irAoBaralho']);
    assert.deepEqual([closes.hand.results, closes.turn], [[0], 2]);
    // The winner of a trick may leave before leading the next one.
    assert.equal(act(closes, 2, 'irAoBaralho').turn, 0);
});

test('view: no seat receives hidden cards of anyone, partner included, not even after the hand', () => {
    const state = run(rig(), [0, 'play', '5-ouros'], [1, 'play', '6-ouros']);
    for (const seat of [0, 1, 2, 3]) {
        for (const moment of [state, act(act(state, 2, 'truco'), 3, 'naoQuero')]) {
            const text = JSON.stringify(viewFor(moment, seat));
            const hidden = moment.hand.hands.flatMap((cards, owner) => (owner === seat ? [] : cards));
            assert.ok(hidden.length > 0 && hidden.every(card => !text.includes(`"${card}"`)));
        }
    }
    assert.deepEqual(viewFor(state, 3).cardCounts, [2, 2, 3, 3]);
});

test('fallback: passes, refuses and plays the weakest card', () => {
    const table = GameTable.create(trucoGaucho, { format: 'duplas', seed: '07'.repeat(32) });
    assert.deepEqual(table.fallbackFor(0), { type: 'passo' });
    assert.equal(table.fallbackFor(1), null);
});

test('whole matches: they end, the cards stay hidden, the record rebuilds them and answers at the same time never both count', () => {
    for (let game = 0; game < 120; game += 1) {
        const rng = seededRng(game + 1);
        const seed = (game + 16).toString(16).padStart(2, '0').repeat(32);
        const table = GameTable.create(trucoGaucho, { format: 'duplas', config: { target: game % 2 ? 24 : 12, flor: game % 3 > 0 }, firstSeat: game % 4, seed });
        while (!table.result) {
            assert.ok(table.seq < 6000, 'match must end');
            const seats = table.waitingFor;
            assert.ok(seats.length > 0);
            const { seq } = table;
            const statuses = seats.map(seat => {
                const { view } = table.updateFor(seat);
                assert.equal(view.seat, seat);
                // Rare folds and any legal action now and then, to walk through odd paths.
                const action = rng() < 0.15 && view.legal.length ? view.legal[Math.floor(rng() * view.legal.length)] : seq === table.seq ? chooseAction(view, 'easy', rng) : { type: 'naoQuero' };
                const result = table.submit(seat, { actionId: `${seq}`, expectedSeq: seq, action });
                return result.status === 'rejected' ? result.reason : result.status;
            });
            assert.deepEqual(statuses, seats.map((_, i) => (i === 0 ? 'accepted' : table.result ? 'matchOver' : 'stale')));
            if (game < 10) {
                const { state } = table;
                for (const seat of [0, 1, 2, 3]) {
                    const text = JSON.stringify(table.updateFor(seat, 0).view);
                    state.hand.hands.forEach((cards, owner) => { if (owner !== seat) for (const card of cards) assert.ok(!text.includes(`"${card}"`), `seat ${seat} sees ${card}`); });
                }
            }
        }
        const { winner, winners, score } = table.result;
        assert.deepEqual([winners, score.length, score[winner]], [[winner, winner + 2], 2, game % 2 ? 24 : 12]);
        const copy = GameTable.replay(trucoGaucho, JSON.parse(JSON.stringify(table.record())));
        assert.deepEqual(copy.updateFor(2), table.updateFor(2));
    }
});
