// Synchronizacia modulov 1, 3, 4, 5, 6 medzi dvoma zariadeniami cez jeden prihlasovaci projekt (napodobenina Supabase, tests/server.js).
const { test, expect, chromium } = require('@playwright/test');
const { server, device } = require('./server');
test.describe.configure({ mode: 'parallel', timeout: 60000 });

let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

const D = (dev, fn, a) => dev.page.evaluate(([f, x]) => { const D = (window.__mod || window.__stavba).D; return (0, eval)('(' + f + ')')(D, x); }, [fn.toString(), a]);
const sync = dev => D(dev, D => D.sync().then(() => D.status.state));
const list = (dev, col) => D(dev, (D, c) => D.list(c), col);
const ready = dev => dev.page.waitForFunction(() => { const D = (window.__mod || window.__stavba || {}).D; return D && D.status.state !== 'sync' && D.status.state !== 'local'; });
const two = async (page, o = {}) => { const S = server(), a = await device(browser, S, 'notebook', o), b = await device(browser, S, 'telefon', o); await a.open(page); await b.open(page); await ready(a); await ready(b); return { S, a, b }; };
const done = async (...d) => { for (const x of d) { expect(x.errors).toEqual([]); await x.close(); } };

test('zmena v jednom zariadeni sa objavi v druhom bez rucneho pripajania modulu', async () => {
  const { S, a, b } = await two('elsys.html');
  await D(a, D => D.put('tasks', { id: 't1', title: 'Zapojiť rozvádzač', progress: 0 }));
  expect(await sync(a)).toBe('ok'); expect(await sync(b)).toBe('ok');
  expect((await list(b, 'tasks')).map(t => t.title)).toEqual(['Zapojiť rozvádzač']);
  // zmazanie sa prenesie priznakom deleted, riadok na serveri ostane
  await D(b, D => D.del('tasks', 't1')); await sync(b); await sync(a);
  expect(await list(a, 'tasks')).toEqual([]);
  expect(S.docs.find(r => r.id === 't1').deleted).toBe(true);
  await done(a, b);
});

test('moduly sa v jednom projekte nepomiesaju (rovnake kolekcie a settings/main)', async () => {
  const S = server(), a = await device(browser, S, 'a'), b = await device(browser, S, 'b');
  for (const [p, t] of [['elsys.html', 'Práca'], ['sukromny.html', 'Doma']]) {
    await a.open(p); await ready(a);
    await D(a, (D, t) => { D.put('tasks', { title: t }); D.put('settings', { id: 'main', kto: t }); }, t); await sync(a);
  }
  await b.open('elsys.html'); await ready(b); await sync(b);
  expect((await list(b, 'tasks')).map(t => t.title)).toEqual(['Práca']);
  expect(await D(b, D => D.get('settings', 'main').kto)).toBe('Práca');
  await b.open('sukromny.html'); await ready(b); await sync(b);
  expect((await list(b, 'tasks')).map(t => t.title)).toEqual(['Doma']);
  expect(await D(b, D => D.get('settings', 'main').kto)).toBe('Doma');
  await done(a, b);
});

test('zmeny bez internetu sa po obnoveni siete odoslu a indikator to ukazuje', async () => {
  const { a, b } = await two('elsys.html');
  await a.net(false);
  await D(a, D => { D.put('tasks', { id: 'o1', title: 'Offline úloha' }); }); await sync(a);
  await expect(a.page.locator('#synct')).toContainText('Čaká na sieť');
  await a.page.reload().catch(() => {}); // appka sa da otvorit aj bez siete
  await a.net(true);
  await a.page.waitForFunction(() => window.__mod); await expect.poll(() => sync(a)).toBe('ok'); await sync(b);
  expect((await list(b, 'tasks')).map(t => t.title)).toEqual(['Offline úloha']);
  await expect(a.page.locator('#synct')).toContainText('Uložené');
  await done(a, b);
});

