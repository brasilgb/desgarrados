// Jornadas públicas em celular e computador, só com leitura (DESG-24). Uso:
//   docker run --rm --init --network host -e BASE=http://IP:8000 -v "$PWD/tests/e2e/publico:/fonte:ro" mcr.microsoft.com/playwright:v1.57.0-noble \
//     sh -ec 'mkdir /tmp/w && cd /tmp/w && cp /fonte/jornadas.mjs . && npm i --silent playwright@1.57.0 @axe-core/playwright@4.11.0 && node jornadas.mjs'
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8000';
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'ok   ' : 'FALHA'} ${name}${ok || detail === '' ? '' : ` -> ${detail}`}`); };

const browser = await chromium.launch();
for (const [device, viewport] of [['celular', { width: 360, height: 740 }], ['computador', { width: 1366, height: 800 }]]) {
    const context = await browser.newContext({ viewport, isMobile: device === 'celular', hasTouch: device === 'celular', locale: 'pt-BR' });
    const page = await context.newPage();
    const errors = [];
    const outside = new Set();
    page.on('pageerror', error => errors.push(`${page.url()} ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/404/.test(message.text())) errors.push(`${page.url()} ${message.text()}`); });
    page.on('request', request => { const url = new URL(request.url()); if (url.protocol.startsWith('http') && url.hostname !== new URL(BASE).hostname) outside.add(url.hostname); });
    await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({ type: 'layout-shift', buffered: true }); });
    const open = async path => { const response = await page.goto(BASE + path, { waitUntil: 'networkidle' }); return response.status(); };

    for (const path of ['/', '/cultura-regional', '/cadernos/causos', '/publicacao/chimarrao-a-roda-de-mate', '/sabores-da-terra', '/agenda-regional', '/divulgue-seu-evento', '/ferramentas', '/ferramentas/calculadora-de-porcentagem', '/nossa-terra', '/nossa-terra/ferramentas/peso-bovino-e-arrobas', '/jogos', '/jogos/truco-gaucho', '/jogos/jogo-da-forca', '/jogos/campeonatos', '/contribua', '/nao-existe']) {
        const status = await open(path);
        check(`${device} ${path} responde`, status === (path === '/nao-existe' ? 404 : 200), status);
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(done => setTimeout(done, 40)); } window.scrollTo(0, 0); });
        const layout = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, cls: window.__cls, ads: document.querySelectorAll('[data-ad-slot],ins.adsbygoogle').length }));
        check(`${device} ${path} sem rolagem lateral, sem pulos e sem anúncio`, layout.overflow <= 0 && layout.cls < 0.1 && layout.ads === 0, JSON.stringify(layout));
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        check(`${device} ${path} acessibilidade`, violations.length === 0, violations.map(item => `${item.id} (${item.nodes.length}) ${item.nodes[0].target}`).join('; '));
    }

    await open('/');
    const home = await page.evaluate(() => {
        const main = document.querySelector('main');
        const order = [...main.querySelectorAll('a[href]')].map(link => link.getAttribute('href'));
        return { first: order[0], events: new Set(order.filter(href => /^\/agenda-regional\/[^/]+$/.test(href))).size, pagination: main.querySelectorAll('nav[aria-label*="agina"]').length };
    });
    check(`${device} home: Truco é o primeiro destaque`, /truco|\/jogos\/salao/.test(home.first ?? ''), home.first);
    check(`${device} home: até três eventos e sem paginação`, home.events <= 3 && home.pagination === 0, JSON.stringify(home));
    if (device === 'celular') await page.getByRole('button', { name: /menu/i }).first().click();
    check(`${device} menu tem Sabores da Terra`, await page.locator('header a[href="/sabores-da-terra"], [role=dialog] a[href="/sabores-da-terra"], nav a[href="/sabores-da-terra"]').locator('visible=true').count() > 0);
    if (device === 'celular') { await page.keyboard.press('Escape'); }

    // Discovery: a notebook, its second page, a text and a place related to it.
    await open('/cadernos/causos');
    const next = page.locator('nav[aria-label^="Paginação"] a[aria-label="Página 2"]');
    if (await next.count()) {
        await next.click(); await page.waitForURL(/page=2/);
        check(`${device} página 2 tem título próprio`, await page.waitForFunction(() => /página 2/.test(document.title)).then(() => true, () => false));
        check(`${device} volta à página 1 sem ?page=1`, await page.locator('a[aria-label="Página 1"]').getAttribute('href').then(href => !/page=1/.test(href)));
    }
    await page.locator('main a[href^="/publicacao/"]').first().click(); await page.waitForURL(/\/publicacao\//);
    check(`${device} abre um texto`, await page.locator('article h1').count() === 1);
    await open('/publicacao/chimarrao-a-roda-de-mate');
    const also = page.getByRole('navigation', { name: 'Veja também' });
    check(`${device} "Veja também" com um a três links`, await also.count() === 1 && await also.getByRole('link').count() <= 3);
    const target = await also.getByRole('link').first().getAttribute('href');
    await also.getByRole('link').first().click(); await page.waitForURL(url => url.pathname === target);
    check(`${device} o link leva ao lugar certo`, await page.locator('h1').count() === 1);

    await open('/nossa-terra/ferramentas/peso-bovino-e-arrobas');
    await page.locator('main input').first().fill('450');
    check(`${device} ferramenta calcula`, /\d/.test(await page.locator('main [aria-live]').first().innerText()));
    await open('/jogos/jogo-da-velha');
    const cells = page.locator('main button');
    check(`${device} jogo carrega`, await cells.first().waitFor().then(() => true, () => false));
    await open('/agenda-regional');
    check(`${device} agenda vazia explica e oferece o formulário`, await page.locator('main a[href^="/divulgue-seu-evento"]').count() > 0);

    check(`${device} nenhum erro no navegador`, errors.length === 0, errors.slice(0, 4).join(' | '));
    check(`${device} nenhum pedido a outros sites`, outside.size === 0, [...outside].join(', '));
    await context.close();
}
await browser.close();
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo');
process.exit(failures ? 1 : 0);
