import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seededRng, shuffle } from '../../resources/js/lib/games/random.ts';
import { cardName, DECK, envidoPoints, envidoTiebreak, florPoints, hasFlor, strength } from '../../resources/js/lib/truco/cards.ts';
import { chooseAction } from '../../resources/js/lib/truco/bot.ts';
import {
    actingSeat, apply, faltaValue, foldValue, handWinner, legalActions, newMatch, refusedEnvidoValue, TrucoError, viewFor,
} from '../../resources/js/lib/truco/engine.ts';
import { defaultSave, isValidState, loadTruco, saveTruco, STORAGE_KEY } from '../../resources/js/lib/truco/storage.ts';
import { actionLabel, describeEvent, pendingQuestion } from '../../resources/js/lib/truco/text.ts';
import { LocalTrucoTable } from '../../resources/js/lib/truco/transport.ts';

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
const act = (state, seat, type, card) => apply(state, { seat, action: card ? { type, card } : { type } }).state;
const types = (state, seat) => legalActions(state, seat).map(action => action.type);
const memoryStorage = () => {
    const data = new Map();
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key), data };
};

/* ---------- Cards ---------- */

test('deck: 40 Spanish cards without 8, 9 and jokers', () => {
    assert.equal(DECK.length, 40);
    assert.equal(new Set(DECK).size, 40);
    assert.ok(DECK.every(card => !/^(8|9)-/.test(card)));
});

test('ranking: fixed manilhas, then 3, 2, false aces, figures, false sevens, 6, 5, 4', () => {
    const order = ['1-espadas', '1-paus', '7-espadas', '7-ouros', '3-copas', '2-copas', '1-copas', '12-copas', '11-copas', '10-copas', '7-copas', '6-copas', '5-copas', '4-copas'];
    for (let i = 1; i < order.length; i += 1) assert.ok(strength(order[i - 1]) > strength(order[i]), `${order[i - 1]} > ${order[i]}`);
    assert.equal(strength('1-copas'), strength('1-ouros'), 'false aces tie');
    assert.equal(strength('7-copas'), strength('7-paus'), 'false sevens tie');
    assert.equal(strength('3-espadas'), strength('3-ouros'));
    assert.equal(cardName('1-espadas'), 'Ás de espadas (espadão)');
    assert.equal(cardName('11-ouros'), 'Cavalo de ouros');
});

test('envido and flor points: pairs + 20, figures worth zero, highest single card without a pair', () => {
    assert.equal(envidoPoints(['7-espadas', '6-espadas', '1-copas']), 33);
    assert.equal(envidoPoints(['12-ouros', '11-ouros', '5-paus']), 20);
    assert.equal(envidoPoints(['7-ouros', '12-paus', '3-copas']), 7);
    assert.equal(envidoPoints(['10-ouros', '12-paus', '11-copas']), 0);
    assert.equal(envidoPoints(['7-copas', '6-copas', '5-copas']), 33, 'with three of a suit, the best pair counts for envido');
    assert.ok(hasFlor(['7-copas', '6-copas', '12-copas']));
    assert.ok(!hasFlor(['7-copas', '6-copas', '12-paus']));
    assert.equal(florPoints(['7-copas', '6-copas', '12-copas']), 33);
});

/* ---------- Tricks and ties ---------- */

test('hand winner: two tricks, "a primeira vale dobrado" on ties, three ties go to the mão', () => {
    assert.equal(handWinner([0], 1), null);
    assert.equal(handWinner([0, 0], 1), 0);
    assert.equal(handWinner([0, 1], 1), null);
    assert.equal(handWinner([0, 1, 1], 0), 1);
    assert.equal(handWinner([0, 'parda'], 1), 0, 'tie in the 2nd: the 1st decides');
    assert.equal(handWinner(['parda'], 0), null);
    assert.equal(handWinner(['parda', 1], 0), 1, 'tie in the 1st: the 2nd decides');
    assert.equal(handWinner([1, 0, 'parda'], 0), 1, 'tie in the 3rd: the 1st decides');
    assert.equal(handWinner(['parda', 'parda'], 0), null);
    assert.equal(handWinner(['parda', 'parda', 1], 0), 1);
    assert.equal(handWinner(['parda', 'parda', 'parda'], 1), 1);
});

