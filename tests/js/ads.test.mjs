import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadAdSense } from '../../resources/js/lib/ads/adsense.ts';
import { adPlacements } from '../../resources/js/lib/ads/placements.ts';
import { splitArticle } from '../../resources/js/lib/ads/split-article.ts';

const paragraphs = (count, text = 'Uma frase do texto.') => `<p>${text}</p>`.repeat(count);

test('the places of the front end and of the panel are the same', () => {
    const php = readFileSync(new URL('../../app/Support/Ads/AdPlacements.php', import.meta.url), 'utf8');
    const ids = [...php.matchAll(/^ {8}'([a-z-]+)' => \['label'/gm)].map(match => match[1]);
    assert.deepEqual(ids, Object.keys(adPlacements));
});

test('the official script is added once per document, with non-personalized ads', async () => {
    const added = [];
    const page = { document: { createElement: () => ({}), head: { appendChild: script => { added.push(script); script.onload(); } } } };
    await Promise.all([loadAdSense('ca-pub-1234567890123456', page), loadAdSense('ca-pub-1234567890123456', page)]);
    await loadAdSense('ca-pub-1234567890123456', page);
    assert.equal(added.length, 1);
    assert.equal(added[0].async, true);
    assert.equal(added[0].src, 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456');
    assert.equal(page.adsbygoogle.requestNonPersonalizedAds, 1);
});

test('an article is cut between paragraphs and keeps the whole text', () => {
    const html = `<h2>Título</h2>${paragraphs(10)}`;
    const [first, second] = splitArticle(html);
    assert.equal(first + second, html);
    assert.ok(first.endsWith('</p>') && second.startsWith('<p>'));
    assert.ok(Math.abs(first.length - second.length) < 80);
});

test('short articles and texts inside quotations or lists are never cut', () => {
    assert.equal(splitArticle(paragraphs(7)), null);
    assert.equal(splitArticle(`<blockquote>${paragraphs(10)}</blockquote>`), null);
    const [first] = splitArticle(`${paragraphs(3)}<blockquote>${paragraphs(8)}</blockquote>${paragraphs(2)}`);
    assert.equal((first.match(/<blockquote>/g) ?? []).length, (first.match(/<\/blockquote>/g) ?? []).length);
});
