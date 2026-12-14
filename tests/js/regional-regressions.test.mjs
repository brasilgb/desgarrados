import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRegionalTool, IncompleteNumberError } from '../../resources/js/lib/regional-calculations.js';
import { pageTitle, resolveAppName } from '../../resources/js/lib/page-title.js';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const trip = { distance_km: '100', km_per_liter: '10', fuel_price: '6', round_trip: 'no' };

test('fuel needs no tolls; travel includes tolls for each leg', () => {
    assert.deepEqual(calculateRegionalTool('fuel', trip).lines.slice(1), ['10 L de combustível', 'R$ 60,00']);
    assert.deepEqual(calculateRegionalTool('fuel', { ...trip, round_trip: 'yes' }).lines.slice(1), ['20 L de combustível', 'R$ 120,00']);
    assert.equal(calculateRegionalTool('travel', { ...trip, tolls: '15' }).lines.at(-1), 'Total estimado: R$ 75,00');
    assert.equal(calculateRegionalTool('travel', { ...trip, tolls: '15', round_trip: 'yes' }).lines.at(-1), 'Total estimado: R$ 150,00');
    assert.equal(calculateRegionalTool('fuel', { ...trip, fuel_price: '0' }).lines.at(-1), 'R$ 0,00');
    assert.equal(calculateRegionalTool('travel', { ...trip, fuel_price: '0', tolls: '0' }).lines.at(-1), 'Total estimado: R$ 0,00');
});

test('Brazilian and dot decimal inputs remain precise, including native numbers', () => {
    for (const price of ['6,00', '6.00', ' 6,00 ', 6]) {
        assert.equal(calculateRegionalTool('fuel', { ...trip, fuel_price: price }).lines.at(-1), 'R$ 60,00');
    }
    for (const value of ['1,5', '1.5', '10,75', '10.75', '0,50']) {
        assert.ok(calculateRegionalTool('weight', { value, unit: 'kg' }).lines[0].includes('kg'));
    }
});

test('incomplete decimals while typing never produce a result', () => {
    for (const value of ['1,', '1.', '10,', ',', '.', ' 6, ']) {
        assert.throws(() => calculateRegionalTool('fuel', { ...trip, fuel_price: value }), IncompleteNumberError, JSON.stringify(value));
    }
    assert.throws(() => calculateRegionalTool('wool', { sheep: '2,', fleece_kg: '2', price_per_kg: '3' }), IncompleteNumberError);
    assert.equal(calculateRegionalTool('fuel', { ...trip, fuel_price: '6,5' }).lines.at(-1).replace(/\s/g, ' '), 'R$ 65,00');
    assert.equal(calculateRegionalTool('fuel', { ...trip, fuel_price: ',5' }).lines.at(-1).replace(/\s/g, ' '), 'R$ 5,00');
    assert.throws(() => calculateRegionalTool('fuel', { ...trip, fuel_price: '1,,' }), error => !(error instanceof IncompleteNumberError));
});

test('invalid numeric inputs and nonfinite results are rejected', () => {
    for (const value of ['', ' ', '-1', '1,2.3', '1,,5', '1.000,50', 'Infinity', '1e3']) {
        assert.throws(() => calculateRegionalTool('fuel', { ...trip, fuel_price: value }));
    }
    assert.throws(() => calculateRegionalTool('fuel', { ...trip, km_per_liter: '0' }), /maior que zero/);
    assert.throws(() => calculateRegionalTool('moving', { distance_km: 1e308, volume_m3: 1e308, rate_per_m3_km: 1, fixed_cost: 0 }), /limite numérico/);
    assert.throws(() => calculateRegionalTool('wool', { sheep: '1,5', fleece_kg: '2', price_per_kg: '3' }), /inteiro/);
});

test('page titles use the brand once', () => {
    assert.equal(resolveAppName(undefined), 'Desgarrados');
    assert.equal(resolveAppName('  '), 'Desgarrados');
    assert.equal(resolveAppName(' Desgarrados '), 'Desgarrados');
    assert.equal(pageTitle('', 'Desgarrados'), 'Desgarrados');
    assert.equal(pageTitle('Nossa Terra — Ferramentas e Calculadoras Rurais', 'Desgarrados'), 'Nossa Terra — Ferramentas e Calculadoras Rurais | Desgarrados');
    assert.equal(pageTitle('Calculadora de Custo de Viagem', 'Desgarrados'), 'Calculadora de Custo de Viagem | Desgarrados');
    assert.equal(pageTitle('Desgarrados | Cultura, histórias e tradições do Sul', 'Desgarrados'), 'Desgarrados | Cultura, histórias e tradições do Sul');
});

test('all 17 tools calculate with their actual configured defaults', () => {
    const source = ts.createSourceFile('regional-tools.ts', readFileSync(new URL('../../resources/js/lib/regional-tools.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true);
    const tools = source.statements.find(statement => ts.isVariableStatement(statement) && statement.declarationList.declarations.some(declaration => declaration.name.getText(source) === 'regionalTools'));
    const entries = tools.declarationList.declarations[0].initializer.elements;
    assert.equal(entries.length, 17);
    for (const entry of entries) {
        const id = entry.properties.find(property => ts.isSpreadAssignment(property)).expression.name.text;
        const fields = entry.properties.find(property => ts.isPropertyAssignment(property) && property.name.getText(source) === 'fields').initializer.elements;
        const values = Object.fromEntries(fields.map(field => {
            const props = Object.fromEntries(field.properties.map(property => [property.name?.getText(source), property.initializer]));
            const initial = props.initial ?? props.choices?.elements[0].properties.find(property => property.name.getText(source) === 'value').initializer;
            return [props.key.text, initial.text];
        }));
        const result = calculateRegionalTool(id, values);
        assert.ok(result.lines.length > 0, id);
        assert.ok(result.lines.every(line => !/Infinity|NaN|∞/.test(line)), id);
    }
});