test('tricks: winner leads the next one; after a tie the mão leads', () => {
    let state = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    state = act(state, 0, 'play', '3-espadas');
    assert.equal(state.turn, 1);
    state = act(state, 1, 'play', '3-ouros');
    assert.deepEqual(state.hand.results, ['parda']);
    assert.equal(state.turn, 0, 'after a parda the mão leads');
    state = act(state, 0, 'play', '4-copas');
    state = act(state, 1, 'play', '1-espadas');
    assert.equal(state.phase, 'handOver');
    assert.equal(state.hand.winner, 1);
    assert.deepEqual(state.score, [0, 1]);
});

/* ---------- Validation ---------- */

test('invalid actions are rejected and leave the state untouched', () => {
    const state = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    const before = structuredClone(state);
    const bad = [
        [1, { type: 'play', card: '3-ouros' }, 'out of turn'],
        [0, { type: 'play', card: '3-ouros' }, 'card from the other hand'],
        [0, { type: 'play', card: '9-espadas' }, 'card that does not exist'],
        [0, { type: 'quero' }, 'answer with no bet'],
        [0, { type: 'retruco' }, 'retruco before truco'],
        [0, { type: 'nextHand' }, 'next hand while playing'],
        [0, { type: 'flor' }, 'flor without flor'],
        [0, { type: 'banana' }, 'unknown action'],
    ];
    for (const [seat, action, reason] of bad) assert.throws(() => apply(state, { seat, action }), TrucoError, reason);
    assert.deepEqual(state, before);

    let after = act(state, 0, 'play', '4-copas');
    assert.throws(() => apply(after, { seat: 0, action: { type: 'envido' } }), TrucoError, 'envido after own first card');
    after = act(after, 1, 'truco');
    assert.throws(() => apply(after, { seat: 1, action: { type: 'quero' } }), TrucoError, 'caller cannot answer');
    assert.throws(() => apply(after, { seat: 0, action: { type: 'play', card: '5-copas' } }), TrucoError, 'no playing while a bet waits');
    after = act(after, 0, 'quero');
    assert.ok(!types(after, 1).includes('retruco'), 'only who accepted may raise');
    assert.ok(types(after, 1).includes('play'));
});

/* ---------- Truco ---------- */

test('truco, retruco and vale-quatro: accepted values and refusals', () => {
    const cards = [['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']];
    let state = act(rig(...cards), 0, 'truco');
    assert.equal(act(state, 1, 'naoQuero').score[0], 1, 'truco refused: 1');
    state = act(state, 1, 'retruco');
    assert.equal(state.hand.trucoLevel, 1, 'raising accepts the truco');
    assert.equal(act(state, 0, 'naoQuero').score[1], 2, 'retruco refused: 2');
    state = act(state, 0, 'valeQuatro');
    assert.equal(act(state, 1, 'naoQuero').score[0], 3, 'vale-quatro refused: 3');
    state = act(state, 1, 'quero');
    assert.equal(state.hand.trucoLevel, 3);
    assert.ok(!types(state, 0).some(type => ['truco', 'retruco', 'valeQuatro'].includes(type)), 'nothing above vale-quatro');
    for (const [seat, card] of [[0, '3-espadas'], [1, '1-espadas'], [1, '6-ouros'], [0, '5-copas']]) state = act(state, seat, 'play', card);
    assert.deepEqual(state.score, [0, 4]);
});

test('canto round: the mão sings or passes, then the pé; no card or truco before it ends (MTG)', () => {
    const cards = [['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']];
    let state = rig(...cards, { canto: true, flor: false });
    assert.equal(state.hand.canto, 0);
    assert.deepEqual(types(state, 0), ['envido', 'realEnvido', 'faltaEnvido', 'passo', 'irAoBaralho']);
    assert.deepEqual(types(state, 1), []);
    assert.throws(() => act(state, 0, 'play', '3-espadas'), TrucoError);
    assert.throws(() => act(state, 0, 'truco'), TrucoError);
    state = act(state, 0, 'passo');
    assert.equal(state.hand.canto, 1);
    assert.equal(actingSeat(state), 1);
    assert.deepEqual(types(state, 1), ['envido', 'realEnvido', 'faltaEnvido', 'passo', 'irAoBaralho']);
    state = act(state, 1, 'passo');
    assert.equal(state.hand.canto, null);
    assert.equal(state.turn, 0, 'the mão plays first');
    assert.ok(types(state, 0).includes('play') && types(state, 0).includes('truco'));
    assert.ok(types(state, 0).includes('envido'), 'the mão may still envidar before the first card');
    assert.deepEqual(state.log.slice(-2).map(event => describeEvent(event, 0)), ['Você: passo.', 'Computador: passo.']);
    assert.equal(foldValue(state, 0), 2, 'saying "passo" is not a bet: passing the cards still gives 2');
});

