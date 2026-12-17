import test from 'node:test';
import assert from 'node:assert/strict';
import { absoluteUrl, canonicalPath, metaDescription, withoutFirstPage } from '../../resources/js/lib/seo.ts';

test('canonical drops filters and keeps only pages beyond the first', () => {
    assert.deepEqual(canonicalPath('/cadernos/historias'), { path: '/cadernos/historias', filtered: false, page: 1 });
    assert.deepEqual(canonicalPath('/cadernos/historias?page=1'), { path: '/cadernos/historias', filtered: false, page: 1 });
    assert.deepEqual(canonicalPath('/cadernos/historias?page=3'), { path: '/cadernos/historias?page=3', filtered: false, page: 3 });
    assert.deepEqual(canonicalPath('/cadernos/historias?q=causo&page=2'), { path: '/cadernos/historias?page=2', filtered: true, page: 2 });
    assert.deepEqual(canonicalPath('/minha-regiao?state=RS&municipality_code=4314902'), { path: '/minha-regiao', filtered: true, page: 1 });
    assert.deepEqual(canonicalPath('/nossa-terra?ferramenta=arroba'), { path: '/nossa-terra', filtered: true, page: 1 });
    assert.deepEqual(canonicalPath('/?q=chimarrão'), { path: '/', filtered: true, page: 1 });
});

test('absolute URLs use the application address', () => {
    assert.equal(absoluteUrl('https://desgarrados.com.br', '/sobre'), 'https://desgarrados.com.br/sobre');
    assert.equal(absoluteUrl('https://desgarrados.com.br', 'images/x.jpg'), 'https://desgarrados.com.br/images/x.jpg');
    assert.equal(absoluteUrl('https://desgarrados.com.br', 'https://cdn.example/x.jpg'), 'https://cdn.example/x.jpg');
});

test('meta descriptions are plain text and at most 160 characters', () => {
    assert.equal(metaDescription('<p>Um  causo <strong>bom</strong>.</p>'), 'Um causo bom.');
    assert.equal(metaDescription(''), null);
    assert.equal(metaDescription(null), null);
    const long = metaDescription('palavra '.repeat(40));
    assert.ok(long.length <= 160 && long.endsWith('…'));
});

test('links to the first page use its only address', () => {
    assert.equal(withoutFirstPage('https://x.br/cadernos/causos?page=1'), 'https://x.br/cadernos/causos');
    assert.equal(withoutFirstPage('/cadernos/causos?q=boi&page=1'), '/cadernos/causos?q=boi');
    assert.equal(withoutFirstPage('/cadernos/causos?page=1&q=boi'), '/cadernos/causos?q=boi');
    assert.equal(withoutFirstPage('/cadernos/causos?page=12'), '/cadernos/causos?page=12');
});
