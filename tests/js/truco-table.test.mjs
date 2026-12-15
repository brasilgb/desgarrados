/* What the table draws and plays from the view of one seat: sounds, speech, tips and preferences. */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('@/') ? new URL(`../../resources/js/${specifier.slice(2)}`, import.meta.url).href : specifier, context) });
const { chooseAction } = await import('#games-core/games/truco-gaucho/bot.ts');
const { cardName, DECK } = await import('#games-core/games/truco-gaucho/cards.ts');
const { actingSeat, apply, newMatch, viewFor } = await import('#games-core/games/truco-gaucho/engine.ts');
const { seededRng } = await import('#games-core/core/random.ts');
const { isMyTurn, newEvents, soundsFor, speechOf } = await import('../../resources/js/lib/truco/cues.ts');
const { trucoTip } = await import('../../resources/js/lib/truco/tips.ts');
const { audibleVolume, DEFAULT_PREFS, parsePrefs } = await import('../../resources/js/lib/games/table-prefs.ts');

/** Every pair of consecutive views of real matches, from both seats. */
function* matches(total) {
    for (let seed = 1; seed <= total; seed += 1) {
        const rng = seededRng(seed);
        let state = newMatch({ target: 12, flor: seed % 2 === 0 }, rng, seed % 2);
        while (state.phase !== 'matchOver') {
            const seat = actingSeat(state) ?? 0;
            const before = state;
            const action = chooseAction(viewFor(state, seat, { revealAfterHand: false }), 'easy', rng);
            state = apply(state, { seat, action }, rng).state;
            for (const me of [0, 1]) yield { me, seat, action, previous: viewFor(before, me, { revealAfterHand: false }), next: viewFor(state, me, { revealAfterHand: false }) };
        }
    }
}

test('cues: every change has at most one sound for what happened and one for the turn', () => {
    const heard = new Set();
    for (const { me, seat, action, previous, next } of matches(30)) {
        assert.ok(newEvents(previous, next).length > 0);
        const sounds = soundsFor(previous, next);
        assert.ok(sounds.length >= 1 && sounds.length <= 2, action.type);
        sounds.forEach(sound => heard.add(sound));
        if (sounds.includes('turn')) assert.ok(isMyTurn(next));
        const speech = speechOf(previous, next);
        if (speech) assert.equal(speech.seat, seat);
        if (action.type === 'quero') assert.deepEqual(speech, { seat, text: 'Quero!' });
        if (action.type === 'truco') assert.equal(speech, null, 'the banner already shows it');
        if (next.matchWinner !== null) assert.deepEqual(sounds, [next.matchWinner === me ? 'win' : 'lose']);
    }
    for (const sound of ['deal', 'card', 'turn', 'call', 'answer', 'win', 'lose']) assert.ok(heard.has(sound), sound);
});

test('cues: opening the page is silent', () => {
    const view = viewFor(newMatch(undefined, seededRng(3)), 0);
    assert.deepEqual([soundsFor(null, view), speechOf(null, view)], [[], null]);
});

test('tips: always readable, only on my turn, and never about a card this seat cannot see', () => {
    let shown = 0;
    for (const { previous, next } of matches(60)) {
        const tip = trucoTip(next);
        if (!isMyTurn(next)) { assert.equal(tip, null); continue; }
        assert.ok(tip && !/undefined|null|NaN/.test(tip), `${tip} ${previous.phase}`);
        shown += 1;
        const known = [...next.myDealt, ...next.tricks.flat()];
        for (const card of DECK) if (tip.includes(cardName(card))) assert.ok(known.includes(card), tip);
        // The card it suggests can be played.
        const suggested = DECK.find(card => tip.includes(cardName(card)));
        if (suggested) assert.ok(next.legal.some(action => action.type === 'play' && action.card === suggested), tip);
    }
    assert.ok(shown > 500);
});

test('preferences: sounds start off, damaged data falls back, silent mode wins', () => {
    assert.equal(DEFAULT_PREFS.sound, false);
    for (const bad of [null, '', '{', '[]', '7', '{"volume":9,"sound":"sim"}']) assert.deepEqual(parsePrefs(bad), DEFAULT_PREFS);
    const prefs = parsePrefs('{"sound":true,"volume":0.3,"tips":false}');
    assert.deepEqual(prefs, { sound: true, volume: 0.3, silent: false, tips: false });
    assert.deepEqual([audibleVolume(prefs), audibleVolume({ ...prefs, silent: true }), audibleVolume(DEFAULT_PREFS)], [0.3, 0, 0]);
});
