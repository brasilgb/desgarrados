import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { errors, guess, hangmanStatus, HANGMAN_WORDS, maskedWord, MAX_ERRORS } from '../../resources/js/lib/games/hangman.ts';
import { mathFinished, newMathRound, newProblem, parseAnswer, pointsFor, ROUND_SIZE, submit } from '../../resources/js/lib/games/math-challenge.ts';
import { flip, hideMismatch, memoryWon, newMemoryGame } from '../../resources/js/lib/games/memory.ts';
import { answer, newQuiz, nextQuestion, quizFinished, quizScore } from '../../resources/js/lib/games/quiz.ts';
import { GAUCHO_QUIZ } from '../../resources/js/lib/games/quiz-gaucho.ts';
import { GENERAL_QUIZ } from '../../resources/js/lib/games/quiz-general.ts';
import { seededRng } from '../../resources/js/lib/games/random.ts';
import { isBetter, readRecord, saveRecord } from '../../resources/js/lib/games/records.ts';
import { bestMove, computerMove, emptyBoard, isDraw, play, winner } from '../../resources/js/lib/games/tic-tac-toe.ts';
import { buildWordSearch, findSelection, lineCells, WORD_SEARCH_THEMES } from '../../resources/js/lib/games/word-search.ts';
import { areaFeatures, features, featurePath, findFeature, relatedFeatures } from '../../resources/js/lib/features/catalog.ts';
import { featureContent } from '../../resources/js/lib/features/content.ts';

test('memory: pairs match, mismatches wait to be hidden, the game ends with all pairs', () => {
    let game = newMemoryGame(8, seededRng(1));
    assert.equal(game.cards.length, 16);
    const [a, b] = game.cards.filter(card => card.pair === game.cards[0].pair);
    const stranger = game.cards.find(card => card.pair !== a.pair);
    game = flip(game, a.id);
    game = flip(game, stranger.id);
    assert.equal(game.open.length, 2);
    assert.equal(flip(game, b.id), game, 'a third card waits for the mismatch to close');
    game = hideMismatch(game);
    game = flip(flip(game, a.id), b.id);
    assert.deepEqual(game.matched.sort(), [a.id, b.id].sort());
    assert.equal(flip(game, a.id), game, 'matched cards stay put');
    for (const pair of new Set(game.cards.map(card => card.pair))) {
        const ids = game.cards.filter(card => card.pair === pair).map(card => card.id);
        if (!game.matched.includes(ids[0])) game = flip(flip(game, ids[0]), ids[1]);
    }
    assert.ok(memoryWon(game));
    assert.equal(game.moves, 9);
});

test('tic-tac-toe: wins, draws and an unbeatable hard level', () => {
    let board = emptyBoard();
    for (const [i, mark] of [[0, 'X'], [3, 'O'], [1, 'X'], [4, 'O'], [2, 'X']]) board = play(board, i, mark);
    assert.deepEqual(winner(board), { mark: 'X', line: [0, 1, 2] });
    assert.throws(() => play(board, 5, 'O'), /inválida/);
    const draw = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    assert.ok(isDraw(draw));
    // Takes the win, otherwise blocks.
    assert.equal(bestMove(['O', 'O', null, 'X', 'X', null, null, null, null], 'O'), 2);
    assert.equal(bestMove(['X', 'X', null, null, 'O', null, null, null, null], 'O'), 2);
    // Exhaustive: whatever X plays, the perfect O never loses.
    const explore = (current, turn) => {
        if (winner(current)) { assert.notEqual(winner(current).mark, 'X'); return; }
        if (isDraw(current)) return;
        if (turn === 'O') return explore(play(current, computerMove(current, 'O', 'hard', seededRng(3)), 'O'), 'X');
        current.forEach((cell, i) => { if (!cell) explore(play(current, i, 'X'), 'O'); });
    };
    explore(emptyBoard(), 'X');
});

test('hangman: accents follow the base letter and six errors lose', () => {
    let game = { word: 'GALPÃO', category: 'Teste', guesses: [] };
    for (const letter of 'GALPO') game = guess(game, letter);
    assert.equal(hangmanStatus(game), 'won');
    assert.deepEqual(maskedWord(game), [...'GALPÃO']);
    game = { word: 'QUERO-QUERO', category: 'Teste', guesses: [] };
    assert.equal(maskedWord(game)[5], '-');
    for (const letter of 'ABCDFG') game = guess(game, letter);
    assert.equal(errors(game), MAX_ERRORS);
    assert.equal(hangmanStatus(game), 'lost');
    assert.equal(guess(game, 'Q'), game, 'no guesses after the end');
    for (const words of Object.values(HANGMAN_WORDS)) for (const word of words) assert.match(word, /^[\p{Lu}-]+$/u);
});

