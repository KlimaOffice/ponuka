// Nastavenie účtu, okamžité zapnutie/vypnutie modulu a ponuka s jedným zariadením. Simulovaný Supabase, vymyslené údaje.
const { test, expect, chromium } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { url, root } = require('./helpers');
const ALL = ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'];
const TMS = 'https://tms-test.supabase.co', KO = 'https://ko-test.supabase.co';

test.describe.configure({ mode: 'parallel' });
let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

// st: { moduly, schvaleny, meta, email, heslo, koHeslo }; tms: false = Klima Office bez prihlásenia do hubu; ko: pripojená spoločná databáza
async function ctx(st, { tms = true, ko = false, viewport = { width: 1400, height: 900 } } = {}) {
  st = Object.assign({ moduly: ALL.slice(), schvaleny: true, meta: {}, email: 'test@example.com', heslo: 'stare-heslo-1', koHeslo: 'ko-heslo-1', n: 0 }, st);
  const calls = [], errors = [];
  const context = await browser.newContext({ viewport, locale: 'sk-SK' });
  await context.addInitScript(([TMS, KO, tms, ko, meta]) => {
    sessionStorage.setItem('tms.dismiss', new Date().toLocaleDateString('sv-SE'));   /* plati pre kartu, preto v kazdej: inak sa v hube otvori ranny plan */
    if (localStorage.getItem('test.init')) return; localStorage.setItem('test.init', '1');
    localStorage.setItem('tms.auth.cfg', JSON.stringify({ url: TMS, key: 'sb_publishable_' + 'y'.repeat(30) }));
    if (tms) { localStorage.setItem('tms.auth.sess', JSON.stringify(Object.assign({ access: 'acc-0', refresh: 'ref-0', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'u1', remember: true }, meta))); localStorage.setItem('tms.auth.owner', 'u1'); }
    if (ko) localStorage.setItem('klimaoffice-cloud', JSON.stringify({ url: KO, key: 'sb_publishable_' + 'x'.repeat(30), email: 'ko@example.com', role: 'majitel', ses: { access: 'ko-0', refresh: 'ko-r', exp: Date.now() + 36e5 } }));
    localStorage.setItem('tms.fx', 'off'); localStorage.setItem('klima.anim', 'off'); localStorage.setItem('tms.lastBackup', String(Date.now()));
  }, [TMS, KO, tms, ko, st.meta]);
  await context.route(/^https?:/, r => {
    const q = r.request(), u = new URL(q.url()), p = u.pathname, body = q.postData() ? JSON.parse(q.postData()) : null, tok = (q.headers().authorization || '').replace('Bearer ', '');
    const ok = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(b) });
    if (q.method() === 'OPTIONS') return ok({});
    const isKo = u.origin === KO; if (u.origin !== KO && u.origin !== TMS) return ok({});
    if (p.startsWith('/auth/')) calls.push({ db: isKo ? 'ko' : 'tms', m: q.method(), p: p + u.search, body, tok });
    if (p === '/auth/v1/token') {
      if (u.searchParams.get('grant_type') === 'password' && body.password !== (isKo ? st.koHeslo : st.heslo)) return ok({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      return ok({ access_token: (isKo ? 'ko-' : 'acc-') + (++st.n), refresh_token: 'r' + st.n, expires_in: 3600, user: { id: 'u1', email: isKo ? 'ko@example.com' : st.email, user_metadata: st.meta } });
    }
    if (p === '/auth/v1/user' && q.method() === 'PUT') {
      if (body.data) Object.assign(st.meta, body.data);
      if (body.password) { if (isKo) st.koHeslo = body.password; else st.heslo = body.password; }
      return ok({ id: 'u1', email: st.email, new_email: body.email, user_metadata: st.meta });
    }
    if (p === '/rest/v1/pristup') return ok([{ user_id: 'u1', email: st.email, schvaleny: st.schvaleny, admin: false, moduly: st.moduly }]);
    if (p.endsWith('/rpc/my_role')) return ok('majitel');
    if (p.endsWith('/rpc/list_users')) return ok([{ user_id: 'k1', email: 'ko@example.com', role: 'majitel' }, { user_id: 'k2', email: 'brat.testovaci@example.com', role: null }, { user_id: 'k3', email: 'peter@example.com', role: 'monter' }]);
    return ok([]);
  });
  const open = async p => { const page = await context.newPage(); page.on('pageerror', e => errors.push(p + ': ' + e.message)); await page.goto(url(p)); return page; };
  return { context, open, st, calls, errors };
}
const mods = page => page.evaluate(() => [...document.querySelectorAll('.mc h2')].map(e => e.textContent));

