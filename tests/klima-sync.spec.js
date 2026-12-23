// Klima Office: spolocna databaza na dvoch zariadeniach, praca bez internetu, konflikty, sklad, doklady, fotky (tests/server.js, vymyslene udaje).
const { test, expect, chromium } = require('@playwright/test');
const { server, device } = require('./server');

test.describe.configure({ mode: 'parallel' });
let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

const M = (id, name, x) => Object.assign({ id, number: '', customer: { name, phone: '', address: 'Testová 1' }, status: 'planovana', startDate: '2026-12-28', note: '', photos: [] }, x);
const seed = S => { const add = (col, id, data) => S.klima.push({ col, id, data, updated_at: S.stamp() });
  add('app', 'settings', { company: 'Test s.r.o.', counter: 7 }); add('app', 'sklad', { items: [{ id: 's1', name: 'Rúrka 1/4', unit: 'm', stock: 10, cat: 'Materiál', buy: 2, sell: 4 }], log: [], locs: [], suppliers: [] });
  add('montaze', 'm1', M('m1', 'Ján Vzorka')); add('montaze', 'm2', M('m2', 'Eva Skúšobná')); add('customers', 'c1', { id: 'c1', name: 'Ján Vzorka', phone: '0900000000' }); S.counter = 7; };
const open = async (S, name, o = {}) => { const d = await device(browser, S, name, Object.assign({ klima: true }, o)); await d.open('klima-office.html'); await ready(d); return d; };
const ready = d => d.page.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
const K = (d, f, a) => d.page.evaluate(([s, x]) => (0, eval)('(' + s + ')')(x), [f.toString(), a]);
const tick = d => K(d, () => Cloud.tick());
const stav = d => K(d, () => document.querySelector('#store-status').textContent);
const row = (S, col, id) => S.klima.find(x => x.col === col && x.id === id);
const done = async (...l) => { for (const d of l) { expect(d.errors).toEqual([]); await d.context.close(); } };
const upravMo = (d, id, patch) => K(d, ([id, p]) => { const m = S.montaze.find(x => x.id === id); Object.assign(m, p); return persist('montaze/' + id, m); }, [id, patch]);

test('zmena na jednom zariadeni sa objavi na druhom', async () => {
  const S = server(); seed(S); const a = await open(S, 'a'), b = await open(S, 'b');
  expect(await stav(a)).toContain('Uložené');
  await upravMo(a, 'm1', { note: 'kľúč u susedy' }); expect(row(S, 'montaze', 'm1').data.note).toBe('kľúč u susedy');
  await tick(b); expect(await K(b, () => S.montaze.find(x => x.id === 'm1').note)).toBe('kľúč u susedy');
  await done(a, b);
});

test('bez internetu sa da pracovat, zmeny preziju zatvorenie a po pripojeni sa odoslu', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  a.off = true;
  await upravMo(a, 'm1', { note: 'offline poznámka' });
  await K(a, () => { const c = { id: 'c9', name: 'Nový Zákazník', phone: '1' }; S.customers.push(c); return persist('customers/c9', c); });
  expect(await stav(a)).toContain('Čaká na sieť · 2 zmeny');
  await a.page.reload(); await ready(a);                         // appka sa bez internetu znova otvori
  expect(await K(a, () => [Cloud.on, S.montaze.length, S.montaze.find(x => x.id === 'm1').note, S.customers.map(c => c.id).sort().join()])).toEqual([true, 2, 'offline poznámka', 'c1,c9']);
  expect(row(S, 'montaze', 'm1').data.note).toBe('');
  a.off = false; await tick(a);
  expect(row(S, 'montaze', 'm1').data.note).toBe('offline poznámka'); expect(row(S, 'customers', 'c9').data.name).toBe('Nový Zákazník');
  expect(await stav(a)).toContain('Uložené');
  await done(a);
});

test('rozne polia tej istej montaze sa zlucia, rovnake pole vyhra novsia uprava a starsia sa odlozi', async () => {
  const S = server(); seed(S); const a = await open(S, 'a'), b = await open(S, 'b');
  a.off = true; await upravMo(a, 'm1', { note: 'z notebooku' }); await upravMo(a, 'm2', { startDate: '2027-01-05' }); await a.page.waitForTimeout(30);
  await upravMo(b, 'm1', { note: 'z telefónu' }); await upravMo(b, 'm2', { note: 'druhá zmena' });
  a.off = false; await tick(a); await tick(b);
  for (const d of [a, b]) expect(await K(d, () => S.montaze.map(m => [m.id, m.note, m.startDate]).sort())).toEqual([['m1', 'z telefónu', '2026-12-28'], ['m2', 'druhá zmena', '2027-01-05']]);
  const k = await K(a, () => TMSSync.conflicts()); expect(k.map(c => [c.ns, c.id, c.data.note, c.title])).toEqual([['klimaoffice', 'm1', 'z notebooku', 'Ján Vzorka']]);
  await K(a, k => TMSSync.restore(k), k[0].k); await tick(a); expect(row(S, 'montaze', 'm1').data.note).toBe('z notebooku');
  await done(a, b);
});

