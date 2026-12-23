// Web verzia: appka sa otvorí aj bez internetu a do uloženej kópie idú len súbory appky (vymyslené údaje, lokálny server).
const { test, expect } = require('@playwright/test');
const http = require('http'), fs = require('fs'), path = require('path');
const { root, day } = require('./helpers');
const dir = process.env.TMS_DIR || root, TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let srv, base, hits;

test.beforeAll(async () => {
  srv = http.createServer((q, s) => { const f = path.join(dir, path.basename(new URL(q.url, 'http://x').pathname)); hits.push(path.basename(f)); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': (TYP[path.extname(f)] || 'text/plain') + ';charset=utf-8' }); s.end(fs.readFileSync(f)); });
  hits = []; await new Promise(r => srv.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + srv.address().port + '/';
});
test.afterAll(() => srv.close());

test('hub aj moduly sa otvoria bez internetu, udaje sa do kopie neukladaju', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }), errors = [];
  await c.addInitScript(d => { localStorage.setItem('tms.auth.cfg', '{}'); localStorage.setItem('tms.fx', 'off'); localStorage.setItem('tms.lastBackup', String(Date.now())); localStorage.setItem('tms.auth.owner', 'user-test-1'); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'a', refresh: 'b', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'user-test-1', remember: true })); sessionStorage.setItem('tms.dismiss', d); }, day(0));
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.goto(base + 'hub.html'); await expect(p.locator('#bdnes')).toBeVisible();
  await p.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => p.evaluate(async () => { const k = await caches.keys(); return k.length ? (await (await caches.open(k[0])).keys()).length : 0; })).toBeGreaterThan(20);
  const files = await p.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map(r => new URL(r.url)).map(u => (u.origin === location.origin ? '' : u.origin) + u.pathname + u.search));
  expect(files.every(f => /^\/[\w.-]+$/.test(f))).toBe(true); expect(files).not.toContain('/index.html');
  await p.reload(); srv.closeAllConnections(); await c.setOffline(true);
  await p.goto(base + 'hub.html'); await expect(p.locator('#bdnes')).toBeVisible();
  await p.goto(base + 'elsys.html?hub=1'); await expect(p.locator('#tabs button').first()).toBeAttached();
  await p.goto(base + 'app.html?hub=1'); await expect(p.locator('#view h1').first()).toBeVisible();
  expect(errors).toEqual([]); await c.close();
});

test('kazdy subor zo zoznamu kopie v projekte existuje a nechyba ziadna stranka ani skript', () => {
  const list = JSON.parse(/const FILES = (\[[^\]]+\])/.exec(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'))[1].replace(/'/g, '"'));
  expect(list.filter(f => !fs.existsSync(path.join(dir, f)))).toEqual([]);
  const web = fs.readdirSync(dir).filter(f => /\.html$|^tms-.*\.(js|css)$/.test(f) && !['index.html', 'klima-office.html'].includes(f));
  expect(web.filter(f => !list.includes(f))).toEqual([]);
});

test('kazda stranka appky ma ikonu, prehliadac si nepyta chybajuce subory', async ({ browser }) => {
  const c = await browser.newContext({ serviceWorkers: 'block' }), zle = [];
  await c.addInitScript(() => { localStorage.setItem('tms.auth.cfg', '{}'); localStorage.setItem('tms.fx', 'off'); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'x', refresh: 'x', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'user-test-1', remember: true })); });
  const p = await c.newPage(); p.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) zle.push(r.url()); });
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.html') && f !== 'index.html')) {   // index.html je ponuka pre zakaznika
    await p.goto(base + f); const h = await p.evaluate(() => { const l = document.querySelector('link[rel="icon"]'); return l && l.getAttribute('href'); });
    if (!h || !fs.existsSync(path.join(dir, h))) zle.push(f + ' bez ikony');
  }
  expect(zle).toEqual([]); await c.close();
});