test('zakazany modul zmizne z hubu sam a z otvoreneho modulu presunie do hubu; po povoleni sa vrati', async () => {
  const c = await ctx({});
  const [hub, elsys, klima, app] = await Promise.all(['hub.html', 'elsys.html', 'klima-office.html', 'app.html'].map(c.open));
  await expect.poll(() => mods(hub)).toHaveLength(6);
  await elsys.waitForTimeout(1500);
  expect([elsys, klima, app].map(p => p.url().split('/').pop().split('#')[0])).toEqual(['elsys.html', 'klima-office.html', 'app.html']);
  c.st.moduly = ['sukromny', 'stavba', 'kalendar', 'rozpocet'];
  await expect.poll(() => mods(hub).catch(() => []), { timeout: 25000 }).toEqual(['Súkromný čas', 'Stavba novodomu', 'Kalendár', 'Rozpočet']);
  for (const p of [elsys, klima, app]) await p.waitForURL(/\/hub\.html/, { timeout: 25000 });
  c.st.moduly = ALL.slice();
  await expect.poll(() => mods(hub).catch(() => []), { timeout: 25000 }).toHaveLength(6);
  expect(c.errors).toEqual([]);
  await c.context.close();
});

test('hub sa neobnovi pod rukami, kym je otvorene okno', async () => {
  const c = await ctx({}), hub = await c.open('hub.html');
  await expect.poll(() => mods(hub)).toHaveLength(6);
  await hub.click('#bacc'); await hub.fill('#ucet [name=meno]', 'Rozpísané');
  c.st.moduly = ['elsys'];
  await hub.evaluate(() => TMSAuth.loadAccess()); await hub.waitForTimeout(1800);
  await expect(hub.locator('#ucet [name=meno]')).toHaveValue('Rozpísané');
  await hub.keyboard.press('Escape');
  await expect.poll(() => mods(hub).catch(() => []), { timeout: 8000 }).toEqual(['Práca ElsysPro']);
  await c.context.close();
});

test('klima office bez prihlasenia do hubu funguje ako doteraz', async () => {
  const c = await ctx({}, { tms: false }), p = await c.open('klima-office.html');
  await p.waitForTimeout(1500);
  expect(p.url()).toMatch(/klima-office\.html/);
  await expect(p.locator('#nav a[href="#zaloha"]')).toBeVisible();
  await p.evaluate(() => { location.hash = '#zaloha'; });
  await expect(p.locator('[data-act="bk-save"]')).toBeVisible();
  await expect(p.locator('[data-act="ucet"]')).toHaveCount(0);
  expect(c.errors).toEqual([]);
  await c.context.close();
});

test('meno z uctu sa ulozi a je v pozdravoch vsetkych modulov', async () => {
  const c = await ctx({}), hub = await c.open('hub.html');
  await hub.click('#bacc');
  await hub.fill('#ucet [name=meno]', 'Ján <b>x</b>'); await hub.fill('#ucet [name=priezvisko]', 'Testovací');
  await hub.click('#ucet form[data-f=meno] button');
  await expect(hub.locator('#ucet form[data-f=meno] [role=status]')).toContainText('Uložené');
  expect(c.calls.find(x => x.m === 'PUT')).toMatchObject({ db: 'tms', body: { data: { meno: 'Ján <b>x</b>', priezvisko: 'Testovací' } } });
  for (const [p, sel] of [['sukromny.html', '.hero h1'], ['elsys.html', '.hero h1'], ['klima-office.html', '.db-hero h1, h1']]) {
    const m = await c.open(p); await expect(m.locator(sel).first()).toHaveText(/^Dobr[ýé] (ráno|deň|večer), Ján <b>x<\/b>$/);
  }
  expect(c.errors).toEqual([]);
  await c.context.close();
});