test('rozpisany text neprepise zmena z ineho zariadenia', async () => {
  const S = server(); seed(S); const a = await open(S, 'a'), b = await open(S, 'b');
  await upravMo(b, 'm1', { startDate: '2027-02-02' });
  await K(a, () => { const m = S.montaze.find(x => x.id === 'm1'); m.note = 'prvá'; const p = persist('montaze/m1', m); m.note = 'prvá a druhá'; return p; });
  expect(await K(a, () => { const m = S.montaze.find(x => x.id === 'm1'); return [m.note, m.startDate]; })).toEqual(['prvá a druhá', '2027-02-02']);
  await K(a, () => persist('montaze/m1', S.montaze.find(x => x.id === 'm1')));
  expect([row(S, 'montaze', 'm1').data.note, row(S, 'montaze', 'm1').data.startDate]).toEqual(['prvá a druhá', '2027-02-02']);
  await done(a, b);
});

test('sklad: pohyby z dvoch zariadeni sa spocitaju a neodoslu sa dvakrat', async () => {
  const S = server(); seed(S); const a = await open(S, 'a'), b = await open(S, 'b');
  const pohyb = (d, n) => K(d, n => { const it = S.sklad.items[0]; it.stock += n; skLog(it, n, 'test'); return skSave(); }, n);
  a.off = true; await pohyb(a, -2); await K(a, () => { S.sklad.items[0].name = 'Rúrka 1/4 Cu'; return persist('app/sklad', S.sklad); });
  await pohyb(b, -1); expect(row(S, 'app', 'sklad').data.items[0].stock).toBe(9);
  await a.page.reload(); await ready(a); expect(await K(a, () => S.sklad.items[0].stock)).toBe(8);
  a.off = false; await tick(a); await tick(a); await tick(b);
  expect(row(S, 'app', 'sklad').data.items[0]).toMatchObject({ stock: 7, name: 'Rúrka 1/4 Cu' });
  for (const d of [a, b]) expect(await K(d, () => S.sklad.items[0].stock)).toBe(7);
  expect(await K(a, () => TMSSync.conflicts().length)).toBe(0);
  await done(a, b);
});

test('vydajka vytvorena bez internetu dostane cislo po pripojeni a sklad sa odpocita raz', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  a.off = true;
  const d = await K(a, () => dokCreate({ type: 'vydajka', loc: 'main', ref: { montazId: 'm1' }, lines: [{ id: 's1', qty: 3 }] }));
  expect(d.number).toContain('čaká'); expect(await K(a, () => [S.sklad.items[0].stock, S.doklady.length])).toEqual([7, 1]);
  await a.page.reload(); await ready(a); expect(await K(a, () => [S.sklad.items[0].stock, S.doklady.length])).toEqual([7, 1]);
  a.off = false; await tick(a); await tick(a);
  expect(row(S, 'app', 'sklad').data.items[0].stock).toBe(7); expect(S.klima.filter(x => x.col === 'doklady').map(x => x.id)).toEqual(['VY-2026-0001']);
  expect(await K(a, () => [S.sklad.items[0].stock, S.doklady.map(x => x.number).join()])).toEqual([7, 'VY-2026-0001']);
  await done(a);
});

test('ponuka vytvorena bez internetu dostane po pripojeni riadne cislo', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  a.off = true;
  await K(a, async () => { Q = newQuote(); Q.customer.name = 'Offline Zákazník'; await saveQuote(true); });
  expect(await K(a, () => S.quotes[0].number)).toMatch(/^\d{4}-D[A-Z0-9]{4}$/);
  a.off = false; await tick(a);
  expect(await K(a, () => [S.quotes[0].number, Q.number])).toEqual([new Date().getFullYear() + '-008', new Date().getFullYear() + '-008']);
  await expect.poll(() => S.klima.filter(x => x.col === 'quotes').map(x => x.data.number)).toEqual([new Date().getFullYear() + '-008']);
  await done(a);
});