test('quizzes: shuffled options keep the right answer; scoring and the end of round', () => {
    for (const bank of [GAUCHO_QUIZ, GENERAL_QUIZ]) {
        assert.ok(bank.length >= 20);
        for (const item of bank) assert.equal(new Set(item.options).size, 4, item.question);
    }
    let quiz = newQuiz(GAUCHO_QUIZ, 10, seededRng(9));
    assert.equal(quiz.rounds.length, 10);
    for (const round of quiz.rounds) assert.equal(round.options[round.correct], GAUCHO_QUIZ.find(item => item.question === round.question).options[0]);
    assert.equal(nextQuestion(quiz), quiz, 'cannot skip without answering');
    quiz.rounds.forEach((round, i) => { quiz = nextQuestion(answer(quiz, i < 7 ? round.correct : (round.correct + 1) % 4)); });
    assert.ok(quizFinished(quiz));
    assert.equal(quizScore(quiz), 7);
});

test('math challenges: whole answers, exact division, streak bonus and ten rounds', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 300; i += 1) {
        for (const level of ['easy', 'medium', 'hard']) {
            const problem = newProblem(level, rng);
            assert.ok(Number.isInteger(problem.answer) && problem.answer >= 0, problem.text);
            if (level === 'easy') assert.doesNotMatch(problem.text, /[×÷]/);
        }
    }
    assert.equal(parseAnswer(' 12 '), 12);
    assert.equal(parseAnswer('12,0'), 12);
    assert.equal(parseAnswer('doze'), null);
    assert.equal(pointsFor('easy', 0), 10);
    assert.equal(pointsFor('easy', 9), 15);
    let round = newMathRound('medium', seededRng(2));
    assert.equal(submit(round, 'x'), round, 'invalid input is not counted');
    while (!mathFinished(round)) round = submit(round, String(round.problem.answer), seededRng(round.index));
    assert.equal(round.correct, ROUND_SIZE);
    assert.equal(round.score, [0, 1, 2, 3, 4, 5, 5, 5, 5, 5].reduce((sum, streak) => sum + pointsFor('medium', streak), 0));
});

test('word search: every placed word reads correctly in the grid and selection works both ways', () => {
    for (const [seed, reverse] of [[1, false], [2, true], [3, true]]) {
        const puzzle = buildWordSearch(WORD_SEARCH_THEMES['Mesa gaúcha'], 12, reverse, seededRng(seed));
        assert.ok(puzzle.words.length >= 8);
        for (const item of puzzle.words) {
            const cells = lineCells(item.start, item.end);
            assert.equal(cells.map(cell => puzzle.grid[cell.row][cell.col]).join(''), item.word);
            assert.equal(findSelection(puzzle, item.end, item.start), item);
        }
        assert.ok(puzzle.grid.flat().every(letter => /^[A-Z]$/.test(letter)));
    }
    assert.equal(lineCells({ row: 0, col: 0 }, { row: 1, col: 2 }), null);
});

test('records are inert during SSR and compare by direction', () => {
    assert.equal(readRecord('x'), null);
    assert.equal(saveRecord('x', 10), false);
    assert.ok(isBetter(5, 10, 'lower'));
    assert.ok(!isBetter(5, 10, 'higher'));
    assert.ok(isBetter(1, null, 'higher'));
});

test('catalog: every page has texts, slugs match the server and reused tools keep their address', () => {
    const php = readFileSync(new URL('../../app/Support/FreeFeatures.php', import.meta.url), 'utf8');
    const list = (name) => [...php.match(new RegExp(`${name} = \\[([^\\]]+)\\]`))[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
    const own = (area) => features.filter(item => item.area === area && !item.regionalTool).map(item => item.slug);
    assert.deepEqual(own('ferramentas').sort(), list('TOOLS').sort());
    assert.deepEqual(own('jogos').sort(), list('GAMES').sort());
    for (const item of features.filter(feature => !feature.regionalTool)) {
        assert.ok(featureContent[item.slug]?.about.length, item.slug);
        assert.ok(featureContent[item.slug].seoTitle.length <= 70, item.slug);
        assert.equal(findFeature(item.area, item.slug), item);
    }
    assert.equal(featurePath(features.find(item => item.slug === 'conversor-de-volume')), '/nossa-terra/ferramentas/conversor-de-volume');
    assert.equal(findFeature('ferramentas', 'conversor-de-volume'), undefined, 'no competing address');
    const regional = areaFeatures('ferramentas', { enabled: ['fuel'], titles: { fuel: 'Diesel' } });
    assert.ok(!regional.some(item => item.regionalTool === 'volume'));
    assert.equal(regional.find(item => item.regionalTool === 'fuel').title, 'Diesel');
    const pct = features.find(item => item.slug === 'calculadora-de-porcentagem');
    assert.equal(relatedFeatures(pct, areaFeatures('ferramentas'))[0].category, pct.category);
});