test('canto round: an envido sung by the pé is settled and the mão plays first', () => {
    const cards = [['3-espadas', '4-copas', '5-copas'], ['7-ouros', '6-ouros', '1-espadas']]; // 9 × 33
    let state = act(rig(...cards, { canto: true }), 0, 'passo');
    state = act(state, 1, 'envido');
    assert.equal(state.hand.canto, null);
    assert.equal(actingSeat(state), 0, 'the mão answers');
    state = act(state, 0, 'quero');
    assert.deepEqual(state.score, [0, 2]);
    assert.equal(state.phase, 'playing');
    assert.equal(state.turn, 0);
    assert.ok(!types(state, 0).includes('envido'));
});

test('the first envido comes before the first card of the hand; afterwards only as a raise (MTG)', () => {
    const cards = [['3-espadas', '4-copas', '5-copas'], ['7-ouros', '6-ouros', '1-espadas']];
    const played = act(rig(...cards), 0, 'play', '4-copas');
    assert.ok(!types(played, 1).includes('envido'), 'no envido after the mão has played');
    assert.ok(!types(act(played, 1, 'truco'), 0).includes('envido'), 'nor answering a truco after the first card');
    const trucoFirst = act(rig(...cards), 0, 'truco');
    assert.ok(types(trucoFirst, 1).includes('envido'), '"o envido está primeiro" before any card');
    const next = apply(act(rig(...cards), 0, 'irAoBaralho'), { seat: 0, action: { type: 'nextHand' } }, seededRng(3)).state;
    assert.equal(next.hand.canto, 1, 'every hand opens with a canto round, starting with the new mão');
});