test('bez mena je pozdrav bez mena', async () => {
  const c = await ctx({}), p = await c.open('elsys.html');
  await expect(p.locator('.hero h1')).toHaveText(/^Dobr[ýé] (ráno|deň|večer)$/);
  await c.context.close();
});

test('zmena hesla: overi stare heslo, novu session necha prihlasenu', async () => {
  const c = await ctx({ meta: { meno: 'Ján' } }), hub = await c.open('hub.html');
  await hub.click('#bacc'); await hub.click('#ucet summary:has-text("Zmeniť heslo")');
  const f = hub.locator('#ucet form[data-f=heslo]'), msg = f.locator('[role=status]');
  const vypln = async (a, b, d) => { await f.locator('[name=stare]').fill(a); await f.locator('[name=nove]').fill(b); await f.locator('[name=znova]').fill(d); await f.locator('button').click(); };
  await vypln('zle-heslo', 'nove-heslo-1', 'nove-heslo-1'); await expect(msg).toHaveText('Súčasné heslo nie je správne.');
  await vypln('stare-heslo-1', 'nove-heslo-1', 'nove-heslo-2'); await expect(msg).toHaveText('Nové heslá sa nezhodujú.');
  await vypln('stare-heslo-1', 'krat', 'krat'); await expect(msg).toHaveText('Nové heslo musí mať aspoň 8 znakov.');
  expect(c.calls.filter(x => x.m === 'PUT')).toEqual([]);
  await vypln('stare-heslo-1', 'nove-heslo-1', 'nove-heslo-1'); await expect(msg).toHaveText('Heslo je zmenené.');
  expect(c.st.heslo).toBe('nove-heslo-1');
  const put = c.calls.find(x => x.m === 'PUT'), s = await hub.evaluate(() => TMSAuth.session());
  expect(+s.access.slice(4)).toBeGreaterThanOrEqual(+put.tok.slice(4)); /* pri pomalom behu medzitym prebehne bezna obnova tokenu */ expect(s.meno).toBe('Ján'); expect(s.remember).toBe(true);
  await expect(f.locator('[name=stare]')).toHaveValue('');
  await c.context.close();
});

test('zmena e-mailu posle potvrdenie a prihlasovaci e-mail ostava', async () => {
  const c = await ctx({}), hub = await c.open('hub.html');
  await hub.click('#bacc'); await hub.click('#ucet summary:has-text("Zmeniť e-mail")');
  const f = hub.locator('#ucet form[data-f=mail]');
  await f.locator('[name=mail]').fill('novy@example.com'); await f.locator('[name=stare]').fill('stare-heslo-1'); await f.locator('button').click();
  await expect(f.locator('[role=status]')).toContainText('potvrď');
  expect(c.calls.find(x => x.m === 'PUT').body).toEqual({ email: 'novy@example.com' });
  expect(await hub.evaluate(() => TMSAuth.email())).toBe('test@example.com');
  await c.context.close();
});

test('klima office: nastavenie uctu v zalohe meni aj heslo do spolocnej databazy', async () => {
  const c = await ctx({ meta: { meno: 'Ján', priezvisko: 'Testovací' } }, { ko: true }), p = await c.open('klima-office.html');
  await p.click('#nav a[href="#zaloha"]');
  await expect(p.locator('.zl-grid')).toContainText('Ján Testovací');
  await p.click('[data-act="ucet"]'); await p.click('#ucet summary:has-text("spoločnej databázy")');
  const f = p.locator('#ucet form[data-f=db]');
  const vypln = async a => { await f.locator('[name=stare]').fill(a); await f.locator('[name=nove]').fill('ko-nove-heslo'); await f.locator('[name=znova]').fill('ko-nove-heslo'); await f.locator('button').click(); };
  await vypln('zle'); await expect(f.locator('[role=status]')).toHaveText('Súčasné heslo nie je správne.');
  await vypln('ko-heslo-1'); await expect(f.locator('[role=status]')).toHaveText('Heslo je zmenené.');
  expect(c.st.koHeslo).toBe('ko-nove-heslo'); expect(c.st.heslo).toBe('stare-heslo-1');
  const put = c.calls.find(x => x.m === 'PUT'); expect(put.db).toBe('ko');
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('klimaoffice-cloud')).ses.access)).toBe(put.tok);
  expect(c.errors).toEqual([]);
  await c.context.close();
});