test('konflikt: rozne polia sa zlucia, rovnake pole vyhra novsia uprava a starsia sa nestrati', async () => {
  const { a, b } = await two('elsys.html');
  await D(a, D => D.put('tasks', { id: 'k1', title: 'Pôvodný', note: '', due: '', progress: 0 })); await sync(a); await sync(b);
  await a.net(false); await b.net(false);
  await D(a, D => D.put('tasks', Object.assign({}, D.get('tasks', 'k1'), { note: 'poznámka z notebooku', title: 'Názov A' })));
  await a.page.waitForTimeout(30);
  await D(b, D => D.put('tasks', Object.assign({}, D.get('tasks', 'k1'), { due: '2026-12-31', title: 'Názov B' })));
  await b.net(true); await sync(b); await a.net(true); await sync(a); await sync(b);
  for (const d of [a, b]) expect(await D(d, D => { const t = D.get('tasks', 'k1'); return [t.title, t.note, t.due]; })).toEqual(['Názov B', 'poznámka z notebooku', '2026-12-31']);
  // starsia verzia nazvu je v zozname konfliktov zariadenia, ktore zlucovalo, a da sa obnovit
  const k = await a.page.evaluate(() => TMSSync.conflicts());
  expect(k.length).toBe(1); expect(k[0].data.title).toBe('Názov A');
  await a.page.evaluate(id => TMSSync.restore(id), k[0].k); await sync(a); await sync(b);
  expect(await D(b, D => D.get('tasks', 'k1').title)).toBe('Názov A');
  expect(await a.page.evaluate(() => TMSSync.conflicts().length)).toBe(0);
  await done(a, b);
});

test('konflikt: dlhsie offline zariadenie neprepise novsiu upravu, hoci sa pripoji neskor', async () => {
  const { a, b } = await two('elsys.html');
  await D(a, D => D.put('tasks', { id: 'k2', title: 'v0' })); await sync(a); await sync(b);
  await a.net(false); await D(a, D => D.put('tasks', { id: 'k2', title: 'staršia offline' })); await a.page.waitForTimeout(30);
  await D(b, D => D.put('tasks', { id: 'k2', title: 'novšia online' })); await sync(b);
  await a.net(true); await sync(a); await sync(b);
  expect(await D(a, D => D.get('tasks', 'k2').title)).toBe('novšia online');
  expect(await D(b, D => D.get('tasks', 'k2').title)).toBe('novšia online');
  await done(a, b);
});

test('navyk odskrtnuty na dvoch zariadeniach offline: oba dni ostanu', async () => {
  const { a, b } = await two('sukromny.html');
  await D(a, D => D.put('habits', { id: 'h', name: 'Beh', log: ['2026-12-01', '2026-12-02'] })); await sync(a); await sync(b);
  await a.net(false); await b.net(false);
  await D(a, D => D.put('habits', Object.assign({}, D.get('habits', 'h'), { log: ['2026-12-01', '2026-12-02', '2026-12-03'] })));
  await D(b, D => D.put('habits', Object.assign({}, D.get('habits', 'h'), { log: ['2026-12-02', '2026-12-04'] })));
  await a.net(true); await sync(a); await b.net(true); await sync(b); await sync(a);
  for (const d of [a, b]) expect(await D(d, D => D.get('habits', 'h').log.slice().sort())).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
  expect(await b.page.evaluate(() => TMSSync.conflicts().length)).toBe(0);
  await done(a, b);
});

test('zmazanie a uprava naraz: novsie vyhra a upravena verzia sa da obnovit', async () => {
  const { a, b } = await two('elsys.html');
  await D(a, D => D.put('tasks', { id: 'z1', title: 'v0' })); await sync(a); await sync(b);
  await a.net(false); await D(a, D => D.put('tasks', { id: 'z1', title: 'upravené offline' })); await a.page.waitForTimeout(30);
  await D(b, D => D.del('tasks', 'z1')); await sync(b);
  await a.net(true); await sync(a);
  expect(await D(a, D => D.get('tasks', 'z1'))).toBeNull();
  expect(await a.page.evaluate(() => TMSSync.conflicts().map(c => c.data.title))).toEqual(['upravené offline']);
  await done(a, b);
});

