import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const sources = ['core', 'games', 'transports'].flatMap(dir => readdirSync(join(root, dir), { recursive: true }).filter(file => file.endsWith('.ts')).map(file => join(root, dir, file)));

test('the sources import only each other, and core knows no game', () => {
    assert.ok(sources.length > 10);
    for (const file of sources) {
        for (const [, target] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?'([^']+)'/g)) {
            assert.match(target, /^\.\.?\/.+\.ts$/, `${file} → ${target}`);
            const path = resolve(dirname(file), target);
            assert.ok(sources.includes(path), `${file} → ${target}`);
            if (file.startsWith(join(root, 'core'))) assert.ok(path.startsWith(join(root, 'core')), `${file} → ${target}`);
        }
    }
});

test('the engine runs in a separate Node.js process, copied alone and without any dependency', () => {
    const dir = mkdtempSync(join(tmpdir(), 'games-core-'));
    try {
        cpSync(root, join(dir, 'games-core'), { recursive: true });
        writeFileSync(join(dir, 'server.mjs'), `
            import { GameTable } from './games-core/core/table.ts';
            import { chooseAction } from './games-core/games/truco-gaucho/bot.ts';
            import { trucoGaucho } from './games-core/games/truco-gaucho/module.ts';
            for (const name of ['window', 'document', 'localStorage']) Object.defineProperty(globalThis, name, { get() { throw new Error('browser global: ' + name); } });
            const table = GameTable.create(trucoGaucho);
            while (!table.result) {
                const seat = table.waitingFor[0];
                table.submit(seat, { actionId: 'a' + table.seq, expectedSeq: table.seq, action: chooseAction(table.updateFor(seat).view, 'hard', Math.random) });
            }
            const copy = GameTable.replay(trucoGaucho, JSON.parse(JSON.stringify(table.record())));
            console.log(JSON.stringify({ result: table.result, same: JSON.stringify(copy.updateFor(0)) === JSON.stringify(table.updateFor(0)) }));
        `);
        const output = JSON.parse(execFileSync(process.execPath, ['--no-warnings', 'server.mjs'], { cwd: dir, encoding: 'utf8', env: {} }));
        assert.equal(output.same, true);
        assert.equal(Math.max(...output.result.score), 12);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
