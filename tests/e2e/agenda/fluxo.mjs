// "Divulgue seu evento" de ponta a ponta (DESG-23.1). Cada rodada cria dados próprios, e termina com
// todos os pedidos decididos: pode rodar de novo no mesmo banco. Todos os dados são fictícios.
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { chromium } from 'playwright';

const PORTAL = 'http://127.0.0.1:8131';
const MAIL = 'http://127.0.0.1:8132';
const WIDTHS = [320, 390, 768, 1440];
const run = Date.now().toString(36);
const out = `capturas/${run}`;
fs.mkdirSync(out, { recursive: true });

// ---- Resultado e erros -------------------------------------------------------------------------------
let passed = 0;
const failures = [];
const check = (name, ok, detail = '') => {
    ok ? passed++ : failures.push(name);
    console.log(ok ? 'OK   ' : 'FALHA', name, detail);
};
// Todo erro do portal conta como falha. Um passo que provoca um erro de propósito diz qual espera, e só
// aquele, só ali: ele aparece na saída, e falha se não acontecer.
const errors = [];
const provoked = [];
let expected = null;
const record = text => {
    if (expected?.pattern.test(text)) { expected.seen++; provoked.push(text); } else errors.push(text);
};
async function provoking(name, pattern, step) {
    expected = { pattern, seen: 0 };
    await step();
    check(`erro provocado aparece: ${name}`, expected.seen > 0, `${expected.seen}x`);
    expected = null;
}

