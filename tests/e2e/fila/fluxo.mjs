// Fila editorial no navegador (DESG-25). Só roda contra o ensaio de run.sh: publica textos no banco descartável.
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { chromium } from 'playwright';

const PORTAL = 'http://127.0.0.1:8131';
const FILA = `${PORTAL}/admin/fila-editorial`;
fs.mkdirSync('capturas-fila', { recursive: true });
const db = await mysql.createConnection({ host: '127.0.0.1', port: 8134, user: 'ensaio', password: 'ensaio', database: 'ensaio' });
const one = async (sql, ...args) => Object.values((await db.query(sql, args))[0][0])[0];
const published = () => one("select count(*) from publications where status = 'published'");

let passed = 0;
const failures = [];
const check = (name, ok, detail = '') => { ok ? passed++ : failures.push(name); console.log(ok ? 'OK   ' : 'FALHA', name, detail); };
const errors = [];

const browser = await chromium.launch();
async function login(name, width = 1280) {
    const context = await browser.newContext({ locale: 'pt-BR', viewport: { width, height: 900 } });
    await context.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('desgarrados-cookie-choice', 'essential-only'); });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${page.url()} ${error.message}`));
    page.on('console', message => message.type() === 'error' && errors.push(`${page.url()} ${message.text()}`));
    if (name) {
        await page.goto(`${PORTAL}/login`, { waitUntil: 'networkidle' });
        await page.locator('input[type=email]').fill(`${name}@exemplo.test`);
        await page.locator('input[type=password]').fill(process.env.SENHA);
        await Promise.all([page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/login') && response.status() < 400), page.locator('input[type=password]').press('Enter')]);
        await page.waitForLoadState('networkidle');
    }
    return page;
}
const shot = (page, name) => page.screenshot({ path: `capturas-fila/${name}.png` });
const queue = async (page, situation = '') => { await page.goto(FILA + (situation && `?situacao=${situation}`), { waitUntil: 'networkidle' }); };
const pick = (page, title) => page.getByRole('checkbox', { name: `Escolher ${title}`, exact: true });
const publish = page => page.getByRole('button', { name: /^Publicar \d+ textos?$/ });
const read = page => page.getByRole('checkbox', { name: /^Li os textos escolhidos/ });

const initial = await published();

// Permissões
for (const [name, label] of [[null, 'visitante'], ['leitora', 'conta comum'], ['jogadora', 'conta de jogos']]) {
    const page = await login(name);
    const before = errors.length;
    const response = await page.goto(FILA, { waitUntil: 'networkidle' });
    check(`${label} não vê a fila`, await page.getByRole('heading', { name: 'Fila editorial' }).count() === 0, `${response.status()} ${new URL(page.url()).pathname}`);
    const status = await page.evaluate(async url => (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '') }, body: JSON.stringify({ ids: [1], read: true }) })).status, FILA);
    check(`${label} não publica`, [401, 403].includes(status) || status === 200 && await published() === initial, status);
    errors.length = before; // 401/403 são o resultado esperado
    await page.context().close();
}
// Filtros, com a classificação versionada
const page = await login('editora');
const audit = {};
for (const [value, count] of [['pronto', 45], ['revisao_factual', 3], ['imagem', 27], ['direitos', 2], ['inadequado', 3]]) {
    await queue(page, value);
    const tab = page.locator('nav[aria-label="Situação"] a[aria-current=page]');
    const links = await page.locator('form li a').count();
    audit[value] = links;
    check(`filtro ${value}`, links === count && (await tab.textContent()).includes(`(${count})`), `${links} textos`);
    check(`filtro ${value}: só os prontos têm aprovação`, await publish(page).count() === (value === 'pronto' ? 1 : 0));
    await shot(page, `filtro-${value}`);
}
await queue(page, 'nao-existe');
check('filtro desconhecido volta aos prontos', await publish(page).count() === 1);
check('nenhum texto mudou depois da auditoria', await page.getByText('Mudou depois da auditoria').count() === 0);

// Aparência e acessibilidade
for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await queue(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    check(`${width} px: sem rolagem lateral e acessível`, overflow <= 0 && violations.length === 0, violations.map(item => `${item.id} ${item.nodes[0].target}`).join('; ') || `sobra ${overflow}`);
    await shot(page, `prontos-${width}`);
}

// Prévia, pelo editor
await page.locator('form li a').first().click();
await page.waitForURL(/\/edit$/);
await page.getByRole('button', { name: 'Pré-visualizar publicação' }).click();
await page.getByText('Pré-visualização privada').waitFor();
check('prévia mostra o texto sem publicar', (await page.locator('.editorial-body').innerText()).length > 500 && await published() === initial);
await shot(page, 'previa');

// Confirmação de leitura e aprovação individual
await queue(page);
check('sem escolha, o botão fica desligado', await publish(page).isDisabled());
const title = await page.locator('form li a').first().textContent();
await pick(page, title).check();
check('escolhido, mas sem a confirmação de leitura, segue desligado', await publish(page).isDisabled());
await read(page).check();
check('com a leitura confirmada, o botão liga', await publish(page).isEnabled());
const second = await page.locator('form li a').nth(1).textContent();
await pick(page, second).check();
check('mudar a escolha desfaz a confirmação de leitura', !(await read(page).isChecked()) && await publish(page).isDisabled());
await pick(page, second).uncheck();
await read(page).check();
let release;
await page.route(FILA, async route => { if (route.request().method() === 'POST') await new Promise(done => { release = done; }); await route.continue(); });
await publish(page).click();
await page.waitForTimeout(300);
check('durante o envio, o botão fica desligado', await publish(page).isDisabled());
release();
await page.getByText('1 texto publicado.').first().waitFor();
await page.unroute(FILA);
check('aprovação individual publica um só texto', await published() === initial + 1 && await page.getByRole('link', { name: title, exact: true }).count() === 0, title);
check('a versão anterior ficou no histórico', await one("select count(*) from publication_revisions r join publications p on p.id = r.publication_id where p.title = ? and json_unquote(json_extract(r.snapshot, '$.status')) = 'draft'", title) >= 1);
await shot(page, 'publicado-um');
const slug = await one('select slug from publications where title = ?', title);
const visitor = await login(null);
check('o texto aprovado abre no portal', (await visitor.goto(`${PORTAL}/publicacao/${slug}`)).status() === 200);

// Conexão perdida no envio
await queue(page);
await pick(page, second).check();
await read(page).check();
const before = errors.length;
await page.route(FILA, route => (route.request().method() === 'POST' ? route.abort() : route.continue()));
await publish(page).click();
await page.waitForTimeout(1000);
check('sem conexão, nada é publicado e a escolha continua na tela', await published() === initial + 1 && await pick(page, second).isChecked() && await publish(page).isEnabled());
errors.length = before;
await page.unroute(FILA);

// Atomicidade: o texto muda no banco com a página já aberta
const lote = page.getByRole('region', { name: /^Lote 2/ });
await queue(page);
await lote.getByRole('checkbox', { name: 'Escolher o lote' }).check();
const total = await lote.locator('li').count();
const last = await lote.locator('li a').last().textContent();
const body = await one('select body from publications where title = ?', last);
const refused = async (name, reason) => {
    await read(page).check();
    await publish(page).click();
    await page.getByRole('alert').filter({ hasText: reason }).waitFor();
    check(name, await published() === initial + 1, await page.getByRole('alert').filter({ hasText: reason }).first().textContent());
};
await db.query("update publications set body = concat(body, '<p>Mudança de outra pessoa.</p>') where title = ?", [last]);
await refused('um texto alterado na última hora barra o lote inteiro', 'Algum texto escolhido não está mais pronto');
await shot(page, 'lote-recusado');
await queue(page);
check('alterado depois da auditoria: aviso e caixa desligada', await pick(page, last).isDisabled() && await lote.getByText('Mudou depois da auditoria').count() === 1);
await lote.scrollIntoViewIfNeeded();
await shot(page, 'mudou-depois');
await db.query('update publications set body = ? where title = ?', [body, last]);

// Direitos autorais
await db.query("update publications set rights_status = 'pending' where title = ?", [last]);
await queue(page);
await lote.getByRole('checkbox', { name: 'Escolher o lote' }).check();
await refused('direito autoral sem aprovação barra o lote inteiro', last);
await shot(page, 'direitos-bloqueio');
await db.query("update publications set rights_status = 'approved' where title = ?", [last]);

// Lote
await queue(page);
await lote.getByRole('checkbox', { name: 'Escolher o lote' }).check();
await read(page).check();
await publish(page).click();
await page.getByText(`${total} textos publicados.`).first().waitFor();
check('aprovação em lote publica o lote inteiro', await published() === initial + 1 + total && await lote.count() === 0, `${total} textos`);

// Duas pessoas aprovam a mesma coisa
const other = await login('admin');
await Promise.all([queue(page), queue(other)]);
for (const person of [page, other]) { await pick(person, second).check(); await read(person).check(); }
await Promise.all([publish(page).click(), publish(other).click()]);
await page.waitForTimeout(2500);
check('duas aprovações simultâneas publicam uma vez', await published() === initial + 2 + total && await one("select count(*) from publication_revisions r join publications p on p.id = r.publication_id where p.title = ? and r.user_id in (select id from users where email in ('editora@exemplo.test', 'admin@exemplo.test'))", second) === 1);

// Estado vazio
await db.query("update publications set status = 'archived' where status = 'draft'").catch(() => db.query("update publications set deleted_at = now() where status = 'draft'"));
await queue(page);
check('fila vazia tem aviso e nenhum botão', await page.getByText('Nenhum rascunho nesta situação.').count() === 1 && await publish(page).count() === 0);
await shot(page, 'vazia');

check('nenhum erro do portal', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${passed} aprovadas, ${failures.length} falhas`, failures.join('; '));
await browser.close();
await db.end();
process.exit(failures.length ? 1 : 0);
