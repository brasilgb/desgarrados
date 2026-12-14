import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarColour, joinedLabel, nicknameInitials, nicknameProblem } from '../../resources/js/lib/club/nickname.ts';

test('nickname format mirrors App\\Support\\Nickname', () => {
    for (const ok of ['peao', 'Gaucho.Velho', 'prenda_2026', 'a-b-c', 'abc']) assert.equal(nicknameProblem(ok), null, ok);
    for (const bad of ['ab', 'a'.repeat(21), '.ponto', 'fim_', 'dois..pontos', 'com espaço', 'joão', '<b>x</b>']) assert.notEqual(nicknameProblem(bad), null, bad);
    assert.equal(nicknameProblem('   '), null, 'empty field shows the default hint');
});

test('avatar initials and colour are stable', () => {
    assert.equal(nicknameInitials('Gaucho.Velho'), 'GV');
    assert.equal(nicknameInitials('peao'), 'PE');
    assert.equal(nicknameInitials('prenda_da_serra'), 'PD');
    assert.equal(avatarColour('Peao'), avatarColour('peao'));
    assert.match(avatarColour('qualquer'), /^#[0-9a-f]{6}$/);
});

test('join date is shown as month and year without time-zone drift', () => {
    assert.equal(joinedLabel('2026-12-01'), 'dezembro de 2026');
    assert.equal(joinedLabel(null), null);
});