const requested = [];
const browser = await chromium.launch();
async function open(width = 390) {
    const context = await browser.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width, height: 900 } });
    // Só em páginas do portal: em about:blank não há localStorage, e o erro seria deste roteiro.
    await context.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('desgarrados-cookie-choice', 'essential-only'); });
    const page = await context.newPage();
    page.on('pageerror', error => record(`${page.url()} exceção: ${error.message}`));
    page.on('console', message => message.type() === 'error' && record(`${page.url()} console: ${message.text()}`));
    page.on('response', response => response.status() >= 400 && record(`${response.url()} resposta ${response.status()}`));
    page.on('request', request => requested.push(`${request.url()} ${request.headers().referer ?? ''}`));
    return page;
}
/** Vai a um endereço e só segue com a página certa, hidratada. */
async function go(page, path, heading) {
    const url = path.startsWith('http') ? path : PORTAL + path;
    // O link do e-mail pode só trocar a parte depois de "#": uma página vazia no meio obriga a carregar.
    if (url.includes('#')) await page.goto('about:blank');
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    if (response.status() !== 200) throw new Error(`${path} respondeu ${response.status()}`);
    await page.getByRole('heading', { level: 1, name: heading }).waitFor();
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
async function usable(page, name) {
    const found = (await new AxeBuilder({ page }).analyze()).violations.map(item => `${item.id}: ${item.nodes[0].html.slice(0, 120)}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`acessível, com contraste e sem rolagem lateral: ${name}`, found.length === 0 && overflow <= 0, `sobra ${Math.max(0, overflow)}px ${found.join(' | ')}`);
}

// ---- E-mail e banco do ensaio ------------------------------------------------------------------------
const db = await mysql.createConnection({ host: '127.0.0.1', port: 8134, user: 'ensaio', password: 'ensaio', database: 'ensaio' });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const inbox = async to => (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json()).messages;
async function mail(to, subject, count = 1) {
    for (let attempt = 0; attempt < 60; attempt++) {
        const found = (await inbox(to)).filter(message => subject.test(message.Subject));
        if (found.length >= count) return (await fetch(`${MAIL}/api/v1/message/${found[0].ID}`)).json();
        await wait(500);
    }
    throw new Error(`sem e-mail "${subject}" para ${to}`);
}
const CONFIRM = /^Confirme/;
const link = message => message.Text.match(/http:\/\/\S+/)[0];
const decisions = [];

// ---- Passos ------------------------------------------------------------------------------------------
const WORDS = ['Aurora', 'Bugio', 'Coxilha', 'Cacimba', 'Figueira', 'Galpão', 'Invernada', 'Jerivá', 'Laranjal', 'Minuano', 'Pitangueira', 'Querência', 'Restinga', 'Sanga', 'Taquara', 'Umbu', 'Várzea', 'Cerração', 'Sesmaria', 'Tapera'];
const pick = list => list[Math.floor(Math.random() * list.length)];
const three = () => [...WORDS].sort(() => Math.random() - 0.5).slice(0, 3).join(' ');
const [[town]] = await db.query("select name from territorial_units t where unit_type = 'municipality' and state_code = 'RS' and not exists (select 1 from regional_events e where e.municipality_code = t.ibge_code) and (select count(*) from territorial_units o where o.name = t.name and o.state_code = 'RS') = 1 order by rand() limit 1");
const event = { name: `${three()} ${run}`, city: town.name, venue: `Parque ${three()}`, start: '2026-12-30', end: '2026-12-31' };
const address = kind => `${kind}-${run}@exemplo.test`;

async function fill(page, values) {
    await page.waitForFunction(() => document.querySelectorAll('#event-municipality_code option').length > 100);
    await page.fill('#event-name', values.name);
    await page.selectOption('#event-municipality_code', { label: values.city });
    await page.selectOption('#event-category', { label: 'Bailes e fandangos' });
    await page.fill('#event-venue', values.venue);
    await page.fill('#event-starts_on', values.start);
    await page.fill('#event-ends_on', values.end ?? '');
    await page.fill('#event-contact_email', values.email);
}
const preview = page => page.getByRole('button', { name: 'Conferir antes de enviar' }).click();
const send = page => page.getByRole('button', { name: 'Enviar para análise' }).click();
async function confirm(page, url) {
    await go(page, url, 'Confirme o seu envio');
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await page.waitForURL(/recebido/);
}
async function submit(values) {
    const page = await open();
    await go(page, '/divulgue-seu-evento', 'Divulgue seu evento');
    await fill(page, values);
    await preview(page);
    await send(page);
    await page.waitForURL(/verifique-seu-email/);
    await confirm(page, link(await mail(values.email, CONFIRM)));
    await page.context().close();
}
const editor = await open(1280);
await go(editor, '/login', /./);
await editor.fill('[name=email]', 'editora@exemplo.test');
await editor.fill('[name=password]', process.env.SENHA);
await editor.click('button[type=submit]');
await editor.waitForURL(/\/admin/);
async function review(name) {
    await go(editor, '/admin/regional-events?fila=comunidade', 'Agenda regional');
    await editor.locator('li', { hasText: name }).getByRole('link', { name: 'Analisar' }).click();
    await editor.waitForURL(/\/admin\/agenda\/envios\/\d+/);
    await editor.getByRole('heading', { name: 'Histórico' }).waitFor();
    await editor.waitForLoadState('networkidle');
}
/** A largura da imagem, depois de carregada (0 se falhar). */
const loaded = image => image.evaluate(async item => { await item.decode().catch(() => {}); return item.naturalWidth; });
const similar = () => editor.getByRole('heading', { name: 'Possíveis duplicidades' });
/** A pessoa recebe uma mensagem, com o que aconteceu, e sem nada do que é interno. */
async function told(to, subject, says, opens) {
    const message = await mail(to, subject);
    const links = message.Text.match(/http:\/\/\S+/g) ?? [];
    check(`aviso "${message.Subject}"`, says.test(message.Text) && !/MOTIVO-INTERNO|Editora|confirmar#/.test(message.Text) && !message.Text.includes('@exemplo.test'), links[0] ?? 'sem link');
    if (opens) {
        const page = await open();
        const response = await page.goto(links[0], { waitUntil: 'networkidle' });
        check('o link do aviso abre a página pública', response.status() === 200 && links.length === 1);
        await page.context().close();
    } else check('aviso sem link', links.length === 0);
    decisions.push(to);
    return message;
}

// ==== 1. Larguras, contraste e rolagem ================================================================
for (const width of WIDTHS) {
    const page = await open(width);
    for (const [path, heading] of [['/divulgue-seu-evento', 'Divulgue seu evento'], ['/divulgue-seu-evento/verifique-seu-email', 'Falta confirmar o e-mail'], ['/divulgue-seu-evento/confirmar', 'Confirme o seu envio'], ['/divulgue-seu-evento/recebido', /Recebemos/], ['/agenda-regional', /Agenda/]]) {
        await go(page, path, heading);
        await usable(page, `${width}px ${path}`);
    }
    await go(page, '/divulgue-seu-evento', 'Divulgue seu evento');
    await fill(page, { ...event, email: address('previa') });
    await preview(page);
    await usable(page, `${width}px prévia`);
    await page.context().close();
}

// ==== 2. Sem duplicidade: teclado, erros, imagens, link e confirmação =================================
{
    const page = await open();
    await go(page, '/divulgue-seu-evento', 'Divulgue seu evento');
    await page.focus('#event-name');
    const stops = [];
    for (let press = 0; press < 40; press++) {
        await page.keyboard.press('Tab');
        // No botão do calendário, dentro do campo, quem desenha o contorno é o próprio navegador.
        stops.push(await page.evaluate(() => { const item = document.activeElement; const style = getComputedStyle(item); return { id: item.id || item.getAttribute('name') || item.textContent.trim(), seen: (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none' || !item.matches(':focus') }; }));
        if (stops.at(-1).id.startsWith('Conferir')) break;
    }
    check('teclado: vai do nome ao botão sem passar pela armadilha', stops.at(-1).id.startsWith('Conferir') && !stops.some(stop => stop.id === 'website'), `${stops.length} paradas`);
    check('teclado: o foco é visível em todas as paradas', stops.every(stop => stop.seen), stops.filter(stop => !stop.seen).map(stop => stop.id).join(', '));
    await page.keyboard.press('Enter');
    check('campo obrigatório vazio recebe o foco', await page.evaluate(() => document.activeElement.id) === 'event-name');

    const email = address('envio');
    await fill(page, { ...event, email });
    const kept = async () => await page.inputValue('#event-name') === event.name && await page.inputValue('#event-contact_email') === email && await page.inputValue('#event-venue') === event.venue;
    const choose = (name, bytes, mimeType = 'image/jpeg') => page.setInputFiles('#event-image', { name, mimeType, buffer: bytes });
    // Uma foto de verdade, com mais de 2 MB; completada com zeros, chega ao tamanho exato do limite.
    const photo = Buffer.from(await page.evaluate(() => {
        const canvas = document.createElement('canvas'); canvas.width = 2200; canvas.height = 1500;
        const draw = canvas.getContext('2d'); const pixels = draw.createImageData(2200, 1500);
        for (let at = 0; at < pixels.data.length; at += 4) { const noise = Math.random() * 90; pixels.data[at] = 60 + noise; pixels.data[at + 1] = 110 + noise; pixels.data[at + 2] = 80 + noise; pixels.data[at + 3] = 255; }
        draw.putImageData(pixels, 0, 0); draw.fillStyle = '#f7f2e6'; draw.fillRect(300, 550, 1600, 400); draw.fillStyle = '#1f4d3a'; draw.font = '150px serif'; draw.fillText('Cartaz fictício', 620, 800);
        return canvas.toDataURL('image/jpeg', 0.98).split(',')[1];
    }), 'base64');
    const LIMIT = 5 * 1024 * 1024;
    const sized = bytes => Buffer.concat([photo, Buffer.alloc(bytes - photo.length)]);

    await choose('grande.jpg', sized(LIMIT + 1));
    check('um byte acima: recusada na hora, em português, com os campos preservados', await page.getByText('A imagem tem mais de 5 MB. Escolha uma menor.').isVisible() && await kept() && await page.inputValue('#event-image') === '');
    await choose('animada.gif', Buffer.from('GIF89a'), 'image/gif');
    check('formato recusado na hora', await page.getByText('Escolha um arquivo JPEG, PNG ou WebP.').isVisible());

    // Um navegador que não conferisse o tamanho: o arquivo inteiro vai ao servidor.
    const bypass = async (name, bytes) => {
        await page.evaluate(() => { window.realSize ??= Object.getOwnPropertyDescriptor(Blob.prototype, 'size'); Object.defineProperty(File.prototype, 'size', { configurable: true, get: () => 1000 }); });
        await choose(name, bytes);
        await page.evaluate(() => { delete File.prototype.size; });
        await page.check('#event-image_rights');
        await preview(page);
        await send(page);
    };
    await bypass('um-byte-acima.jpg', sized(LIMIT + 1));
    await page.locator('#event-image-error').waitFor();
    check('um byte acima, no servidor: mensagem ao lado do campo e dados preservados', await page.locator('#event-image-error').textContent() === 'A imagem pode ter até 5 MB.' && await kept());
    check('o foco vai ao campo com erro', await page.evaluate(() => document.activeElement.id) === 'event-image');
    await shot(page, 'imagem-acima-do-limite-390');
    await provoking('413 do servidor', / resposta 413$|status of 413/, async () => {
        await bypass('nove-megabytes.jpg', sized(9 * 1024 * 1024));
        await page.getByText('O envio ficou grande demais. Escolha uma imagem de até 5 MB, ou envie sem imagem.').waitFor();
    });
    await shot(page, 'http-413-390');
    await page.getByRole('button', { name: 'Voltar e corrigir' }).click();
    check('depois do 413 os campos continuam preenchidos', await kept());

    await choose('falsa.png', Buffer.from('isto não é uma imagem'), 'image/png');
    await page.check('#event-image_rights');
    await preview(page);
    await send(page);
    await page.locator('#event-image-error').waitFor();
    check('arquivo falso recusado pelo servidor', await kept(), await page.locator('#event-image-error').textContent());

    await page.reload({ waitUntil: 'networkidle' });
    check('recarregar devolve os dados públicos, e não o e-mail', await page.inputValue('#event-name') === event.name && await page.inputValue('#event-contact_email') === '');
    await page.fill('#event-contact_email', email);
    await choose('cartaz.jpg', sized(LIMIT));
    await page.check('#event-image_rights');
    await preview(page);
    await page.getByAltText('Prévia da imagem escolhida').waitFor();
    await shot(page, 'previa-390');
    await provoking('sem rede', /ERR_INTERNET_DISCONNECTED/, async () => {
        await page.context().setOffline(true);
        await send(page);
        await page.getByText(/Não deu para enviar agora/).waitFor();
        await page.context().setOffline(false);
    });
    await send(page);
    await page.waitForURL(/verifique-seu-email/);
    check(`imagem no limite exato aceita (${LIMIT} bytes; foto original de ${photo.length})`, photo.length > 2 * 1024 * 1024);

    const first = link(await mail(email, CONFIRM));
    await page.fill('#resend-email', email);
    await page.getByRole('button', { name: 'Enviar outro link' }).click();
    await page.getByText(/O link anterior deixa de valer/).waitFor();
    await mail(email, CONFIRM, 2);
    const second = link(await mail(email, CONFIRM, 2));
    const refused = async (url, text) => { await go(page, url, 'Confirme o seu envio'); await page.getByRole('button', { name: 'Confirmar', exact: true }).click(); await page.getByText(text).waitFor(); };
    await refused(first, /Este link não vale mais/);
    check('link trocado por outro não vale', first !== second);
    // Passa do prazo de 24 horas, e depois volta, só no banco do ensaio.
    const hash = 'token_hash = sha2(?, 256)';
    const token = second.split('#')[1];
    await db.query(`update event_submissions set token_expires_at = token_expires_at - interval 25 hour where ${hash}`, [token]);
    await refused(second, /Este link venceu/);
    check('link vencido é recusado e oferece outro', await page.getByRole('button', { name: 'Enviar outro link' }).isVisible());
    await shot(page, 'link-vencido-390');
    await db.query(`update event_submissions set token_expires_at = token_expires_at + interval 25 hour where ${hash}`, [token]);
    await go(page, second, 'Confirme o seu envio');
    check('o token sai do endereço', !page.url().includes('#'));
    await usable(page, '390px confirmação com link');
    await page.getByRole('button', { name: 'Confirmar', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/recebido/);
    check('confirma pelo teclado', await page.getByRole('heading', { name: 'Recebemos seu evento para revisão' }).isVisible());
    await refused(second, /Este link não vale mais/);
    check('link reutilizado é recusado', true);
    check('token fora de todos os pedidos e do Referer', !requested.some(item => item.includes(token)));
    for (const path of ['/', '/agenda-regional', `/agenda-regional?q=${run}`, `/busca/sugestoes?q=${run}`, '/sitemap.xml']) {
        const html = await (await page.request.get(PORTAL + path)).text();
        check(`pendente não aparece em ${path.split('?')[0]}`, !html.includes(event.name) && !html.includes(email));
    }
    await page.context().close();
}

// ==== 3. Aprovação sem duplicidade e página pública ===================================================
await review(event.name);
check('sem eventos parecidos: nada a comparar', await similar().count() === 0);
check('a redação vê o contato e a imagem privada', await editor.getByText(address('envio')).isVisible() && await loaded(editor.getByAltText('Imagem enviada com o evento')) === 1600);
await usable(editor, 'análise no painel');
await editor.fill('#event-organizer', 'Organização fictícia');
await editor.getByRole('button', { name: 'Aprovar e publicar' }).click();
await editor.getByText('Evento publicado na agenda.').first().waitFor();
const published = await told(address('envio'), /aprovado/, /aprovou o seu evento/, true);
const path = new URL(link(published)).pathname;
for (const width of WIDTHS) {
    const page = await open(width);
    await go(page, path, event.name);
    await usable(page, `${width}px evento publicado`);
    if (width === 390) {
        const html = await page.content();
        check('página pública com a imagem, sem o contato', await loaded(page.locator('main img[alt^="Imagem de divulgação"]')) > 0 && !html.includes('@exemplo.test') && html.includes('Organização fictícia'));
        await shot(page, 'evento-publicado-390');
    }
    await go(page, `${path}/corrigir`, 'Informar correção ou cancelamento');
    await usable(page, `${width}px correção`);
    await page.context().close();
}

// ==== 4. Com duplicidade: mesmo local e outro nome; depois o mesmo evento =============================
const other = { name: `${three()} outro ${run}`, city: event.city, venue: `  ${event.venue.toUpperCase()}, ${event.city} - RS`, start: '2026-12-31', email: address('mesmo-local') };
await submit(other);
await review(other.name);
check('mesmo local com outro nome: motivo e diferenças na tela', await similar().isVisible() && await editor.getByText('Mesmo local, mesmo município, datas que se cruzam').isVisible() && await editor.getByRole('row', { name: /^Nome/ }).isVisible());
await usable(editor, 'comparação no painel');
await shot(editor, 'painel-comparacao');
await editor.getByRole('button', { name: 'Aprovar e publicar' }).click();
await editor.getByText(/Compare antes com:/).waitFor();
check('não publica sem a comparação explícita', (await db.query('select count(*) total from regional_events where name = ?', [other.name]))[0][0].total === 0);
await editor.getByLabel(/Comparei com os eventos parecidos/).check();
await editor.getByRole('button', { name: 'Aprovar e publicar' }).click();
await editor.getByText('Evento publicado na agenda.').first().waitFor();
await told(other.email, /aprovado/, /aprovou o seu evento/, true);

const again = { ...event, name: `${event.name} (de novo)`, email: address('repetido') };
await submit(again);
await review(again.name);
check('nome parecido também é motivo', await editor.getByText('Nome parecido, Mesmo local', { exact: false }).isVisible());
await editor.locator('li', { has: editor.getByRole('link', { name: event.name, exact: true }) }).getByRole('button', { name: 'É este: vincular' }).click();
await editor.getByText('Envio vinculado ao evento existente.').first().waitFor();
await told(again.email, /já era conhecido/, /já estava na agenda/, true);

// ==== 5. Rejeição =====================================================================================
const refusedEvent = { name: `${three()} recusado ${run}`, city: event.city, venue: `Galpão ${three()}`, start: '2027-03-06', email: address('recusado') };
await submit(refusedEvent);
await review(refusedEvent.name);
await editor.getByLabel(/motivo interno/).fill('MOTIVO-INTERNO fictício');
await editor.getByRole('button', { name: 'Rejeitar envio' }).click();
await editor.getByText('Envio rejeitado. O motivo fica só no painel.').first().waitFor();
await told(refusedEvent.email, /Resposta/, /decidiu não publicar/, false);
await editor.reload({ waitUntil: 'networkidle' });
check('o painel mostra que o aviso saiu', await editor.getByText(/Aviso da decisão por e-mail: entregue ao servidor/).isVisible());
await shot(editor, 'painel-rejeitado');

// ==== 6. Correção e cancelamento ======================================================================
// Um valor só desta rodada: o de outra poderia aparecer entre os eventos relacionados.
const street = `Rua Fictícia ${run}`;
for (const [kind, button, done, subject, says] of [
    ['correcao', 'Aplicar os campos marcados', 'Correção aplicada ao evento.', /correção foi aceita/, /atualizou o evento/],
    ['cancelamento', 'Marcar o evento como cancelado', 'Evento marcado como cancelado.', /cancelamento foi registrado/, /marcou o evento como cancelado/],
]) {
    const page = await open();
    await go(page, path, event.name);
    await page.getByRole('link', { name: 'Informar correção ou cancelamento' }).click();
    await page.waitForURL(/corrigir/);
    await page.waitForLoadState('networkidle');
    if (kind === 'correcao') await page.fill('#event-address', street); else await page.check('input[value=cancellation]');
    await page.fill('#event-justification', 'Informação fictícia para o ensaio.');
    await page.fill('#event-contact_email', address(kind));
    await send(page);
    await page.waitForURL(/verifique-seu-email/);
    await confirm(page, link(await mail(address(kind), CONFIRM)));
    await go(page, path, event.name);
    const changed = text => (kind === 'correcao' ? text.includes(street) : text.includes('foi cancelado'));
    check(`${kind}: nada muda antes da decisão`, !changed(await page.locator('main').textContent()));
    await review(event.name);
    await usable(editor, `${kind} no painel`);
    await editor.getByRole('button', { name: button }).click();
    await editor.getByText(done).first().waitFor();
    await told(address(kind), subject, says, true);
    await go(page, path, event.name);
    check(`${kind}: aparece na página pública`, changed(await page.locator('main').textContent()));
    if (kind === 'cancelamento') await shot(page, 'evento-cancelado-390');
    await page.context().close();
}

// ==== 7. Contas finais ================================================================================
await wait(3000);
for (const to of decisions) {
    const all = await inbox(to);
    const notices = all.filter(message => !CONFIRM.test(message.Subject)).length;
    check(`uma só mensagem de decisão para ${to.replace(`-${run}`, '')}`, notices === 1, `${all.length} no total`);
}
const [[left]] = await db.query("select (select count(*) from event_submissions where state = 'review' or state = 'awaiting_email') waiting, (select count(*) from event_submission_notices where state <> 'sent') unsent, (select count(*) from failed_jobs) failed, (select count(*) from jobs) queued");
check('todos os pedidos decididos, todos os avisos entregues e nenhuma tarefa com falha', Object.values(left).every(value => Number(value) === 0), JSON.stringify(left));
check('nenhum erro do portal', errors.length === 0, [...new Set(errors)].slice(0, 6).join(' || '));
console.log(`\nRodada ${run}: ${passed} aprovadas, ${failures.length} falhas. Erros provocados: ${provoked.length}. Capturas em ${out}`);
failures.forEach(name => console.log('  -', name));
await db.end();
await browser.close();
process.exit(failures.length ? 1 : 0);
