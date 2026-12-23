// Odolnost synchronizacie: dve okna naraz, velke stahovanie, plne ulozisko, chybajuce ulozisko suborov, stratena odpoved servera.
const { test, expect, chromium } = require('@playwright/test');
const { server, device } = require('./server');
test.describe.configure({ mode: 'parallel', timeout: 60000 });

let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

const ready = d => d.page.waitForFunction(() => { const D = (window.__mod || window.__stavba || {}).D; return D && D.status.state !== 'sync' && D.status.state !== 'local'; });
const sync = d => d.page.evaluate(() => window.__mod.D.sync().then(() => window.__mod.D.status.state));
const pocet = d => d.page.evaluate(() => window.__mod.D.list('tasks').length);
const naplnit = (S, n) => { for (let i = 0; i < n; i++) S.docs.push({ user_id: 'user-a', col: 'elsys:tasks', id: 'r' + String(i).padStart(4, '0'), data: { id: 'r' + String(i).padStart(4, '0'), title: 'Úloha ' + i }, deleted: false, updated_at: S.stamp() }); };

test('velke stahovanie: zapis z druheho okna uprostred nesposobi stratu riadkov', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a); naplnit(S, 1500);
  await a.page.evaluate(() => { const f = window.fetch; window.fetch = async (u, o) => { if (/col=like/.test(u) && !/offset=0(&|$)/.test(u)) window.dispatchEvent(new StorageEvent('storage', { key: 'elsys.docs' })); return f(u, o); }; });
  expect(await sync(a)).toBe('ok'); expect(await pocet(a)).toBe(1500); expect(a.errors).toEqual([]); await a.close();
});

test('velke stahovanie: riadok zmeneny inym zariadenim pocas stahovania neposunie ostatne mimo stranky', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a); naplnit(S, 1500);
  await a.page.exposeFunction('zmenRiadok', () => { S.docs.find(r => r.id === 'r0003').updated_at = S.stamp(); });
  await a.page.evaluate(() => { const f = window.fetch; let raz = false; window.fetch = async (u, o) => { if (!raz && /col=like/.test(u) && !/offset=0(&|$)/.test(u)) { raz = true; await window.zmenRiadok(); } return f(u, o); }; });
  expect(await sync(a)).toBe('ok'); expect(await pocet(a)).toBe(1500); expect(a.errors).toEqual([]); await a.close();
});

test('plne ulozisko: stiahnute udaje sa neoznacia za ulozene a upozornenie pride len raz', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a);
  let hlasky = 0; a.page.on('dialog', () => { hlasky++; });
  naplnit(S, 3);
  await a.page.evaluate(() => { const s = Storage.prototype.setItem; window.__plne = true; Storage.prototype.setItem = function (k, v) { if (window.__plne && k === 'elsys.docs') throw new DOMException('plne', 'QuotaExceededError'); return s.call(this, k, v); }; });
  expect(await sync(a)).toBe('err'); expect(await a.page.evaluate(() => window.__mod.D.status.text)).toContain('plné');
  await sync(a); await sync(a); expect(hlasky).toBe(1);
  await a.page.reload(); await ready(a); await expect.poll(() => sync(a)).toBe('ok'); expect(await pocet(a)).toBe(3); await a.close();
});

