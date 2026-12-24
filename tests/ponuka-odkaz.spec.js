// Stránka ponuky pre zákazníka (index.html): 3D model zo zdieľaných údajov, staré odkazy a zariadenia bez 3D.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { open } = require('./helpers');
const { seed, go } = require('./klima-udaje');
test.describe.configure({ mode: 'parallel' });
const adresa = 'http://ponuka.test/index.html?p=abc123';
const PONUKA = { number: '2026-031', date: '2026-12-24', validUntil: '2099-01-07', items: [{ group: 'Zariadenie', kind: 'h1' }, { name: 'AUX C-Pro 3,5kW | AUX-12CPRO', unit: 'ks', qty: 1, total: 741.2 }], total: 741.2, variants: [] };
async function stranka(browser, zmena, { width = 1280, height = 900, mobil = false, init, blok } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, hasTouch: mobil, isMobile: mobil }), p = await c.newPage(), chyby = [], subory = [], odpovede = [];
  p.on('pageerror', e => chyby.push(e.message)); p.on('request', r => /tms-.*js/.test(r.url()) && subory.push(r.url().split('/').pop()));
  if (init) await p.addInitScript(init);
  await c.route('http://ponuka.test/**', q => { const f = path.join(__dirname, '..', path.basename(new URL(q.request().url()).pathname)); return fs.existsSync(f) ? q.fulfill({ path: f }) : q.fulfill({ status: 404 }); });
  if (blok) await c.route(blok, r => r.abort());
  await c.route(/supabase\.co/, r => { if (/share_respond/.test(r.request().url())) { odpovede.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); } return r.fulfill({ json: { data: { ...PONUKA, ...zmena }, notes: [] } }); });
  await p.goto(adresa); await p.waitForSelector('.top'); return { c, p, chyby, subory, odpovede };
}
const M = (t, name, v = -1) => ({ t, name, v });

for (const [w, h, mobil] of [[1280, 900, false], [390, 844, true], [320, 640, true]]) test('zákazník vidí 3D model svojej jednotky a otočí ho, ' + w + ' px', async ({ browser }) => {
  const { c, p, chyby } = await stranka(browser, { m3: [M('aux:CPRO-12+*V705', 'AUX C-Pro 3,5kW | AUX-12CPRO')] }, { width: w, height: h, mobil });
  await expect(p.locator('#m3 canvas')).toBeVisible({ timeout: 20000 });
  expect(await p.evaluate(() => TMS3D.stav().typ)).toBe('aux:CPRO-12+*V705'); await expect(p.locator('#m3 .m3p')).toContainText('AUX C-Pro Grey 12 (890 × 311 × 212 mm) s vonkajšou jednotkou');
  const a = await p.evaluate(() => TMS3D.stav().uhol); await p.locator('#m3 canvas').press('ArrowRight'); expect(Math.abs(await p.evaluate(() => TMS3D.stav().uhol) - a)).toBeGreaterThan(.1);
  expect(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth)).toBe(true);
  await p.emulateMedia({ media: 'print' }); await expect(p.locator('#m3 img')).toBeVisible(); await expect(p.locator('#m3 canvas')).toBeHidden();
  expect(chyby).toEqual([]); await c.close();
});