test('prve pripojenie: miestne udaje sa zlucia so serverom, nic sa neprepise a vznikne zaloha', async () => {
  const S = server(); const old = '2026-01-01T00:00:00.000Z', nov = new Date().toISOString();
  S.docs.push({ user_id: 'user-a', col: 'elsys:tasks', id: 's1', data: { id: 's1', title: 'zo servera' }, deleted: false, updated_at: S.stamp() },
    { user_id: 'user-a', col: 'elsys:tasks', id: 'x', data: { id: 'x', title: 'novšia na serveri', _at: nov }, deleted: false, updated_at: S.stamp() });
  const a = await device(browser, S, 'a', { ls: { 'elsys.docs': [{ col: 'tasks', id: 'm1', data: { id: 'm1', title: 'miestna' }, deleted: false, updated_at: old }, { col: 'tasks', id: 'x', data: { id: 'x', title: 'staršia miestna' }, deleted: false, updated_at: old }] } });
  await a.open('elsys.html'); await ready(a); await sync(a);
  expect((await list(a, 'tasks')).map(t => t.title).sort()).toEqual(['miestna', 'novšia na serveri', 'zo servera']);
  expect(S.docs.map(r => r.data.title).sort()).toEqual(['miestna', 'novšia na serveri', 'zo servera']);
  // zaloha pred prvou synchronizaciou je v zariadeni a obsahuje povodne udaje
  const z = await a.page.evaluate(() => TMSSync.backups().then(l => l.map(b => ({ why: b.why, has: b.json.includes('staršia miestna') }))));
  expect(z.some(x => x.why === 'pred-synchronizaciou' && x.has)).toBe(true);
  await done(a);
});

test('viac ako 1000 riadkov s rovnakym casom sa stiahne cele', async () => {
  const S = server(), t = S.stamp();
  for (let i = 0; i < 1250; i++) S.docs.push({ user_id: 'user-a', col: 'elsys:time', id: 'r' + i, data: { id: 'r' + i, hours: 1, date: '2026-01-01' }, deleted: false, updated_at: t });
  const a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a); await sync(a);
  expect((await list(a, 'time')).length).toBe(1250);
  await done(a);
});

test('chybajuca tabulka na serveri: appka funguje lokalne a indikator povie preco', async () => {
  const S = server(); S.hasDocs = false;
  const a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a);
  await D(a, D => D.put('tasks', { title: 'miestna' })); await sync(a);
  expect((await list(a, 'tasks')).length).toBe(1);
  await expect(a.page.locator('#synct')).toContainText('Server ešte nie je pripravený');
  S.hasDocs = true; await sync(a);
  expect(S.docs.length).toBe(1);
  await done(a);
});

test('modul s vlastnym projektom z nastaveni synchronizuje po starom (bez predpony)', async () => {
  const S = server(), own = { url: 'https://test-klima.supabase.co', key: 'x'.repeat(30) };
  const a = await device(browser, S, 'a', { ls: { 'elsys.cfg': own, 'elsys.sess': { access: 'acc-user-a', refresh: 'r', exp: Date.now() + 36e5, email: 'x@example.com' } } });
  await a.open('elsys.html'); await ready(a); await D(a, D => D.put('tasks', { id: 'v1', title: 'vlastný' })); await sync(a);
  expect(S.klima.map(r => r.col)).toEqual(['tasks']); expect(S.docs).toEqual([]);
  await done(a);
});

test('obnova tokenu, ktora dobehne po prihlaseni ineho uctu, neprepise jeho relaciu', async () => {
  const S = server(), a = await device(browser, S, 'a'); await a.open('elsys.html'); await ready(a);
  let pusti; const caka = new Promise(r => { pusti = r; });
  await a.context.route(/grant_type=refresh_token/, async r => { await caka; await S.route(a, r); });
  const s = await a.page.evaluate(() => { window.__r = TMSAuth.refresh(); const k = JSON.parse(localStorage.getItem('tms.auth.sess')); Object.assign(k, { access: 'acc-user-b', refresh: 'ref-b', uid: 'user-b' }); localStorage.setItem('tms.auth.sess', JSON.stringify(k)); return true; });
  pusti(); await a.page.evaluate(() => window.__r);
  expect(await a.page.evaluate(() => { const k = TMSAuth.session(); return [k.uid, k.access]; })).toEqual(['user-b', 'acc-user-b']);
  await done(a);
});

