import test from 'node:test';
import assert from 'node:assert/strict';
import { age, bmi, calendarDiff, dateDiff, discount, interest, length, parseDate, percentage, temperature, textStats, workHours } from '../../resources/js/lib/tools/calculators.ts';
import { IncompleteInputError, parseNumber } from '../../resources/js/lib/tools/numbers.ts';
import { CHARSETS, generatePassword, passwordEntropy, randomIndex } from '../../resources/js/lib/tools/password.ts';
import { seededRng } from '../../resources/js/lib/games/random.ts';

const utc = (text) => new Date(`${text}T00:00:00Z`);

test('parses Brazilian decimals and flags incomplete typing', () => {
    assert.equal(parseNumber('1,5', 'Valor'), 1.5);
    assert.equal(parseNumber('.5', 'Valor'), 0.5);
    assert.throws(() => parseNumber('1,', 'Valor'), IncompleteInputError);
    assert.throws(() => parseNumber('1.000,5', 'Valor'), /precisa ser um número/);
    assert.throws(() => parseNumber('-2', 'Valor'), /negativo/);
});

test('percentage covers the five questions', () => {
    assert.equal(percentage({ mode: 'of', a: '10', b: '250' }).lines[0], '25');
    assert.equal(percentage({ mode: 'ratio', a: '50', b: '200' }).lines[0], '25%');
    assert.equal(percentage({ mode: 'change', a: '100', b: '150' }).lines[0], '+50%');
    assert.equal(percentage({ mode: 'change', a: '150', b: '100' }).lines[0], '-33,3333%');
    assert.equal(percentage({ mode: 'increase', a: '10', b: '200' }).lines[0], '220');
    assert.equal(percentage({ mode: 'decrease', a: '10', b: '200' }).lines[0], '180');
    assert.throws(() => percentage({ mode: 'ratio', a: '1', b: '0' }), /zero/);
});

test('successive discounts do not add up', () => {
    const result = discount({ price: '100', discount: '20', extra: '10' });
    assert.match(result.lines[0], /72,00/);
    assert.match(result.lines[2], /28% \(não 30%\)/);
    assert.throws(() => discount({ price: '100', discount: '120' }), /no máximo/);
});

test('simple and compound interest with rate conversion', () => {
    const monthly = interest({ capital: '1000', rate: '1', rate_unit: 'month', periods: '12', period_unit: 'month' });
    assert.match(monthly.lines[0], /1\.126,83/);
    assert.match(monthly.lines[1], /1\.120,00/);
    const yearly = interest({ capital: '1000', rate: '12', rate_unit: 'year', periods: '1', period_unit: 'year' });
    assert.match(yearly.lines[0], /1\.120,00/); // equivalent rate: one year at 12% a.a. is exactly 12%
    assert.match(yearly.lines[1], /1\.120,00/);
});

test('age handles leap birthdays and the next birthday', () => {
    assert.deepEqual(calendarDiff(utc('2000-02-29'), utc('2001-02-28')), { years: 1, months: 0, days: 0 });
    const result = age({ birth: '1990-06-15', reference: '2026-06-14' }, utc('2026-12-14'));
    assert.equal(result.title, '35 anos');
    assert.match(result.lines[2], /1 dia/);
    assert.equal(age({ birth: '1990-06-15', reference: '2026-06-15' }).lines[2], 'Feliz aniversário!');
    assert.throws(() => age({ birth: '2030-01-01' }, utc('2026-12-14')), /posterior/);
    assert.throws(() => parseDate('2023-02-31', 'A data'), /não é uma data válida/);
});

test('date difference counts weekdays and swaps reversed dates', () => {
    const week = dateDiff({ start: '2026-12-14', end: '2026-12-21', inclusive: 'no' });
    assert.equal(week.title, '7 dias');
    assert.match(week.lines[2], /^5 dias úteis/);
    assert.equal(dateDiff({ start: '2026-12-21', end: '2026-12-14', inclusive: 'yes' }).title, '8 dias');
    assert.match(dateDiff({ start: '2026-12-21', end: '2026-12-14' }).note, /trocadas/);
});

test('work hours, including night shifts', () => {
    const day = workHours({ start: '08:00', end: '17:48', break_minutes: '60', days: '22' });
    assert.equal(day.lines[0], '8h48 por dia');
    assert.match(day.lines[2], /193h36 em 22 dias/);
    const night = workHours({ start: '22:00', end: '06:00', break_minutes: '0', days: '1' });
    assert.equal(night.lines[0], '8h00 por dia');
    assert.throws(() => workHours({ start: '08:00', end: '09:00', break_minutes: '90' }), /intervalo é maior/);
    assert.throws(() => workHours({ start: '25:00', end: '09:00' }), /horário válido/);
});

test('BMI accepts metres or centimetres and classifies by WHO bands', () => {
    assert.equal(bmi({ weight: '70', height: '1,75' }).title, 'IMC 22,9');
    assert.equal(bmi({ weight: '70', height: '175' }).lines[0], 'Peso adequado');
    assert.equal(bmi({ weight: '95', height: '1,75' }).lines[0], 'Obesidade grau I');
    assert.match(bmi({ weight: '70', height: '1,75' }).note, /profissional de saúde/);
});

test('temperature and length conversions', () => {
    assert.deepEqual(temperature({ value: '100', unit: 'c' }).lines, ['100 °C', '212 °F', '373,15 K']);
    assert.equal(temperature({ value: '-40', unit: 'f' }).lines[0], '-40 °C');
    assert.throws(() => temperature({ value: '-1', unit: 'k' }), /zero absoluto/);
    assert.ok(length({ value: '1', unit: 'in' }).lines.includes('2,54 cm'));
    assert.ok(length({ value: '1', unit: 'mi' }).lines.includes('1,609344 km'));
});

test('text statistics count graphemes, words and paragraphs', () => {
    const stats = textStats('Bah, tchê! Que frio.\n\nO minuano chegou 🧉');
    assert.equal(stats.words, 7);
    assert.equal(stats.sentences, 3);
    assert.equal(stats.paragraphs, 2);
    assert.equal(textStats('é🧉').characters, 2);
    assert.equal(textStats('').words, 0);
    assert.equal(textStats('quero-quero').words, 1);
});

test('passwords contain every chosen set, respect length and use unbiased draws', () => {
    const rng = seededRng(7);
    const random = (buffer) => { buffer[0] = Math.floor(rng() * 2 ** 32); return buffer; };
    for (let i = 0; i < 50; i += 1) {
        const password = generatePassword({ length: 12, sets: ['lower', 'upper', 'digits', 'symbols'], avoidAmbiguous: true }, random);
        assert.equal(password.length, 12);
        for (const set of Object.values(CHARSETS)) assert.ok([...password].some(char => set.includes(char)));
        assert.doesNotMatch(password, /[lIO01]/);
    }
    // Rejection sampling discards values above the largest multiple of max.
    const values = [0xffffffff, 5];
    assert.equal(randomIndex(3, buffer => { buffer[0] = values.shift(); return buffer; }), 2);
    assert.throws(() => generatePassword({ length: 12, sets: [], avoidAmbiguous: true }), /ao menos um/);
    assert.throws(() => generatePassword({ length: 4, sets: ['lower'], avoidAmbiguous: true }), /entre 8 e 128/);
    assert.ok(Math.abs(passwordEntropy({ length: 10, sets: ['digits'], avoidAmbiguous: false }) - 10 * Math.log2(10)) < 1e-9);
    assert.match(generatePassword({ length: 16, sets: ['lower'], avoidAmbiguous: false }), /^[a-z]{16}$/); // real Web Crypto
});