test('passing the cards before playing or speaking gives 2 (envido + truco), or 4 against a flor (MTG)', () => {
    const plain = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    assert.equal(foldValue(plain, 0), 2);
    assert.deepEqual(act(plain, 0, 'irAoBaralho').score, [0, 2], 'the mão passes at once');
    const afterLead = act(plain, 0, 'play', '4-copas');
    assert.deepEqual(act(afterLead, 1, 'irAoBaralho').score, [2, 0], 'the pé passes before its own card');
    assert.deepEqual(act(afterLead, 1, 'play', '1-espadas').hand.tricks.length, 2);
    const played = act(act(afterLead, 1, 'play', '1-espadas'), 1, 'irAoBaralho');
    assert.deepEqual(played.score, [1, 0], 'after playing a card: the hand value');
    const flor = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-ouros']);
    assert.deepEqual(act(flor, 0, 'irAoBaralho').score, [0, 4], 'opponent holds a flor: 3 + 1');
    assert.deepEqual(act(rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-ouros'], { flor: false }), 0, 'irAoBaralho').score, [0, 2], 'without the flor rule: 2');
    const spoke = act(act(act(plain, 0, 'envido'), 1, 'naoQuero'), 0, 'irAoBaralho');
    assert.deepEqual(spoke.score, [1, 1], 'after speaking: only the hand value');
});

test('the score stops at the target; the event keeps the amount won (MTG)', () => {
    let state = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas'], { score: [0, 11] });
    state = act(act(state, 0, 'truco'), 1, 'quero');
    for (const [seat, card] of [[0, '3-espadas'], [1, '1-espadas'], [1, '3-ouros'], [0, '4-copas']]) state = act(state, seat, 'play', card);
    assert.deepEqual(state.score, [0, 12]);
    assert.equal(state.phase, 'matchOver');
    assert.equal(state.log.find(event => event.type === 'hand').amount, 2);
});

test('envido between only-figure hands: rei > cavalo > sota; the ás beats any figure (MTG)', () => {
    assert.equal(envidoTiebreak(['12-ouros', '10-paus', '11-copas']), 3);
    assert.equal(envidoTiebreak(['10-ouros', '11-paus', '4-copas']), 0, 'a white card counts its value');
    assert.equal(envidoPoints(['1-ouros', '12-paus', '11-copas']), 1, 'the ás is worth 1 and beats the figures');
    const pe = act(rig(['10-ouros', '11-paus', '10-copas'], ['12-ouros', '10-paus', '11-copas'], { mao: 0, flor: false }), 0, 'envido');
    assert.equal(act(pe, 1, 'quero').log.find(event => event.type === 'envido').winner, 1, 'rei (pé) beats cavalo (mão)');
    const tie = act(rig(['12-espadas', '11-paus', '10-copas'], ['12-ouros', '10-paus', '11-copas'], { mao: 0, flor: false }), 0, 'envido');
    assert.equal(act(tie, 1, 'quero').log.find(event => event.type === 'envido').winner, 0, 'rei × rei: the mão wins');
});

test('going to the deck gives the opponent the current value of the hand', () => {
    let state = rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']);
    state = act(act(state, 0, 'truco'), 1, 'quero');
    state = act(state, 0, 'irAoBaralho');
    assert.deepEqual(state.score, [0, 2]);
    assert.equal(state.phase, 'handOver');
});

/* ---------- Envido ---------- */

test('envido: accepted chain, refusals, ties to the mão and the falta envido', () => {
    const cards = [['7-espadas', '6-espadas', '4-copas'], ['5-ouros', '4-ouros', '12-paus']]; // 33 × 29
    let state = act(rig(...cards), 0, 'envido');
    let done = act(state, 1, 'quero');
    assert.deepEqual(done.score, [2, 0]);
    assert.deepEqual(done.log.at(-1).points, [33, null], 'the loser says "são boas"');
    assert.equal(done.phase, 'playing');
    assert.ok(!types(done, 0).includes('envido'), 'one envido per hand');

    assert.equal(act(state, 1, 'naoQuero').score[0], 1);
    state = act(state, 1, 'envido');
    state = act(state, 0, 'realEnvido');
    assert.deepEqual(types(state, 1).sort(), ['faltaEnvido', 'naoQuero', 'quero']);
    assert.equal(act(state, 1, 'naoQuero').score[0], 4, 'envido + envido refused at real envido: 4');
    assert.equal(act(state, 1, 'quero').score[0], 7, 'envido + envido + real envido: 7');

    assert.equal(refusedEnvidoValue(['envido']), 1);
    assert.equal(refusedEnvidoValue(['envido', 'realEnvido']), 2);
    assert.equal(refusedEnvidoValue(['realEnvido', 'faltaEnvido']), 3);

    const tie = rig(['7-espadas', '6-espadas', '4-copas'], ['7-ouros', '6-ouros', '12-paus'], { mao: 1 });
    const settled = act(act(tie, 1, 'envido'), 0, 'quero');
    assert.deepEqual(settled.score, [0, 2], 'tie goes to the mão (seat 1)');

    const late = rig(...cards, { score: [5, 9] });
    assert.equal(faltaValue(late), 3);
    assert.deepEqual(act(act(late, 0, 'faltaEnvido'), 1, 'quero').score, [8, 9]);
});

test('"o envido está primeiro": envido answers a truco, then the truco comes back', () => {
    let state = rig(['7-espadas', '6-espadas', '4-copas'], ['5-ouros', '4-ouros', '12-paus']);
    state = act(state, 0, 'truco');
    assert.ok(types(state, 1).includes('envido'));
    state = act(state, 1, 'envido');
    assert.equal(state.pending.kind, 'envido');
    state = act(state, 0, 'quero');
    assert.deepEqual(state.score, [2, 0]);
    assert.equal(state.phase, 'responding');
    assert.deepEqual(state.pending, { kind: 'truco', caller: 0, call: 'truco' });
    assert.ok(!types(state, 1).includes('envido'));
    state = act(state, 1, 'naoQuero');
    assert.deepEqual(state.score, [3, 0]);
});

/* ---------- Flor ---------- */

test('flor: 3 points and no envido; both with flor compare for 6; "me achico" gives 4; lost after playing', () => {
    const flor = ['7-copas', '6-copas', '12-copas']; // 33
    let state = rig(flor, ['5-ouros', '4-ouros', '12-paus']);
    assert.ok(!types(state, 0).includes('envido'), 'flor holder sings flor instead');
    state = act(state, 0, 'flor');
    assert.deepEqual(state.score, [3, 0]);
    assert.ok(!types(state, 0).includes('flor'));
    state = act(state, 0, 'play', '7-copas');
    assert.ok(!types(state, 1).includes('envido'), 'flor cancels the envido');

    const duel = rig(flor, ['5-ouros', '4-ouros', '12-ouros']); // 33 × 29
    let both = act(duel, 0, 'flor');
    assert.equal(both.pending.kind, 'flor');
    assert.deepEqual(types(both, 1).sort(), ['flor', 'naoQuero']);
    assert.deepEqual(act(both, 1, 'flor').score, [6, 0]);
    assert.deepEqual(act(both, 1, 'naoQuero').score, [4, 0]);

    const answer = act(rig(['5-ouros', '4-ouros', '12-paus'], flor, { mao: 0 }), 0, 'envido');
    assert.ok(types(answer, 1).includes('flor'), 'a flor answers an envido');
    assert.deepEqual(act(answer, 1, 'flor').score, [0, 3]);

    let lost = rig(['5-ouros', '4-ouros', '12-paus'], flor);
    lost = act(lost, 0, 'play', '5-ouros');
    lost = act(lost, 1, 'play', '12-copas');
    assert.ok(!types(lost, 1).includes('flor'));

    const off = rig(flor, ['5-ouros', '4-ouros', '12-paus'], { flor: false });
    assert.ok(!types(off, 0).includes('flor'));
    assert.ok(types(off, 0).includes('envido'), 'without flor, three of a suit plays envido');
});

/* ---------- Match flow ---------- */

test('the match can end on an envido; hands alternate the mão; target of 24', () => {
    let state = rig(['7-espadas', '6-espadas', '4-copas'], ['5-ouros', '4-ouros', '12-paus'], { score: [10, 0] });
    state = act(act(state, 0, 'envido'), 1, 'quero');
    assert.equal(state.phase, 'matchOver');
    assert.equal(state.matchWinner, 0);
    assert.deepEqual(legalActions(state, 0), []);
    assert.deepEqual(legalActions(state, 1), []);

    let next = act(rig(['3-espadas', '4-copas', '5-copas'], ['3-ouros', '6-ouros', '1-espadas']), 0, 'irAoBaralho');
    next = apply(next, { seat: 0, action: { type: 'nextHand' } }, seededRng(3)).state;
    assert.equal(next.hand.mao, 1);
    assert.equal(next.turn, 1);
    assert.equal(next.hand.number, 2);
    assert.deepEqual(next.log, [{ type: 'dealt', hand: 2, mao: 1 }]);
    assert.equal(newMatch({ target: 24, flor: false }, seededRng(1)).config.target, 24);
});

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

/* ---------- Simulations ---------- */

/** Plays a whole match bot × bot, checking the invariants after every action. */
function simulate(levels, seed, target = 12, flor = true) {
    const rng = seededRng(seed);
    let state = newMatch({ target, flor }, rng, seed % 2);
    const transcript = [];
    for (let steps = 0; state.phase !== 'matchOver'; steps += 1) {
        assert.ok(steps < 2000, 'match must end');
        const seat = actingSeat(state) ?? 0;
        const view = viewFor(state, seat);
        assert.ok(view.legal.length > 0, `seat ${seat} has something to do in ${state.phase}`);
        const action = chooseAction(view, levels[seat], rng);
        const before = state.score;
        state = apply(state, { seat, action }, rng).state;
        transcript.push(`${seat}:${action.type}${action.card ? `:${action.card}` : ''}`);
        assert.ok(state.score[0] >= before[0] && state.score[1] >= before[1], 'scores never go down');
        const { hand } = state;
        const seen = [...hand.hands[0], ...hand.hands[1], ...hand.tricks.flat().filter(Boolean)];
        assert.equal(new Set(seen).size, 6, 'six distinct cards per hand');
        assert.ok(isValidState(state), 'every reachable state is valid for storage');
    }
    assert.ok(Math.max(...state.score) >= target);
    assert.equal(state.score[state.matchWinner], Math.max(...state.score));
    return { state, transcript };
}

test('simulation: complete matches at every level, with flor on and off, 12 and 24 points', () => {
    for (const level of ['easy', 'medium', 'hard']) {
        for (let seed = 1; seed <= 6; seed += 1) simulate([level, level], seed * 17, seed % 2 ? 12 : 24, seed % 3 !== 0);
    }
});

test('simulation: the engine is deterministic with an injected generator', () => {
    assert.deepEqual(simulate(['medium', 'hard'], 99).transcript, simulate(['medium', 'hard'], 99).transcript);
});

test('simulation: harder levels beat easier ones over many matches', () => {
    const rate = (strong, weak, matches) => {
        let wins = 0;
        for (let i = 0; i < matches; i += 1) {
            const strongSeat = i % 2;
            const levels = strongSeat === 0 ? [strong, weak] : [weak, strong];
            if (simulate(levels, 1000 + i).state.matchWinner === strongSeat) wins += 1;
        }
        return wins / matches;
    };
    const mediumVsEasy = rate('medium', 'easy', 40);
    const hardVsEasy = rate('hard', 'easy', 30);
    assert.ok(mediumVsEasy > 0.6, `medium × easy: ${mediumVsEasy}`);
    assert.ok(hardVsEasy > 0.65, `hard × easy: ${hardVsEasy}`);
});

/* ---------- Hidden information ---------- */

test('the computer never sees hidden cards: views omit them and decisions do not depend on them', () => {
    const rng = seededRng(5);
    let state = newMatch({ target: 12, flor: true }, rng);
    let checked = 0;
    while (state.phase !== 'matchOver' && checked < 400) {
        const seat = actingSeat(state) ?? 0;
        const view = viewFor(state, seat);
        const opponent = 1 - seat;
        if (state.phase === 'playing' || state.phase === 'responding') {
            const json = JSON.stringify(view);
            for (const card of state.hand.hands[opponent]) assert.ok(!json.includes(`"${card}"`), `${card} leaked to seat ${seat}`);
            // Same view, different hidden opponent cards: the decision must be identical.
            const swapped = structuredClone(state);
            const known = new Set([...state.hand.dealt[seat], ...state.hand.tricks.flat().filter(Boolean)]);
            const pool = shuffle(DECK.filter(card => !known.has(card) && !state.hand.dealt[opponent].includes(card)), seededRng(checked + 1));
            swapped.hand.hands[opponent] = pool.slice(0, state.hand.hands[opponent].length);
            const played = state.hand.tricks.map(trick => trick[opponent]).filter(Boolean);
            swapped.hand.dealt[opponent] = [...played, ...swapped.hand.hands[opponent]];
            const otherView = viewFor(swapped, seat);
            if (JSON.stringify(otherView.legal) === JSON.stringify(view.legal)) {
                assert.deepEqual(otherView, view);
                for (const level of ['easy', 'medium', 'hard']) {
                    assert.deepEqual(chooseAction(otherView, level, seededRng(checked)), chooseAction(view, level, seededRng(checked)));
                }
            }
            checked += 1;
        }
        state = apply(state, { seat, action: chooseAction(view, 'hard', rng) }, rng).state;
        if (state.phase === 'handOver') state = apply(state, { seat: 0, action: { type: 'nextHand' } }, rng).state;
    }
    assert.ok(checked > 20);
    const source = readFileSync(new URL('../../resources/js/lib/truco/bot.ts', import.meta.url), 'utf8');
    assert.ok(!/TrucoState|viewFor|\.hand\.hands|dealt\[/.test(source), 'the bot only reads PlayerView');
});

/* ---------- Storage ---------- */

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

/* ---------- Transport ---------- */

test('local transport: the human sends intentions, the computer answers from its own view', () => {
    const rng = seededRng(8);
    const immediate = task => { task(); return () => {}; };
    const table = new LocalTrucoTable(newMatch({ target: 12, flor: true }, rng, 1), { difficulty: 'medium', rng, scheduler: immediate });
    let updates = 0;
    const stop = table.subscribe(view => { updates += 1; assert.equal(view.seat, 0); });
    let view = table.view();
    assert.ok(view.legal.length > 0, 'the computer opened as mão and handed the turn back');
    for (let steps = 0; view.phase !== 'matchOver'; steps += 1) {
        assert.ok(steps < 1000);
        const plays = view.legal.filter(action => action.type === 'play');
        const quero = view.legal.find(action => action.type === 'quero');
        table.send(view.phase === 'handOver' ? { type: 'nextHand' } : view.pending ? quero ?? view.legal[0] : plays[0] ?? view.legal[0]);
        view = table.view();
        assert.equal(view.myCards.length + view.tricks.filter(trick => trick[0]).length, 3);
    }
    assert.ok(updates > 10);
    assert.throws(() => table.send({ type: 'nextHand' }), TrucoError);
    stop();
    table.dispose();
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
});