test('chybajuce ulozisko suborov: velky subor sa neposiela dookola, stav to povie a po zapnuti sa nahra', async () => {
  const S = server(), a = await device(browser, S, 'a'); S.noBucket = true; await a.open('elsys.html'); await ready(a);
  await a.page.evaluate(async () => { const D = window.__mod.D, e = await D.entry(new File(['obsah dokladu'], 'doklad.txt', { type: 'text/plain' })); D.put('tasks', { id: 'f1', title: 'S prílohou', files: [e] }); });
  await sync(a); await sync(a); await sync(a);
  const pokusy = () => S.calls.filter(c => c.m === 'POST' && /\/storage\//.test(c.p)).length;
  expect(pokusy()).toBe(1); expect(S.docs.find(r => r.id === 'f1').data.title).toBe('S prílohou');
  expect(await a.page.evaluate(() => window.__mod.D.status.text)).toMatch(/prílohy/i);
  S.noBucket = false; await a.page.reload(); await ready(a); await expect.poll(() => sync(a)).toBe('ok'); await expect.poll(() => Object.keys(S.files).length).toBe(1);
  expect(await a.page.evaluate(() => window.__mod.D.status.text)).toBe('Uložené'); expect(a.errors).toEqual([]); await a.close();
});

test('sklad: ked sa odpoved servera strati, pohyb sa neodpocita dvakrat', async () => {
  const S = server(); const add = (col, id, data) => S.klima.push({ col, id, data, updated_at: S.stamp() });
  add('app', 'settings', { company: 'Test s.r.o.', counter: 7 }); add('app', 'sklad', { items: [{ id: 's1', name: 'Rúrka 1/4', unit: 'm', stock: 10, cat: 'Materiál', buy: 2, sell: 4 }], log: [], locs: [], suppliers: [] });
  const a = await device(browser, S, 'a', { klima: true }); await a.open('klima-office.html'); await a.page.waitForFunction(() => typeof window.eval('S') !== 'undefined' && window.eval('S').loaded);
  S.lostReply = 'rpc/sklad_adjust';
  await a.page.evaluate(() => (0, eval)('(async()=>{const it=S.sklad.items[0];it.stock-=3;skLog(it,-3,"test");await skSave()})()'));
  const sklad = () => S.klima.find(r => r.id === 'sklad').data;
  expect(sklad().items[0].stock).toBe(7);                       // server pohyb zapisal, len odpoved neprisla
  await a.page.evaluate(() => (0, eval)('Cloud.tick()'));
  await expect.poll(() => a.page.evaluate(() => TMSKlima.pending())).toBe(0);
  expect(sklad().items[0].stock).toBe(7); expect(sklad().log.length).toBe(1);
  expect(await a.page.evaluate(() => (0, eval)('S.sklad.items[0].stock'))).toBe(7); await a.close();
});

test('kalendar: plne ulozisko upozorni a stiahnute udalosti sa neoznacia za ulozene; velke stahovanie je cele', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('calendar.html'); await a.page.waitForFunction(() => window.TMS && TMS.status.state === 'ok');
  let hlasky = 0; a.page.on('dialog', () => { hlasky++; });
  for (let i = 0; i < 1200; i++) S.events.push({ user_id: 'user-a', id: 'e' + i, module: 5, title: 'U' + i, starts_at: '2026-12-28T08:00:00.000Z', ends_at: '2026-12-28T09:00:00.000Z', all_day: false, source: 'manual', deleted: false, updated_at: S.stamp() });
  await a.page.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'tms.events') throw new DOMException('plne', 'QuotaExceededError'); return s.call(this, k, v); };
    const f = window.fetch; window.fetch = async (u, o) => { if (/rest\/v1\/events\?select/.test(u) && !/offset=0(&|$)/.test(u)) window.dispatchEvent(new StorageEvent('storage', { key: 'tms.events' })); return f(u, o); }; });
  await a.page.evaluate(() => TMS.sync()); await expect.poll(() => a.page.evaluate(() => TMS.status.text)).toContain('plné');
  await a.page.evaluate(() => TMS.sync()); expect(hlasky).toBe(1);
  await a.page.reload(); await expect.poll(() => a.page.evaluate(() => TMS.sync().then(() => TMS.status.state))).toBe('ok');
  expect(await a.page.evaluate(() => JSON.parse(localStorage.getItem('tms.events')).length)).toBe(1200); await a.close();
});

test('stovky terminov z modulu sa do kalendara zapisu naraz, nie po jednom', async () => {
  const S = server(), a = await device(browser, S, 'a', { off: true, ls: { 'elsys.docs': Array.from({ length: 300 }, (_, i) => ({ col: 'tasks', id: 't' + i, updated_at: '2026-12-01T00:00:00Z', deleted: false, data: { id: 't' + i, title: 'Úloha ' + i, progress: 0, due: '2027-01-' + String(i % 28 + 1).padStart(2, '0') } })) } });
  await a.page.addInitScript(() => { const s = Storage.prototype.setItem; window.__zapisy = 0; Storage.prototype.setItem = function (k, v) { if (k === 'tms.events') window.__zapisy++; return s.call(this, k, v); }; });
  await a.open('elsys.html');
  await expect.poll(() => a.page.evaluate(() => TMS.events.bySource('elsys').length)).toBe(300);
  expect(await a.page.evaluate(() => window.__zapisy)).toBeLessThan(4);
  expect(await a.page.evaluate(() => JSON.parse(localStorage.getItem('tms.events')).length)).toBe(300);
  // zmazane ulohy z kalendara zmiznu a zmena nazvu sa prenesie
  await a.page.evaluate(() => { const D = window.__mod.D; D.del('tasks', 't0'); D.put('tasks', Object.assign({}, D.get('tasks', 't1'), { title: 'Premenovaná' })); });
  await expect.poll(() => a.page.evaluate(() => TMS.events.bySource('elsys').filter(e => /Premenovaná/.test(e.title)).length + '/' + TMS.events.bySource('elsys').length)).toBe('1/299');
  expect(a.errors).toEqual([]); await a.close();
});

