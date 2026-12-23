// Prístup k modulom a správa používateľov: simulovaný Supabase (žiadna sieť, vymyslené údaje).
const { test, expect, chromium } = require('@playwright/test');
const { url: furl } = require('./helpers');
const url = p => { const [f, q] = p.split('?'); return furl(f) + (q ? '?' + q : ''); };

const CFG = { url: 'https://test-projekt.supabase.co', key: 'sb_publishable_' + 'x'.repeat(30) };
const ALL = ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'];
const row = (o = {}) => Object.assign({ user_id: 'user-a', email: 'test@example.com', schvaleny: true, admin: false, moduly: ALL, vytvorene: '2026-12-01T10:00:00Z' }, o);

test.setTimeout(120000);
let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

/* prihlásený používateľ user-a; state.mode: 'row' (state.row), 'missing' (tabuľka neexistuje), 'down' (sieť padla), state.list = zoznam pre admina */
async function ctx(state, opts = {}) {
  const calls = [];
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, locale: 'sk-SK' });
  await context.addInitScript(([cfg, cache]) => {
    sessionStorage.setItem('tms.dismiss', new Date().toLocaleDateString('sv-SE'));   /* plati pre kartu, preto v kazdej: inak sa v hube otvori ranny plan */
    if (localStorage.getItem('test.init')) return;
    localStorage.setItem('test.init', '1');
    localStorage.setItem('tms.auth.cfg', JSON.stringify(cfg));
    localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'acc-a', refresh: 'ref-a', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'user-a', remember: true }));
    localStorage.setItem('tms.auth.owner', 'user-a');
    if (cache) localStorage.setItem('tms.auth.access.user-a', JSON.stringify(cache));
    localStorage.setItem('tms.fx', 'off'); localStorage.setItem('tms.lastBackup', String(Date.now()));
  }, [CFG, opts.cache || null]);
  await context.route(/^https?:/, async route => {
    const req = route.request(), u = new URL(req.url());
    const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    calls.push({ m: req.method(), p: u.pathname + u.search, body: req.postData() ? JSON.parse(req.postData()) : null });
    if (!/supabase\.co$/.test(u.hostname)) return json(200, {});
    if (u.pathname === '/auth/v1/token') return json(200, { access_token: 'acc-a', refresh_token: 'ref-a', expires_in: 3600, user: { id: 'user-a', email: 'test@example.com' } });
    if (u.pathname === '/rest/v1/rpc/zmaz_ucet') { if (state.rpcFail) return json(400, { message: 'chyba' }); const id = JSON.parse(req.postData()).p_user; state.list = state.list.filter(x => x.user_id !== id); return json(200, null); }
    if (u.pathname === '/rest/v1/pristup') {
      if (state.mode === 'down') return route.abort();
      if (state.mode === 'missing') return json(404, { code: 'PGRST205', message: 'Could not find the table' });
      if (req.method() === 'PATCH') { const id = u.searchParams.get('user_id').replace('eq.', ''); const r = state.list.find(x => x.user_id === id); Object.assign(r, JSON.parse(req.postData())); return json(200, [r]); }
      if (u.searchParams.get('user_id')) return json(200, state.row ? [state.row] : []);
      return json(200, state.list || []);
    }
    return json(200, []);
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  return { context, page, errors, calls };
}

test('neschvaleny ucet sa dostane len na obrazovku cakania', async () => {
  const { context, page } = await ctx({ mode: 'row', row: row({ schvaleny: false, moduly: [] }) });
  await page.goto(url('elsys.html'));
  await page.waitForURL(/login\.html\?cakam=1/);
  await context.close();
});

test('schvaleny vidi len povolene moduly, ostatne presmeruje na hub', async () => {
  const { context, page } = await ctx({ mode: 'row', row: row({ moduly: ['elsys'] }) });
  await page.goto(url('elsys.html'));
  await page.waitForTimeout(1200);
  expect(page.url()).toMatch(/\/elsys\.html/);
  await page.goto(url('sukromny.html'));
  await page.waitForURL(/\/hub\.html/);
  await context.close();
});

test('chybajuca tabulka pristup nikoho nezamkne', async () => {
  const { context, page } = await ctx({ mode: 'missing' });
  await page.goto(url('sukromny.html'));
  await page.waitForTimeout(1500);
  expect(page.url()).toMatch(/\/sukromny\.html/);
  expect(await page.evaluate(() => TMSAuth.canUse('stavba'))).toBe(true);
  await context.close();
});

test('bez siete sa pouzije ulozene opravnenie', async () => {
  const ok = await ctx({ mode: 'down' }, { cache: { schvaleny: true, admin: false, moduly: ['elsys'] } });
  await ok.page.goto(url('elsys.html'));
  await ok.page.waitForTimeout(1200);
  expect(ok.page.url()).toMatch(/\/elsys\.html/);
  await ok.context.close();
  const no = await ctx({ mode: 'down' }, { cache: { schvaleny: false, admin: false, moduly: [] } });
  await no.page.goto(url('elsys.html'), { waitUntil: 'commit' });
  await no.page.waitForURL(/login\.html\?cakam=1/);
  await no.context.close();
});

test('admin je rozpoznany, bezny pouzivatel nie', async () => {
  const a = await ctx({ mode: 'row', row: row({ admin: true }) });
  await a.page.goto(url('hub.html'));
  await a.page.waitForTimeout(800);
  expect(await a.page.evaluate(() => TMSAuth.isAdmin())).toBe(true);
  await a.context.close();
  const b = await ctx({ mode: 'row', row: row() });
  await b.page.goto(url('hub.html'));
  await b.page.waitForTimeout(800);
  expect(await b.page.evaluate(() => TMSAuth.isAdmin())).toBe(false);
  await b.context.close();
});

test('hub a paleta ukazu len povolene moduly; admin ma Spravu pouzivatelov', async () => {
  const a = await ctx({ mode: 'row', row: row({ moduly: ['elsys'] }) });
  await a.page.goto(url('hub.html'));
  await a.page.waitForTimeout(1000);
  const names = await a.page.evaluate(() => [...document.querySelectorAll('#mgrid .gc')].map(b => b.getAttribute('aria-label')));
  expect(names).toEqual(['Práca ElsysPro']);
  await a.context.close();
  const b = await ctx({ mode: 'row', row: row({ admin: true }) });
  await b.page.goto(url('elsys.html'));
  await b.page.waitForTimeout(1000);
  await b.page.keyboard.press('Control+k');
  await b.page.fill('#gsin', 'pouzivatel');
  await expect(b.page.locator('#gsres')).toContainText('Správa používateľov');
  await b.context.close();
});

test('sprava: admin schvali ucet a nastavi moduly (PATCH)', async () => {
  const list = [row({ user_id: 'user-a', email: 'admin@example.com', admin: true }), row({ user_id: 'u2', email: 'novy@example.com', schvaleny: false, moduly: [] })];
  const a = await ctx({ mode: 'row', row: list[0], list });
  await a.page.goto(url('sprava.html'));
  await expect(a.page.locator('.u')).toHaveCount(1);
  await expect(a.page.locator('.u .em')).toHaveText('novy@example.com');
  await a.page.locator('[data-a="on"]').click();
  await expect(a.page.locator('#toast')).toContainText('schválený');
  expect(a.calls.some(c => c.m === 'PATCH' && c.body && c.body.schvaleny === true)).toBe(true);
  await a.page.locator('[data-f="all"]').click();
  await a.page.locator('.u[data-id="u2"] [data-m="elsys"]').check();
  await expect.poll(() => a.calls.some(c => c.m === 'PATCH' && c.body && Array.isArray(c.body.moduly) && c.body.moduly.includes('elsys'))).toBe(true);
  await expect(a.page.locator('.u[data-id="user-a"] [data-a]')).toHaveCount(0);
  await a.context.close();
});

test('sprava: bezny pouzivatel sa dostane na hub; mobil bez horizontalneho posunu', async () => {
  const b = await ctx({ mode: 'row', row: row() });
  await b.page.goto(url('sprava.html'));
  await b.page.waitForURL(/\/hub\.html/);
  await b.context.close();
  const m = await ctx({ mode: 'row', row: row({ admin: true }), list: [row({ admin: true })] }, { viewport: { width: 390, height: 800 } });
  await m.page.goto(url('sprava.html'));
  await m.page.locator('[data-f="all"]').click();
  await expect(m.page.locator('.u')).toHaveCount(1);
  expect(await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await m.context.close();
});

test('sync docs: kluc user_id,col,id; stary projekt (col,id) sa pouzije ako zalozny', async () => {
  for (const oldDb of [false, true]) {
    const a = await ctx({ mode: 'row', row: row() });
    const seen = [];
    await a.context.route(/\/rest\/v1\/docs/, async route => {
      const u = new URL(route.request().url());
      if (route.request().method() === 'POST') {
        seen.push(u.searchParams.get('on_conflict'));
        if (oldDb && u.searchParams.get('on_conflict') === 'user_id,col,id') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'there is no unique or exclusion constraint matching the ON CONFLICT specification' }) });
        return route.fulfill({ status: 201, body: '' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await a.page.goto(url('elsys.html'));
    await a.page.evaluate(() => localStorage.setItem('elsys.cfg', localStorage.getItem('tms.auth.cfg')));
    await a.page.reload();
    await a.page.waitForTimeout(800);
    await a.page.evaluate(async () => { const D = window.__mod.D; D.put('settings', { id: 'main', x: 1 }); await D.sync(); });
    await expect.poll(() => seen.length > 0 && (!oldDb || seen.includes('col,id')), { timeout: 8000 }).toBe(true);
    expect(seen[0]).toBe('user_id,col,id');
    if (oldDb) expect(seen).toContain('col,id');
    await a.context.close();
  }
});

test('cakacia obrazovka sa po schvaleni sama odomkne', async () => {
  const a = await ctx({ mode: 'row', row: row({ schvaleny: false, moduly: [] }) });
  await a.page.goto(url('elsys.html'));
  await a.page.waitForURL(/login\.html\?cakam=1/);
  await expect(a.page.locator('#vWait')).toBeVisible();
  await a.context.route(/\/rest\/v1\/pristup/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([row()]) }));
  await a.page.evaluate(() => dispatchEvent(new Event('focus')));
  await a.page.waitForURL(/\/hub\.html/);
  await a.context.close();
});

test('karusel s mensim poctom modulov: predna karta je rovno, prepinanie 2 a 3 moduly', async () => {
  for (const mods of [['sukromny', 'klima'], ['elsys', 'stavba', 'kalendar'], ['rozpocet']]) {
    const a = await ctx({ mode: 'row', row: row({ moduly: mods }) });
    await a.page.goto(url('hub.html'));
    await a.page.evaluate(() => localStorage.setItem('tms.hubview', 'carousel'));
    await a.page.reload();
    await a.page.waitForTimeout(1500);
    await expect(a.page.locator('.mc')).toHaveCount(mods.length);
    const front = a.page.locator('.mc[data-pos="front"]');
    await expect(front).toHaveCount(1);
    const wide = async () => (await front.boundingBox()).width;
    expect(await wide()).toBeGreaterThan(230);                  /* rovno k pozorovatelovi, nie nakrivo */
    if (mods.length > 1) {
      const first = await front.getAttribute('data-i');
      await a.page.click('#next');
      await a.page.waitForTimeout(1300);
      await expect(front).toHaveCount(1);
      expect(await front.getAttribute('data-i')).not.toBe(first);
      expect(await wide()).toBeGreaterThan(230);
      await a.page.click('#prev');
      await a.page.waitForTimeout(1300);
      expect(await front.getAttribute('data-i')).toBe(first);
    } else {
      await expect(a.page.locator('#prev')).toBeHidden();
    }
    if (mods.length === 2) await a.page.screenshot({ path: 'screenshots/hub-karusel-2-moduly.png' });
    await a.context.close();
  }
});

test('sprava: zmazanie uctu vyzaduje napisat e-mail, vola RPC zmaz_ucet a riadok zmizne; spravca a vlastny ucet nemaju tlacidlo', async () => {
  const list = [row({ user_id: 'user-a', email: 'admin@example.com', admin: true }), row({ user_id: 'u2', email: 'novy@example.com', schvaleny: true }), row({ user_id: 'u3', email: 'druhy-admin@example.com', admin: true })];
  const a = await ctx({ mode: 'row', row: list[0], list });
  await a.page.goto(url('sprava.html'));
  await a.page.locator('[data-f="all"]').click();
  await expect(a.page.locator('.u')).toHaveCount(3);
  await expect(a.page.locator('.u[data-id="user-a"] [data-a="del"]')).toHaveCount(0);   /* vlastny ucet */
  await expect(a.page.locator('.u[data-id="u3"] [data-a="del"]')).toHaveCount(0);       /* iny spravca */
  await a.page.locator('.u[data-id="u2"] [data-a="del"]').click();
  const ok = a.page.locator('#dok');
  await expect(a.page.locator('#dlg')).toBeVisible();
  await expect(ok).toBeDisabled();
  await a.page.fill('#dem', 'iny@example.com');
  await expect(ok).toBeDisabled();
  expect(a.calls.some(c => /rpc\/zmaz_ucet/.test(c.p))).toBe(false);
  await a.page.fill('#dem', 'novy@example.com');
  await expect(ok).toBeEnabled();
  await ok.click();
  await expect(a.page.locator('.u')).toHaveCount(2);
  const c = a.calls.find(x => /rpc\/zmaz_ucet/.test(x.p));
  expect(c.m).toBe('POST'); expect(c.body).toEqual({ p_user: 'u2' });
  await expect(a.page.locator('#toast')).toContainText('zmazaný');
  await a.context.close();
});

test('sprava: zlyhanie mazania ukaze chybu a riadok ostane', async () => {
  const list = [row({ user_id: 'user-a', email: 'admin@example.com', admin: true }), row({ user_id: 'u2', email: 'novy@example.com' })];
  const a = await ctx({ mode: 'row', row: list[0], list, rpcFail: true });
  await a.page.goto(url('sprava.html'));
  await a.page.locator('[data-f="all"]').click();
  await a.page.locator('.u[data-id="u2"] [data-a="del"]').click();
  await a.page.fill('#dem', 'novy@example.com');
  await a.page.locator('#dok').click();
  await expect(a.page.locator('#toast')).toContainText('nepodarilo');
  await expect(a.page.locator('.u')).toHaveCount(2);
  await a.context.close();
});

test('klima office: registracia noveho uctu v spolocnej databaze', async () => {
  const { context, page, errors } = await ctx({ mode: 'row', row: row() });
  const calls = [];
  await context.route(/https:\/\/ko-test\.supabase\.co\/.*/, r => {
    const req = r.request(), u = new URL(req.url());
    calls.push({ m: req.method(), p: u.pathname, body: req.postData() ? JSON.parse(req.postData()) : null });
    if (u.pathname === '/auth/v1/signup') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'novy-ko', email: 'novy@example.com' }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto(url('klima-office.html') + '#zaloha');
  await page.waitForSelector('#cl-url');
  await page.fill('#cl-url', 'https://ko-test.supabase.co');
  await page.fill('#cl-key', 'sb_publishable_' + 'x'.repeat(30));
  await page.fill('#cl-mail', 'novy@example.com');
  await page.fill('#cl-pw', 'Fiktivne-heslo-123');
  await page.click('[data-act="cl-signup"]');
  await expect(page.locator('#cl-msg')).toContainText('Účet je vytvorený');
  const su = calls.find(c => c.p === '/auth/v1/signup');
  expect(su && su.body.email).toBe('novy@example.com');
  expect(calls.some(c => c.p === '/auth/v1/token')).toBe(false);   /* po registrácii sa neprihlasuje */
  await page.fill('#cl-pw', 'x');
  await page.fill('#cl-key', '');
  await page.click('[data-act="cl-signup"]');
  await expect(page.locator('#cl-msg')).toContainText('Vyplň');
  await context.close();
});

test('klima office: majitel odoberie pristup a zmaze ucet (dialog s e-mailom)', async () => {
  const { context, page } = await ctx({ mode: 'row', row: row() });
  await context.addInitScript(() => localStorage.setItem('klimaoffice-cloud', JSON.stringify({ url: 'https://ko-test.supabase.co', key: 'sb_publishable_' + 'x'.repeat(30), email: 'me@example.com', role: 'majitel', ses: { access: 'a', refresh: 'r', exp: Date.now() + 36e5 } })));
  const calls = [];
  const users = [{ user_id: 'me', email: 'me@example.com', role: 'majitel' }, { user_id: 'u2', email: 'monter@example.com', role: 'monter' }, { user_id: 'u3', email: 'novy@example.com', role: null }];
  await context.route(/https:\/\/ko-test\.supabase\.co\/.*/, r => {
    const req = r.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push({ p: u.pathname, body });
    const ok = b => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    if (u.pathname.endsWith('/rpc/my_role')) return ok('majitel');
    if (u.pathname.endsWith('/rpc/list_users')) return ok(users);
    if (u.pathname.endsWith('/rpc/set_role') || u.pathname.endsWith('/rpc/zmaz_ucet')) return ok(null);
    return ok([]);
  });
  await page.goto(url('klima-office.html') + '#zaloha');
  await expect(page.locator('[data-role-user="u2"]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-act="ro-off"][data-u="me"]')).toHaveCount(0);   /* vlastný účet */
  await expect(page.locator('[data-act="ro-del"][data-u="me"]')).toHaveCount(0);
  await expect(page.locator('[data-act="ro-off"][data-u="u3"]')).toHaveCount(0);   /* už bez roly */
  await page.locator('[data-act="ro-off"][data-u="u2"]').click();
  await expect.poll(() => calls.some(c => /set_role$/.test(c.p) && c.body.p_user === 'u2' && c.body.p_role === '')).toBe(true);
  await page.locator('[data-act="ro-del"][data-u="u3"]').click();
  await expect(page.locator('#kdlg')).toBeVisible();
  await expect(page.locator('#kdok')).toBeDisabled();
  await page.fill('#kdin', 'iny@example.com');
  await expect(page.locator('#kdok')).toBeDisabled();
  await page.fill('#kdin', 'novy@example.com');
  await expect(page.locator('#kdok')).toBeEnabled();
  await page.click('#kdok');
  await expect.poll(() => calls.some(c => /zmaz_ucet$/.test(c.p) && c.body.p_user === 'u3')).toBe(true);
  await context.close();
});

test('klima office: ucet zaregistrovany pocas behu pribudne po otvoreni karty; pri vypadku zoznam ostane', async () => {
  const { context, page } = await ctx({ mode: 'row', row: row() });
  await context.addInitScript(() => localStorage.setItem('klimaoffice-cloud', JSON.stringify({ url: 'https://ko-test.supabase.co', key: 'sb_publishable_' + 'x'.repeat(30), email: 'me@example.com', role: 'majitel', ses: { access: 'a', refresh: 'r', exp: Date.now() + 36e5 } })));
  const users = [{ user_id: 'me', email: 'me@example.com', role: 'majitel' }];
  let fail = false, lists = 0;
  await context.route(/https:\/\/ko-test\.supabase\.co\/.*/, r => {
    const p = new URL(r.request().url()).pathname, ok = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    if (p.endsWith('/rpc/my_role')) return ok('majitel');
    if (p.endsWith('/rpc/list_users')) { lists++; return fail ? ok({ message: 'vypadok' }, 500) : ok(users); }
    return ok([]);
  });
  const reopen = async () => { const n = lists; await page.locator('#nav a').first().click(); await page.locator('#nav a[href="#zaloha"]').click(); await expect.poll(() => lists).toBe(n + 1); };
  await page.goto(url('klima-office.html') + '#zaloha');
  await expect(page.locator('[data-role-user="me"]')).toBeVisible({ timeout: 15000 });
  users.push({ user_id: 'brat', email: 'brat@example.com', role: null });
  await reopen();
  await expect(page.locator('[data-role-user="brat"]')).toBeVisible();
  fail = true;
  await reopen();
  await page.waitForTimeout(300);
  await expect(page.locator('[data-role-user="brat"]')).toBeVisible();
  expect(lists).toBeLessThanOrEqual(4);                              /* žiadne opakované načítavanie dokola */
  await context.close();
});