test('klima office: karta zalohy nema diery ani orezane roly', async () => {
  const c = await ctx({}, { ko: true, viewport: { width: 1920, height: 1080 } }), p = await c.open('klima-office.html');
  await p.click('#nav a[href="#zaloha"]'); await expect(p.locator('[data-role-user="k3"]')).toBeVisible(); await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.zl-grid .card')].map(e => e.getBoundingClientRect()), by = {};
    cards.forEach(b => (by[Math.round(b.left / 20)] = by[Math.round(b.left / 20)] || []).push(b));
    const gaps = Object.values(by).flatMap(l => l.slice(1).map((b, i) => Math.round(b.top - l[i].bottom)));
    const sel = [...document.querySelectorAll('[data-role-user]')].map(s => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(s).font; return s.clientWidth - c.measureText(s.selectedOptions[0].textContent).width; });
    const rows = [...document.querySelectorAll('.ro-row')], x = rows.map(e => Math.round(e.getBoundingClientRect().left));
    return { cols: Object.keys(by).length, gaps, sel, rows: rows.length, nested: document.querySelectorAll('.ro-row .ro-row').length, x: new Set(x).size };
  });
  expect(r.cols).toBe(2); expect(Math.max(...r.gaps)).toBeLessThan(30); expect(Math.min(...r.sel)).toBeGreaterThan(20);
  expect([r.rows, r.nested, r.x]).toEqual([3, 0, 1]);
  await c.context.close();
});

test('ponuka s jednym zariadenim: vsetko spolu, bez variantov a spolocnych poloziek', async () => {
  const c = await ctx({}), p = await c.open('klima-office.html');
  await p.waitForTimeout(800);
  const r = await p.evaluate(async () => {
    const set = n => { Q = newQuote(); Q.customer.name = 'Ján Novák'; S.showInt = true; S.catalog.rows.filter(r => r.kind === 'item').forEach(r => { Q.lines[r.id] = { qty: 0 }; });
      const k = S.catalog.rows.filter(r => r.kind === 'item' && r.id !== 'i-klima')[1]; Q.lines[k.id] = { qty: 2, sell: 100, buy: 40 };
      Q.variants = [{ id: 'v1', stockId: null, name: 'Samsung AR35', buy: 500, sell: 656 }, { id: 'v2', stockId: null, name: 'Daikin', buy: 700, sell: 900 }].slice(0, n); S.module = 'nova'; S.tab = 'ponuka'; renderAll(); };
    const txt = s => document.querySelector(s).textContent.replace(/\s+/g, ' ');
    const out = {};
    for (const n of [1, 2]) {
      set(n); await saveQuote(true); const d = clone(S.quotes.find(x => x.id === Q.id)), t = document.createElement('div'); t.innerHTML = buildOfferHtml().replace(/[\s\S]*<body>/, '');
      out[n] = { label: txt('#sum-label'), total: txt('#sum-total'), cost: txt('#sum-cost'), count: txt('#sum-count'), vars: !document.querySelector('#sum-vars').hidden, table: txt('#tbody'), offer: t.textContent.replace(/\s+/g, ' '), docTotal: d.totals.total, docItems: d.items.map(i => i.name), docVars: (d.variants || []).length };
      S.module = 'cp'; S.cpTab = 'cp'; renderAll(); out[n].sel = document.querySelectorAll('[data-qid="' + d.id + '"] [data-cp="var"]').length;
      Q = quoteFromDoc(d); out[n].reopen = Q.variants.length; out[n].reTotal = totals().total;
    }
    set(1); Q.discPct = 10; out.disc = totals().total;
    set(1); document.querySelector('#tbody tr.var [data-vf="sell"]').value = '700'; document.querySelector('#tbody tr.var [data-vf="sell"]').dispatchEvent(new Event('input', { bubbles: true })); out.edited = [txt('#sum-total'), txt('#tbody tr.var .total')];
    return out;
  });
  const n = s => s.replace(/\s/g, ' ');
  expect(r[1]).toMatchObject({ label: expect.stringMatching(/^cena spolu$/i), count: '2 položky v ponuke', vars: false, docTotal: 856, docVars: 0, sel: 0, reopen: 1, reTotal: 856 });
  expect(n(r[1].total)).toBe('856,00 €'); expect(n(r[1].cost)).toBe('580,00 €');
  expect(r[1].docItems[0]).toBe('Samsung AR35');
  expect(r[1].table).not.toMatch(/Variant A|Cena variantu/i);
  expect(r[1].offer).toContain('Samsung AR35'); expect(r[1].offer).not.toMatch(/Variant|Spoločné položky/); expect(n(r[1].offer)).toContain('Spolu856,00 €');
  expect(r.disc).toBeCloseTo(770.4, 2); expect(r.edited.map(n)).toEqual(['900,00 €', '700,00 €']);
  // dva varianty ostavaju ako doteraz
  expect(r[2]).toMatchObject({ label: expect.stringMatching(/spoločné položky/i), vars: true, docVars: 2, sel: 1, reopen: 2 });
  expect(n(r[2].total)).toBe('200,00 €'); expect(r[2].offer).toMatch(/Varianty zariadenia/);
  expect(c.errors).toEqual([]);
  await c.context.close();
});

