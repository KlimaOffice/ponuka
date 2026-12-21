// Prihlasovanie: simulovany Supabase Auth (ziadna siet, vymyslene udaje). Pozri login.html a tms-auth.js.
const { test, expect, chromium } = require('@playwright/test');
const { url: furl } = require('./helpers');
const url = p => { const [f, q] = p.split('?'); return furl(f) + (q ? '?' + q : ''); };

const CFG = { url: 'https://test-projekt.supabase.co', key: 'sb_publishable_' + 'x'.repeat(30) };
const USERS = { 'test@example.com': { pw: 'Tajne-heslo-123', id: 'user-a' }, 'druha@example.com': { pw: 'Ine-heslo-456', id: 'user-b' } };
const tok = (email, id) => ({ access_token: 'acc-' + id, refresh_token: 'ref-' + id, expires_in: 3600, user: { id, email } });

let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

/* novy kontext bez prihlasenia; Supabase Auth je simulovany cez route */
async function ctx(opts = {}, calls = []) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 }, locale: 'sk-SK' }, opts));
  await context.addInitScript(cfg => { if (!localStorage.getItem('test.init')) { localStorage.setItem('test.init', '1'); if (cfg) localStorage.setItem('tms.auth.cfg', JSON.stringify(cfg)); localStorage.setItem('tms.fx', 'off'); localStorage.setItem('tms.lastBackup', String(Date.now())); sessionStorage.setItem('tms.dismiss', new Date().toLocaleDateString('sv-SE')); } }, opts.noCfg ? null : CFG);
  await context.route(/^https?:/, async route => {
    const req = route.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : {};
    calls.push({ m: req.method(), p: u.pathname + u.search, body, auth: req.headers()['authorization'] || '' });
    const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (!/supabase\.co$/.test(u.hostname)) return json(200, {});
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
      const us = USERS[body.email];
      return us && us.pw === body.password ? json(200, tok(body.email, us.id)) : json(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'refresh_token') return json(200, tok('test@example.com', 'user-a'));
    if (u.pathname === '/auth/v1/signup') return USERS[body.email] ? json(422, { error_code: 'user_already_exists', msg: 'User already registered' }) : json(200, { id: 'novy', email: body.email });
    if (u.pathname === '/auth/v1/recover') return json(200, {});
    if (u.pathname === '/auth/v1/user' && req.method() === 'PUT') return json(200, { id: 'user-a', email: 'test@example.com' });
    if (u.pathname === '/auth/v1/logout') return json(204, {});
    if (u.pathname === '/rest/v1/pristup') return json(200, [{ user_id: u.searchParams.get('user_id').replace('eq.', ''), email: '', schvaleny: true, admin: false, moduly: ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'] }]);
    return json(200, []);
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  return { context, page, errors, calls };
}
const login = async (page, email, pw, remember = true) => {
  await page.fill('#lEmail', email); await page.fill('#lPass', pw);
  if (!remember) await page.uncheck('#lRem');
  await page.click('#vLogin .go');
};

test('bez prihlasenia sa kazda chranena stranka presmeruje na prihlasenie', async () => {
  for (const pg of ['hub.html', 'sukromny.html', 'elsys.html', 'stavba.html', 'calendar.html', 'rozpocet.html']) {
    const { context, page, errors } = await ctx();
    await page.goto(url(pg));
    await page.waitForURL(/login\.html\?next=/);
    expect(page.url()).toContain('next=' + pg);
    await expect(page.locator('#vLogin')).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  }
});

test('prihlasenie: zle heslo, spravne heslo, presmerovanie, relacia po obnoveni a odhlasenie', async () => {
  const calls = [];
  const { context, page, errors } = await ctx({}, calls);
  await page.goto(url('login.html?next=elsys.html'));
  await login(page, 'test@example.com', 'zle-heslo');
  await expect(page.locator('#msg')).toContainText('Nesprávny e-mail alebo heslo');
  await expect(page.locator('#vLogin')).toBeVisible();
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/elsys\.html/);
  await expect(page.locator('#usr .un')).toHaveText('test@example.com');
  // obnova stranky: ostaneme prihlaseni (Zostat prihlaseny = localStorage)
  await page.reload();
  await expect(page.locator('#view')).toBeVisible();
  expect(await page.evaluate(() => !!localStorage.getItem('tms.auth.sess') && !sessionStorage.getItem('tms.auth.sess'))).toBe(true);
  // prihlaseny pouzivatel na login.html ide rovno do systemu
  await page.goto(url('login.html'));
  await page.waitForURL(/\/hub\.html/);
  await expect(page.locator('#bout .em')).toHaveText('test@example.com');
  // odhlasenie z hubu
  await page.click('#bout');
  await page.waitForURL(/\/login\.html/);
  expect(await page.evaluate(() => localStorage.getItem('tms.auth.sess'))).toBeNull();
  await page.goto(url('rozpocet.html'));
  await page.waitForURL(/login\.html\?next=rozpocet/);
  expect(calls.some(c => c.p.startsWith('/auth/v1/logout'))).toBe(true);
  expect(errors).toEqual([]);
  await context.close();
});

test('bez Zostat prihlaseny sa relacia drzi len v okne (sessionStorage)', async () => {
  const { context, page } = await ctx();
  await page.goto(url('login.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw, false);
  await page.waitForURL(/\/hub\.html/);
  expect(await page.evaluate(() => [!!sessionStorage.getItem('tms.auth.sess'), !!localStorage.getItem('tms.auth.sess')])).toEqual([true, false]);
  await page.reload();
  await expect(page.locator('#bout')).toBeVisible();
  await context.close();
});

test('odhlasenie z modulu (menu) a v palete prikazov', async () => {
  const { context, page, errors } = await ctx();
  await page.goto(url('login.html?next=sukromny.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/sukromny\.html/);
  await page.click('#blogout');
  await page.waitForURL(/\/login\.html/);
  await page.goto(url('login.html?next=calendar.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/calendar\.html/);
  await expect(page.locator('#ttl')).not.toBeEmpty();
  await page.keyboard.press('Control+k');
  await page.fill('#gsin', 'odhlasit');
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/login\.html/);
  expect(errors).toEqual([]);
  await context.close();
});

test('vsetky moduly funguju po prihlaseni', async () => {
  const { context, page, errors } = await ctx();
  await page.goto(url('login.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/hub\.html/);
  for (const pg of ['sukromny', 'elsys', 'stavba', 'calendar', 'rozpocet']) {
    await page.goto(url(pg + '.html'));
    await expect(page.locator('#tabs button').first()).toBeVisible();
    await expect(page.locator('#ttl')).not.toBeEmpty();
    await expect(page.locator('#usr .un')).toHaveText('test@example.com');
  }
  expect(errors).toEqual([]);
  await context.close();
});

test('offline-first: bez internetu ostane relacia platna a appka funguje s lokalnymi datami', async () => {
  const { context, page, errors } = await ctx();
  await page.goto(url('login.html?next=elsys.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/elsys\.html/);
  // relacia je po expiracii, internet nie je: nic nas nema odhlasit
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tms.auth.sess')); s.exp = Date.now() - 1000; localStorage.setItem('tms.auth.sess', JSON.stringify(s)); });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#view')).toBeVisible();
  await expect(page).toHaveURL(/elsys\.html/);
  await page.evaluate(() => window.TMSAuth.refresh());
  expect(await page.evaluate(() => window.TMSAuth.ok())).toBe(true);
  await page.click('#tabs button[data-t="contacts"]');
  await page.click('#addb');
  await page.fill('#f_name', 'Offline klient');
  await page.click('#msave');
  await expect(page.locator('.item', { hasText: 'Offline klient' })).toHaveCount(1);
  // prihlasenie bez internetu ma zrozumitelnu hlasku
  await context.unrouteAll();
  await context.route(/^https?:/, r => r.abort('internetdisconnected'));
  await page.evaluate(() => localStorage.removeItem('tms.auth.sess'));
  await page.goto(url('login.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await expect(page.locator('#msg')).toContainText('Bez internetu');
  expect(errors).toEqual([]);
  await context.close();
});

test('jedno prihlasenie: modul s rovnakym Supabase projektom pouzije prihlasenie systemu', async () => {
  const calls = [];
  const { context, page, errors } = await ctx({}, calls);
  await page.goto(url('login.html?next=elsys.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/elsys\.html/);
  await page.evaluate(cfg => localStorage.setItem('elsys.cfg', JSON.stringify(cfg)), CFG);
  await page.reload();
  await expect(page.locator('#view')).toBeVisible();
  await expect(page.locator('#synct')).not.toHaveText('Treba sa prihlásiť');
  await page.click('#tabs button[data-t="contacts"]');
  await page.click('#addb'); await page.fill('#f_name', 'Cloud klient'); await page.click('#msave');
  await expect.poll(() => calls.some(c => c.m === 'POST' && c.p.startsWith('/rest/v1/docs') && c.auth === 'Bearer acc-user-a'), { timeout: 8000 }).toBe(true);
  expect(errors).toEqual([]);
  await context.close();
});

test('registracia: potvrdenie e-mailom, existujuci e-mail, nezhoda hesiel', async () => {
  const calls = [];
  const { context, page, errors } = await ctx({}, calls);
  await page.goto(url('login.html'));
  await page.click('[data-go="vReg"]');
  await page.fill('#rEmail', 'nova@example.com'); await page.fill('#rPass', 'Dlhe-heslo-789'); await page.fill('#rPass2', 'ine-heslo');
  await page.click('#vReg .go');
  await expect(page.locator('#msg')).toContainText('Heslá sa nezhodujú');
  await page.fill('#rPass2', 'Dlhe-heslo-789');
  await page.click('#vReg .go');
  await expect(page.locator('#vLogin')).toBeVisible();
  await expect(page.locator('#msg')).toContainText('Účet je vytvorený');
  expect(calls.find(c => c.p === '/auth/v1/signup').body).toEqual({ email: 'nova@example.com', password: 'Dlhe-heslo-789' });
  await page.click('[data-go="vReg"]');
  await page.fill('#rEmail', 'test@example.com'); await page.fill('#rPass', 'Dlhe-heslo-789'); await page.fill('#rPass2', 'Dlhe-heslo-789');
  await page.click('#vReg .go');
  await expect(page.locator('#msg')).toContainText('už je zaregistrovaný');
  expect(errors).toEqual([]);
  await context.close();
});
test('zabudnute heslo a nastavenie noveho hesla z odkazu v e-maile', async () => {
  const calls = [];
  const { context, page, errors } = await ctx({}, calls);
  await page.goto(url('login.html'));
  await page.click('[data-go="vForgot"]');
  await page.fill('#fEmail', 'test@example.com');
  await page.click('#vForgot .go');
  await expect(page.locator('#msg')).toContainText('poslali sme naň odkaz');
  expect(calls.some(c => c.p.startsWith('/auth/v1/recover') && c.body.email === 'test@example.com')).toBe(true);
  // odkaz z e-mailu: #access_token=...&type=recovery
  await page.goto(url('login.html') + '#access_token=rec-token-1&type=recovery&refresh_token=x');
  await page.reload();
  await expect(page.locator('#vNew')).toBeVisible();
  await page.fill('#nPass', 'Nove-heslo-2026'); await page.fill('#nPass2', 'Nove-heslo-2026');
  await page.click('#vNew .go');
  await expect(page.locator('#msg')).toContainText('Heslo je zmenené');
  const put = calls.find(c => c.m === 'PUT' && c.p === '/auth/v1/user');
  expect(put.auth).toBe('Bearer rec-token-1');
  expect(put.body).toEqual({ password: 'Nove-heslo-2026' });
  expect(page.url()).not.toContain('access_token');
  expect(errors).toEqual([]);
  await context.close();
});

test('pripojenie: pri prvom spusteni sa vypyta, kluc service_role sa odmietne', async () => {
  const { context, page, errors } = await ctx({ noCfg: true });
  await context.route(/tms-config\.js$/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: "window.TMS_AUTH_DEFAULT={url:'',key:'',redirect:''};" }));
  await page.goto(url('login.html'));
  await expect(page.locator('#vSetup')).toBeVisible();
  await page.fill('#sUrl', 'http://zla-adresa.sk'); await page.fill('#sKey', 'x'.repeat(40));
  await page.click('#vSetup .go');
  await expect(page.locator('#msg')).toContainText('https://');
  const srv = 'e30.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64') + '.sig';
  await page.fill('#sUrl', CFG.url); await page.fill('#sKey', srv + 'x'.repeat(10));
  await page.click('#vSetup .go');
  await expect(page.locator('#msg')).toContainText('service_role');
  expect(await page.evaluate(() => localStorage.getItem('tms.auth.cfg'))).toBeNull();
  await page.fill('#sKey', CFG.key);
  await page.click('#vSetup .go');
  await expect(page.locator('#vLogin')).toBeVisible();
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tms.auth.cfg'))).url).toBe(CFG.url);
  expect(errors).toEqual([]);
  await context.close();
});

test('dalsi ucet v tom istom zariadeni nevidi cudzie data; po navrate sa vratia', async () => {
  const { context, page, errors } = await ctx();
  await page.goto(url('login.html?next=sukromny.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/sukromny\.html/);
  // existujuce data patria prvemu prihlasenemu
  await page.click('#tabs button[data-t="notes"]');
  await page.click('#addb'); await page.fill('#f_title', 'Moja tajna poznamka'); await page.click('#msave');
  await expect(page.locator('.item', { hasText: 'Moja tajna poznamka' })).toHaveCount(1);
  await page.waitForTimeout(300);
  await page.click('#blogout'); await page.waitForURL(/\/login\.html/);
  await page.goto(url('login.html?next=sukromny.html'));
  await login(page, 'druha@example.com', USERS['druha@example.com'].pw);
  await page.waitForURL(/\/sukromny\.html/);
  await page.click('#tabs button[data-t="notes"]');
  await expect(page.locator('.item')).toHaveCount(0);
  await expect(page.locator('#usr .un')).toHaveText('druha@example.com');
  await page.click('#blogout'); await page.waitForURL(/\/login\.html/);
  await page.goto(url('login.html?next=sukromny.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/sukromny\.html/);
  await page.click('#tabs button[data-t="notes"]');
  await expect(page.locator('.item', { hasText: 'Moja tajna poznamka' })).toHaveCount(1);
  expect(errors).toEqual([]);
  await context.close();
});

test('vzhlad: karta, oko hesla, prepinac animacie, reduced motion, mobil 390 px', async () => {
  let { context, page, errors } = await ctx();
  await page.goto(url('login.html'));
  await expect(page.locator('.card .logo')).toBeVisible();
  await expect(page.locator('#sky')).toBeVisible();
  const box = await page.locator('#sky').boundingBox();
  expect(box.width).toBeGreaterThan(1200);
  await page.fill('#lPass', 'tajne');
  expect(await page.getAttribute('#lPass', 'type')).toBe('password');
  await page.click('[data-eye="lPass"]');
  expect(await page.getAttribute('#lPass', 'type')).toBe('text');
  await page.click('[data-eye="lPass"]');
  expect(await page.getAttribute('#lPass', 'type')).toBe('password');
  await expect(page.locator('#bAnim')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#bAnim');
  await expect(page.locator('#bAnim')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.documentElement.classList.contains('still'))).toBe(true);
  await page.click('#sky', { position: { x: 100, y: 100 }, force: true });
  await context.close();
  // prefers-reduced-motion: staticke pozadie
  ({ context, page, errors } = await ctx({ reducedMotion: 'reduce' }));
  await page.goto(url('login.html'));
  await expect(page.locator('#bAnim')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.documentElement.classList.contains('still'))).toBe(true);
  await context.close();
  // mobil
  ({ context, page, errors } = await ctx({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }));
  await page.goto(url('login.html'));
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const small = await page.evaluate(() => Array.from(document.querySelectorAll('.view.on button, .view.on input:not([type=checkbox]), .tbtn, .chk')).filter(e => e.offsetParent && e.getBoundingClientRect().height < 43 && !e.classList.contains('lnk')).map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().height)));
  expect(small).toEqual([]);
  expect(errors).toEqual([]);
  await context.close();
});

test('neschvaleny ucet vidi obrazovku cakania s odhlasenim', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'sk-SK' });
  await context.addInitScript(cfg => { localStorage.setItem('tms.auth.cfg', JSON.stringify(cfg)); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'a', refresh: 'r', exp: Date.now() + 36e5, email: 'x@example.com', uid: 'u1', remember: true })); localStorage.setItem('tms.auth.owner', 'u1'); localStorage.setItem('tms.fx', 'off'); }, CFG);
  await context.route(/^https?:/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await context.newPage();
  await page.goto(url('login.html?cakam=1'));
  await expect(page.locator('#vWait')).toBeVisible();
  await expect(page).toHaveURL(/cakam=1/);
  await context.close();
});

test('predvolene pripojenie z tms-config.js: login sa nespyta na pripojenie', async () => {
  const { context, page } = await ctx({ noCfg: true });
  await page.goto(url('login.html'));
  await expect(page.locator('#vLogin')).toBeVisible();
  await expect(page.locator('#vSetup')).toBeHidden();
  await context.close();
});

test('klima office: druhy ucet nezdedi prihlasenie do spolocnej databazy ani data; po navrate sa vratia', async () => {
  const { context, page, errors } = await ctx();
  await page.goto(url('login.html?next=hub.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/hub\.html/);
  await page.evaluate(() => { localStorage.setItem('klimaoffice-cloud', '{"url":"https://xx.supabase.co","key":"k","email":"martin@example.com"}'); localStorage.setItem('klimaoffice:customers/c1', '{"name":"Tajny zakaznik"}'); localStorage.setItem('klima.theme', 'light'); });
  await page.click('#bout'); await page.waitForURL(/\/login\.html/);
  await page.goto(url('login.html'));
  await login(page, 'druha@example.com', USERS['druha@example.com'].pw);
  await page.waitForURL(/\/hub\.html/);
  const mid = await page.evaluate(() => ({ cloud: localStorage.getItem('klimaoffice-cloud'), cust: localStorage.getItem('klimaoffice:customers/c1'), theme: localStorage.getItem('klima.theme') }));
  expect(mid.cloud).toBeNull(); expect(mid.cust).toBeNull();
  expect(mid.theme).toBe('light');                                   /* vzhlad patri zariadeniu */
  await page.click('#bout'); await page.waitForURL(/\/login\.html/);
  await page.goto(url('login.html'));
  await login(page, 'test@example.com', USERS['test@example.com'].pw);
  await page.waitForURL(/\/hub\.html/);
  const back = await page.evaluate(() => ({ cloud: localStorage.getItem('klimaoffice-cloud'), cust: localStorage.getItem('klimaoffice:customers/c1') }));
  expect(back.cloud).toContain('martin@example.com'); expect(back.cust).toContain('Tajny zakaznik');
  expect(errors).toEqual([]);
  await context.close();
});