test('varianty: výber variantu prepne model a odpoveď sa odošle', async ({ browser }) => {
  const { c, p, chyby, odpovede } = await stranka(browser, { variants: [{ id: 'a', name: 'Onyx', sell: 900 }, { id: 'b', name: 'Crystal', sell: 950 }], m3: [M('aux:CCB-12+*V708', 'Onyx', 0), M('aux:CCW-12+*V708', 'Crystal', 1)] });
  await expect(p.locator('#m3 canvas')).toBeVisible({ timeout: 20000 }); await p.locator('label[for=v1]').first().click();
  await expect.poll(() => p.evaluate(() => TMS3D.stav().typ)).toBe('aux:CCW-12+*V708'); await expect(p.locator('#m3 button[aria-pressed=true]')).toHaveText('Variant B');
  await p.locator('#m3 button', { hasText: 'Variant A' }).click(); await expect.poll(() => p.evaluate(() => TMS3D.stav().typ)).toBe('aux:CCB-12+*V708'); await expect(p.locator('#v1'), 'prezeranie modelu nemení výber').toBeChecked();
  await p.click('.btns .yes'); await expect.poll(() => odpovede.length).toBe(1); expect(odpovede[0]).toMatchObject({ p_action: 'schvalit', p_variant_idx: 1 });
  await expect(p.locator('#m3 canvas')).toBeVisible(); expect(chyby).toEqual([]); await c.close();
});

test('starý odkaz bez modelu nenačíta nič navyše, chybné údaje stránku nepokazia', async ({ browser }) => {
  const a = await stranka(browser, {}); await a.p.waitForTimeout(400); expect(a.subory).toEqual([]); await expect(a.p.locator('#m3')).toHaveCount(0); expect(a.chyby).toEqual([]); await a.c.close();
  for (const m3 of ['x', [null, 5], [M('aux:NIC-99', '<img src=x onerror=alert(1)>')], [M('constructor', 'x')]]) { const b = await stranka(browser, { m3 }); await expect(b.p.locator('#m3')).toBeHidden({ timeout: 10000 }); await expect(b.p.locator('.btns .yes')).toBeVisible(); expect(b.chyby).toEqual([]); await b.c.close(); }
});

test('bez WebGL alebo bez súborov 3D sa ponuka zobrazí a dá sa schváliť', async ({ browser }) => {
  const m3 = [M('aux:CPRO-12', 'AUX')];
  for (const o of [{ init: () => { HTMLCanvasElement.prototype.getContext = () => null; } }, { blok: /tms-three/ }, { blok: /tms-aux\.js/ }]) {
    const { c, p, chyby, odpovede } = await stranka(browser, { m3 }, o); await expect(p.locator('#m3')).toBeHidden({ timeout: 10000 });
    await p.click('.btns .yes'); await expect.poll(() => odpovede.length).toBe(1); expect(chyby).toEqual([]); await c.close();
  }
});

test('Klima Office pridá model do zdieľanej ponuky, vypnutý model nie', async ({ browser }) => {
  const errors = [], r = await open(browser, 'klima-office.html', { viewport: { width: 1280, height: 900 } }, errors); await r.page.waitForFunction(() => typeof S !== 'undefined' && S.loaded); await r.page.evaluate('(' + seed + ')()');
  const posli = js => r.page.evaluate(`(async()=>{${go('nova', "S.tab='ponuka'")};${js};let d=null;Cloud.on=true;Cloud.role='majitel';S.settings.shareBase='https://x.test/index.html';Cloud.http=async(m,u,o)=>{if(/shares/.test(u)&&m==='POST')d=o.body.data;return[]};saveQuote=async()=>{};await shareQuote();return d})()`);
  expect((await posli("Q.variants=[{id:'v1',stockId:null,name:'AUX-12CPRO',buy:0,sell:9}]")).m3).toEqual([{ t: 'aux:CPRO-12+*V705', name: 'AUX-12CPRO', v: -1 }]);
  expect((await posli("Q.variants=[{id:'v1',stockId:null,name:'AUX-12CCB',buy:0,sell:9},{id:'v2',stockId:null,name:'Midea 12',buy:0,sell:9}]")).m3).toEqual([{ t: 'aux:CCB-12+*V708', name: 'AUX-12CCB', v: 0 }, { t: 'nastenna', name: 'Midea 12', v: 1 }]);
  expect('m3' in await posli("Q.variants=[{id:'v1',stockId:null,name:'AUX-12CPRO',buy:0,sell:9,m3:'ziadny'}]")).toBe(false);
  expect(errors).toEqual([]); await r.context.close();
});