test('mapa: ked sa kniznica bez internetu nenacita, po navrate siete ju dalsie otvorenie skusi znova', async () => {
  const S = server(), a = await device(browser, S, 'a', { klima: true }); let pokusy = 0, ide = false;
  await a.context.route(/leaflet(\.min)?\.js/, r => { pokusy++; return ide ? r.fulfill({ contentType: 'text/javascript', body: 'window.L={map:()=>{window.__mapa=1;throw new Error("skuska")}}' }) : r.abort(); });
  await a.open('klima-office.html'); await a.page.waitForFunction(() => { try { return (0, eval)('S').loaded; } catch (e) { return false; } });
  const mapa = () => a.page.evaluate(() => { const b = [...document.querySelectorAll('#nav button,#nav a')]; b.find(x => /Kalendár/.test(x.textContent)).click(); b.find(x => /Mapa/.test(x.textContent)).click(); });
  await mapa(); await expect(a.page.locator('#map')).toContainText('nepodarilo');
  ide = true; await mapa(); await expect.poll(() => a.page.evaluate(() => window.__mapa)).toBe(1); expect(pokusy).toBe(2); await a.close();
});

test('dve karty: obnovenie prihlasenia v jednej neodhlasi druhu', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('elsys.html');
  const druha = await a.context.newPage(); await druha.goto(a.page.url().replace('elsys', 'rozpocet'));
  await druha.evaluate(() => { window.__prazdne = 0; window.__udalosti = 0; addEventListener('storage', e => { if (e.key !== 'tms.auth.sess') return; window.__udalosti++; if (e.newValue === null) window.__prazdne++; }); });
  await a.page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('tms.auth.sess')); s.exp = Date.now() - 1000; localStorage.setItem('tms.auth.sess', JSON.stringify(s)); await TMSAuth.token(); });
  await expect.poll(() => druha.evaluate(() => window.__udalosti)).toBeGreaterThan(1);
  expect(await druha.evaluate(() => window.__prazdne)).toBe(0); expect(druha.url()).toContain('rozpocet.html'); await a.close();
});

test('klima office: menu ukazuje pouzivatela a Odhlasit sa, na pocitaci aj telefone; hub na telefone cez Ucet', async () => {
  for (const w of [1280, 390]) {
    const view = { viewport: { width: w, height: 850 }, hasTouch: w < 500, isMobile: w < 500 };
    const a = await device(browser, server(), 'a', { klima: true, view }), p = a.page; let otazka = ''; p.on('dialog', d => { otazka = d.message(); });
    await a.open('klima-office.html'); await p.waitForFunction(() => { try { return (0, eval)('S').loaded; } catch (e) { return false; } });
    if (w < 500) await p.locator('#tabbar').getByText('Viac').click();
    await expect(p.locator('.side-foot')).toContainText('test@example.com');
    const b = p.locator('.side-foot').getByRole('button', { name: 'Odhlásiť sa' }); await b.scrollIntoViewIfNeeded(); await expect(b).toBeVisible();
    if (w < 500) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await b.click(); await expect(p).toHaveURL(/login\.html/); expect(otazka).toContain('ostanú uložené'); expect(a.errors).toEqual([]); await a.close();
    if (w < 500) { const h = await device(browser, server(), 'a', { view }); await h.open('hub.html'); await h.page.locator('#bacc, #bucet, [aria-label="Nastavenie účtu"], [aria-label="Účet"]').first().click(); await expect(h.page.getByRole('button', { name: 'Odhlásiť sa' }).last()).toBeVisible(); await h.close(); }
  }
});