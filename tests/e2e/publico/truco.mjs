// Carregamento do Truco no celular (DESG-25): N cargas seguidas sem cache e falhas provocadas nos arquivos. Uso:
//   docker run --rm --init --shm-size=1g --network host -e BASE=http://IP:8000 -v "$PWD/tests/e2e/publico:/fonte:ro" mcr.microsoft.com/playwright:v1.57.0-noble \
//     sh -ec 'mkdir /tmp/w && cd /tmp/w && cp /fonte/truco.mjs . && npm i --silent playwright@1.57.0 && node truco.mjs'
// Sem --shm-size o Chromium do container fica só com 64 MB em /dev/shm e perde pedidos (ERR_INSUFFICIENT_RESOURCES).
import http from 'node:http';
import { chromium, firefox, webkit } from 'playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8000';
const URL_TRUCO = `${BASE}/jogos/truco-gaucho`;
// Um proxy que derruba a conexão de verdade: a interceptação do Playwright esconde o cache de falhas do WebKit.
const FAULTY = 'http://127.0.0.1:8998/jogos/truco-gaucho';
let target = '/truco-game-';
let brokenUntil = 0; // o Firefox repete sozinho uma conexão perdida: a falha dura um tempo, e não um pedido
let offline = false;
http.createServer((request, response) => {
    if (offline || (request.url.includes(target) && Date.now() < brokenUntil)) return request.socket.destroy();
    const upstream = http.request(BASE + request.url, { method: request.method, headers: request.headers }, answer => { response.writeHead(answer.statusCode, answer.headers); answer.pipe(response); });
    upstream.on('error', () => response.destroy());
    request.pipe(upstream);
}).listen(8998, '127.0.0.1');
const N = Number(process.env.N ?? 20);
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'ok   ' : 'FALHA'} ${name}${detail === '' ? '' : ` | ${detail}`}`); };

async function phone(browser, name, storageState) {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, locale: 'pt-BR', storageState, ...(name === 'firefox' ? {} : { isMobile: true }) });
    const page = await context.newPage();
    page.bad = [];
    page.loads = 0;
    page.on('requestfailed', request => page.bad.push(`${request.url().split('/').pop()} ${request.failure()?.errorText}`));
    page.on('pageerror', error => page.bad.push(error.message));
    page.on('request', request => { if (request.isNavigationRequest()) page.loads++; });
    await page.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({ type: 'layout-shift', buffered: true }); } catch { /* só o Chromium mede */ } });
    return page;
}
const game = page => page.getByRole('button', { name: 'Reiniciar partida' });
const failure = page => page.getByRole('button', { name: 'Tentar novamente' });
const cls = page => page.evaluate(() => window.__cls);

const chrome = await chromium.launch();
for (let i = 1; i <= N; i++) {
    const page = await phone(chrome, 'chromium');
    const start = Date.now();
    const status = (await page.goto(URL_TRUCO)).status();
    const ready = await game(page).waitFor({ timeout: 30000 }).then(() => true, () => false);
    const ms = Date.now() - start;
    await page.waitForTimeout(500);
    const shift = await cls(page);
    check(`carga ${i}/${N}`, status === 200 && ready && shift < 0.1 && page.bad.length === 0 && page.loads === 1, `${ms} ms, CLS ${shift.toFixed(3)}, falhas ${page.bad.length}`);
    await page.context().close();
}
await chrome.close();

for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
    const browser = await type.launch();
    // Um contexto por cenário: um arquivo já guardado no cache não falharia.
    const first = await phone(browser, name);
    await first.goto(FAULTY);
    await game(first).waitFor();
    await first.waitForTimeout(300);
    const state = await first.context().storageState();
    const saved = target => target.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const before = await saved(first);
    const keys = JSON.parse(before).length;

    let page;
    for (const [file, label] of [['/truco-game-', 'arquivo do jogo'], ['/table-shell-', 'arquivo compartilhado'], ['/feature-', 'arquivo da página']]) {
        target = file;
        brokenUntil = Date.now() + 900;
        page = await phone(browser, name, state);
        page.loads = 0;
        await page.goto(FAULTY, { waitUntil: 'commit' });
        await page.waitForTimeout(500);
        check(`${name}, ${label}: durante a falha o esqueleto continua`, await page.locator('[aria-busy=true]').count() > 0 && await failure(page).count() === 0);
        await game(page).waitFor({ timeout: 20000 }).catch(() => {});
        check(`${name}, ${label}: falha passageira se recupera com uma recarga`, await game(page).count() === 1 && page.loads === 2, `cargas ${page.loads}`);
        check(`${name}, ${label}: partida e preferências preservadas`, keys > 0 && await saved(page) === before, `${keys} chave(s)`);
    }

    target = '/truco-game-';
    brokenUntil = Infinity;
    page = await phone(browser, name, state);
    page.loads = 0;
    await page.goto(FAULTY);
    await failure(page).waitFor({ timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(6000);
    check(`${name}: falha contínua para no botão, sem repetir recargas`, await failure(page).count() === 1 && page.loads === 2, `cargas ${page.loads}`);
    if (name === 'chromium') check(`${name}: o aviso não desloca a página`, await cls(page) < 0.1, `CLS ${(await cls(page)).toFixed(3)}`);
    offline = true;
    await failure(page).click();
    check(`${name}: sem resposta do site, avisa e não perde a página`, await page.getByText('Ainda sem resposta do site').waitFor({ timeout: 5000 }).then(() => true, () => false));
    if (process.env.FOTO && name === 'chromium') await page.screenshot({ path: process.env.FOTO });
    offline = false;
    brokenUntil = 0;
    await failure(page).click();
    await game(page).waitFor({ timeout: 20000 }).catch(() => {});
    check(`${name}: "Tentar novamente" abre o jogo com a partida guardada`, await game(page).count() === 1 && await saved(page) === before);
    await browser.close();
}
console.log(failures ? `${failures} falha(s)` : 'Tudo certo');
process.exit(failures ? 1 : 0);