test('mazanie bez internetu; ked iny medzitym polozku upravil, uprava ostane', async () => {
  const S = server(); seed(S); const a = await open(S, 'a'), b = await open(S, 'b');
  a.off = true; await K(a, async () => { for (const id of ['m1', 'm2']) { S.montaze = S.montaze.filter(x => x.id !== id); await Store.del('montaze/' + id); } }); await a.page.waitForTimeout(30);
  await upravMo(b, 'm2', { note: 'upravené po zmazaní' });
  a.off = false; await tick(a); await tick(b);
  expect(row(S, 'montaze', 'm1')).toBeUndefined(); expect(row(S, 'montaze', 'm2').data.note).toBe('upravené po zmazaní');
  for (const d of [a, b]) expect(await K(d, () => S.montaze.map(m => m.id))).toEqual(['m2']);
  await done(a, b);
});

test('server zmenu odmietne: kopia sa odlozi a dalsie zmeny sa neblokuju', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  S.deny = true; await upravMo(a, 'm1', { note: 'nepovolené' });
  expect(await K(a, () => TMSSync.conflicts().map(c => c.data.note))).toEqual(['nepovolené']);
  S.deny = false; await tick(a); expect(await K(a, () => S.montaze.find(x => x.id === 'm1').note)).toBe('');
  await upravMo(a, 'm2', { note: 'ide' }); expect(row(S, 'montaze', 'm2').data.note).toBe('ide');
  await done(a);
});

test('monter bez prav majitela uklada cez funkciu servera aj po praci bez internetu', async () => {
  const S = server({ role: 'monter' }); seed(S); const a = await open(S, 'a', { klima: 'monter' });
  a.off = true; await upravMo(a, 'm1', { note: 'hotové v teréne', status: 'hotova' }); a.off = false; await tick(a);
  expect(row(S, 'montaze', 'm1').data).toMatchObject({ note: 'hotové v teréne', status: 'hotova' });
  expect(S.calls.filter(c => c.m === 'PATCH' || (c.m === 'POST' && /rest\/v1\/docs/.test(c.p) && /klima/.test(c.h))).length).toBe(0);
  await done(a);
});

test('fotka pridana bez internetu sa nahra po pripojeni', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  a.off = true;
  await K(a, async () => { const c = document.createElement('canvas'); c.width = c.height = 40; const b = await new Promise(r => c.toBlob(r, 'image/png')); await phAdd(S.montaze.find(x => x.id === 'm1'), [new File([b], 'x.png', { type: 'image/png' })]); });
  const f = await K(a, () => S.montaze.find(x => x.id === 'm1').photos.map(p => p.file)); expect(f.length).toBe(1); expect(Object.keys(S.files)).toEqual([]);
  await a.page.reload(); await ready(a);
  a.off = false; await tick(a); expect(Object.keys(S.files)).toEqual(['fotky/' + f[0]]); expect(row(S, 'montaze', 'm1').data.photos.length).toBe(1);
  await done(a);
});

test('vyprsane prihlasenie: neodoslane zmeny ostanu a odoslu sa po novom prihlaseni', async () => {
  const S = server(); seed(S); const a = await open(S, 'a');
  a.off = true; await upravMo(a, 'm1', { note: 'pred vypršaním' });
  await a.page.evaluate(() => { const c = JSON.parse(localStorage.getItem('klimaoffice-cloud')); c.ses.exp = 0; localStorage.setItem('klimaoffice-cloud', JSON.stringify(c)); });
  a.off = false; S.badRefresh = true; await a.page.reload(); await ready(a);
  expect(await K(a, () => [Cloud.on, Cloud.err || ''])).toEqual([false, expect.stringContaining('Prihlásenie vypršalo')]); expect(await K(a, () => TMSKlima.pending())).toBe(1);
  S.badRefresh = false; await K(a, () => Cloud.connect(Cloud.cfg.url, Cloud.cfg.key, 'test@example.com', 'x')); await a.page.reload(); await ready(a);
  await expect.poll(() => row(S, 'montaze', 'm1').data.note).toBe('pred vypršaním');
  await done(a);
});

test('hub stiahne montaze aj bez otvorenia Klima Office a ukaze ich v dnesnom plane', async () => {
  const S = server(); seed(S); const t = new Date(), d = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  row(S, 'montaze', 'm1').data.plannedDate = d;
  const h = await device(browser, S, 'telefon', { klima: true }); await h.open('hub.html');
  await h.page.waitForFunction(() => window.TMSKlima && localStorage.getItem('klimaoffice:montaze/m1'));
  await expect(h.page.locator('body')).toContainText('Ján Vzorka');
  await done(h);
});