test('sql pre zmenu e-mailu existuje a neobsahuje mazanie', () => {
  const s = fs.readFileSync(path.join(root, 'sql', 'ucet-supabase.sql'), 'utf8');
  expect(s).toMatch(/after update of email on auth\.users/i); expect(s).not.toMatch(/\b(delete from|truncate|drop table)\b/i);
});

test('hub: tlacidlo Ucet nezvysi hornu listu a odhlasenie je vzdy dostupne', async () => {
  for (const width of [390, 1000, 1400]) {
    const c = await ctx({}, { viewport: { width, height: 800 } }), hub = await c.open('hub.html');
    await expect(hub.locator('#bacc')).toBeVisible();
    expect(await hub.evaluate(() => document.querySelector('header').offsetHeight)).toBeLessThanOrEqual(78);
    await hub.click('#bacc'); await expect(hub.locator('#ucet [data-x=von]')).toBeVisible();
    await c.context.close();
  }
});

test('starsia ponuka s jednym zariadenim a percentualnou zlavou si po otvoreni necha povodnu cenu', async () => {
  const c = await ctx({}), p = await c.open('klima-office.html');
  await p.waitForTimeout(800);
  const r = await p.evaluate(async () => {
    const k = S.catalog.rows.filter(r => r.kind === 'item' && r.id !== 'i-klima')[1], lines = {};
    S.catalog.rows.filter(r => r.kind === 'item').forEach(r => { lines[r.id] = { qty: 0 }; }); lines[k.id] = { qty: 2, sell: 100, buy: 40 };
    const v = { id: 'v1', stockId: null, name: 'Samsung AR35', buy: 500, sell: 656 }, base = [{ name: k.name, qty: 2, buy: 40, sell: 100, total: 200, profit: 120 }, { name: 'Zľava 10 %', qty: 1, buy: 0, sell: -20, total: -20, profit: -20, disc: true }];
    // tak ukladala ponuku verzia 6.2.10: zľava len zo spoločných položiek
    const d = { id: 'q-stara', number: '2026-900', date: '2026-11-14', customer: { name: 'Ján Novák' }, status: 'odoslana', variants: [Object.assign({ unit: 'kpl' }, v)], baseItems: base, baseTotals: { total: 180, cost: 80, profit: 100 }, items: [Object.assign({ qty: 1, total: 656, profit: 156 }, v), ...base], totals: { total: 836, cost: 580, profit: 256 }, state: { lines, custom: [], variants: [v], disc: 0, discPct: 10 } };
    Q = quoteFromDoc(d); const open = totals().total; await saveQuote(true);
    const s = S.quotes.find(x => x.id === 'q-stara'); return { open, saved: s.totals.total, again: (Q = quoteFromDoc(s), totals().total) };
  });
  expect(r).toEqual({ open: 836, saved: 836, again: 836 });
  await c.context.close();
});

test('klima office sa ukaze aj ked databaza prihlasenia neodpoveda', async () => {
  const c = await ctx({});
  await c.context.route(/\/rest\/v1\/pristup/, () => {});            /* požiadavka visí bez odpovede */
  const p = await c.open('klima-office.html');
  await expect(p.locator('#nav a').first()).toBeVisible({ timeout: 6000 });
  expect(p.url()).toMatch(/klima-office\.html/);
  await c.context.close();
});