test('dvaja pouzivatelia si udaje nevidia', async () => {
  const S = server(), a = await device(browser, S, 'a'), b = await device(browser, S, 'b', { uid: 'user-b', email: 'druhy@example.com' });
  await a.open('elsys.html'); await ready(a); await D(a, D => D.put('tasks', { title: 'moja' })); await sync(a);
  await b.open('elsys.html'); await ready(b); await sync(b);
  expect(await list(b, 'tasks')).toEqual([]);
  await done(a, b);
});

test('stavba sa synchronizuje rovnako', async () => {
  const { a, b } = await two('stavba.html');
  await D(a, D => D.put('expenses', { id: 'e1', title: 'Betón', amount: 400, paid: true, date: '2026-12-01' })); await sync(a); await sync(b);
  expect((await list(b, 'expenses')).map(x => x.title)).toEqual(['Betón']);
  await done(a, b);
});

test('kalendar: udalost, uprava a zmazanie sa prenesu, konflikt sa zluci po poliach', async () => {
  const S = server(), a = await device(browser, S, 'a'), b = await device(browser, S, 'b');
  const go = async d => { await d.open('calendar.html'); await d.page.waitForFunction(() => window.TMS && TMS.status.state === 'ok'); };
  await go(a); await go(b);
  const sy = d => d.page.evaluate(() => TMS.sync().then(() => TMS.status.state)), ev = d => d.page.evaluate(() => TMS.events.list('2026-01-01', '2027-12-31').map(e => [e.title, e.place]));
  const id = await a.page.evaluate(() => TMS.events.add({ title: 'Obhliadka', starts_at: '2026-12-24T09:00:00', module: 0 }).id); await sy(a); await sy(b);
  expect(await ev(b)).toEqual([['Obhliadka', '']]);
  await a.net(false); await b.net(false);
  await a.page.evaluate(id => TMS.events.update(id, { place: 'Trnava' }), id); await b.page.evaluate(id => TMS.events.update(id, { title: 'Obhliadka domu' }), id);
  await a.net(true); await sy(a); await b.net(true); await sy(b); await sy(a);
  for (const d of [a, b]) expect(await ev(d)).toEqual([['Obhliadka domu', 'Trnava']]);
  await b.page.evaluate(id => TMS.events.remove(id), id); await sy(b); await sy(a);
  expect(await ev(a)).toEqual([]);
  await done(a, b);
});

test('udalosti vytvorene modulom sa na dvoch zariadeniach nezdvoja', async () => {
  const { S, a, b } = await two('elsys.html');
  await D(a, D => D.put('projects', { id: 'p1', name: 'FVE', status: 'Nový', deadline: '2027-01-15' })); await sync(a); await sync(b);
  const n = d => d.page.evaluate(() => TMS.sync().then(() => TMS.events.bySource('elsys').length));
  await a.page.waitForTimeout(700); await n(a); await b.page.waitForTimeout(700); await n(b); await n(a);
  expect(await n(a)).toBe(1); expect(await n(b)).toBe(1);
  expect(S.events.filter(e => !e.deleted).length).toBe(1);
  await done(a, b);
});

test('ranny plan a beziaci casovac sa prenesu na druhe zariadenie', async () => {
  const S = server(), a = await device(browser, S, 'a'), b = await device(browser, S, 'b');
  await a.open('hub.html'); await a.page.waitForFunction(() => window.TMS && TMS.plan);
  await a.page.evaluate(() => { TMS.plan.set(TMS.dstr(), { items: [{ id: 'u1', title: 'Montáž u Nováka', module: 2, done: false }] }); TMS.timer.start('Rozvádzač', ''); return TMSSync.syncAll(); });
  await b.open('hub.html'); await b.page.waitForFunction(() => window.TMS && TMS.plan); await b.page.evaluate(() => TMSSync.syncAll());
  await expect(b.page.locator('#items')).toContainText('Montáž u Nováka');
  expect(await b.page.evaluate(() => TMS.timer.get().note)).toBe('Rozvádzač');
  // zastavenie na druhom zariadeni zapise hodiny a prvemu casovac zmizne
  await b.page.evaluate(() => { TMS.timer.stop(); return TMSSync.syncAll(); }); await a.page.evaluate(() => TMSSync.syncAll());
  expect(await a.page.evaluate(() => TMS.timer.get())).toBeNull();
  expect(S.docs.filter(r => r.col === 'elsys:time').length).toBe(1);
  await done(a, b);
});
