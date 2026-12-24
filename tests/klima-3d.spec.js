// 3D v Klima Office: modely klimatizácií v ponuke, scéna na Prehľade, vypínanie efektov a zariadenia bez WebGL.
const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');
const { seed, go } = require('./klima-udaje');

test.describe.configure({ mode: 'parallel' });

const start = async (browser, { width = 1280, height = 800, mobil = false, init, ...o } = {}) => {
  const errors = [], r = await open(browser, 'klima-office.html', { viewport: { width, height }, hasTouch: mobil, isMobile: mobil, locale: 'sk-SK', ...o }, errors);
  const three = []; r.page.on('request', q => /tms-three\.js/.test(q.url()) && three.push(q.url()));
  if (init) { await r.page.addInitScript(init); await r.page.reload(); }
  await r.page.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
  await r.page.evaluate('(' + seed + ')()');
  return { ...r, errors, three, js: k => r.page.evaluate('(()=>{' + k + '})()') };
};
const CLOVEK = () => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); // efekty sa v testoch inak vypínajú
const KARTA = () => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); const f = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (p) { return p === 37446 ? 'Skúšobná grafika' : f.call(this, p); }; }; // testovací prehliadač kreslí procesorom, tu sa tvári, že má grafickú kartu
const BEZ_GL = () => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : f.call(this, t, ...a); }; };
const PONUKA = go('nova', "S.tab='ponuka'");
const hotovo = page => expect(page.locator('#m3-box[data-stav=ok] canvas')).toBeVisible({ timeout: 20000 });

test('typ 3D modelu sa určí podľa názvu; držiaky, materiál a práca model nemajú', async ({ browser }) => {
  const r = await start(browser);
  const typ = (n, z) => r.page.evaluate(([n, z]) => TMS3D.typ(n, z), [n, z]);
  for (const [nazov, ocakavane, zar] of [
    ['Klimatizácia AUX- C-Smart Premium 3,5 KW', 'nastenna'], ['AUX Freedom 2,7 kW', 'nastenna', true], ['Bezprievanová klimatizácia Samsung WindFree', 'bezprievanova'],
    ['Klimatizácia konzolová AUX Console 3,5 kW', 'konzola'], ['Parapetná jednotka 5 kW', 'konzola'], ['AUX Console 3,5', 'konzola', true],
    ['4-cestná KAZETA 7 kW', 'kazeta'], ['Klimatizácia podstropná/prídlahová 10 kW', 'podstropna'], ['Mobilná klimatizácia 2,6 kW', 'mobilna'],
    ['Vonkajšia jednotka multisplit AUX M2-14', 'vonkajsia'], ['Vonkajšia jednotka 3,5 kW', 'vonkajsia'], ['AUX M2-14 – multisplit', 'multi'], ['Vnútorná multi-split jednotka 2 kW', 'nastenna'],
    ['Klimatizácia nástenná jednotka s vonkajšou jednotkou Daikin', 'nastenna'],
    ['Konzola pod vonkajšiu jednotku vrátane konzoly, silentblokov a kotvenia', ''], ['Nástenná konzola 450 mm', '', true], ['Montáž klimatizácie', ''], ['Servis a čistenie klimatizácie', ''],
    ['Kábel komunikačný CYKY-J 5G1,5', ''], ['Cu potrubie mäkké', ''], ['Vidlica priechodná', '', true], ['', ''],
  ]) expect(await typ(nazov, zar), nazov).toBe(ocakavane);
  await r.context.close();
});

test('ponuka: 3D ukážka sa načíta až pri otvorení, dá sa otáčať a približovať, pri odchode sa zastaví', async ({ browser }) => {
  const r = await start(browser);
  await r.js(go('sklad')); await r.page.waitForTimeout(300);
  expect(r.three, 'knižnica sa v Sklade nemá načítať').toEqual([]);
  await r.js(PONUKA); await hotovo(r.page);
  expect(r.three.length).toBe(1);
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'nastenna');
  const farieb = () => r.page.evaluate(() => { const c = document.querySelector('#m3-box canvas'), k = document.createElement('canvas'); k.width = 60; k.height = 40; const x = k.getContext('2d'); TMS3D.prekresli(); x.drawImage(c, 0, 0, 60, 40); return new Set(new Uint32Array(x.getImageData(0, 0, 60, 40).data.buffer)).size; });
  expect(await farieb(), 'plátno nie je prázdne').toBeGreaterThan(40);
  await r.page.locator('#m3-box').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const stav = () => r.page.evaluate(() => TMS3D.stav()), a = await stav(), b = await r.page.locator('#m3-box canvas').boundingBox();
  await r.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await r.page.mouse.down(); await r.page.mouse.move(b.x + b.width / 2 + 90, b.y + b.height / 2, { steps: 6 }); await r.page.mouse.up();
  expect(Math.abs((await stav()).uhol - a.uhol), 'ťahanie otočí model').toBeGreaterThan(0.2);
  await r.page.click('#m3-box [data-m3=plus]');
  expect((await stav()).vzdialenost, 'plus priblíži').toBeLessThan(a.vzdialenost);
  await r.js(go('sklad'));
  await expect.poll(async () => (await stav()).bezi).toBe(false);
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('ponuka: typ modelu sa dá zmeniť ručne, uloží sa a stará ponuka bez neho funguje', async ({ browser }) => {
  const r = await start(browser);
  await r.js(PONUKA + ";Q.lines['i-klima']={qty:2,pick:'s-long'};renderView()"); await hotovo(r.page);
  const sel = r.page.locator('tr[data-id="i-klima"] select[data-f=m3]');
  await expect(sel).toHaveValue('');
  expect(await r.page.locator('#tbody select[data-f=m3]').count(), 'materiál a držiaky výber modelu nemajú').toBe(1);
  await r.page.evaluate(() => saveQuote(true));
  expect(await r.page.evaluate(() => 'm3' in S.quotes.find(q => q.id === Q.id).state.lines['i-klima']), 'bez ručnej zmeny sa nič nepridá').toBe(false);
  await sel.selectOption('kazeta');
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'kazeta');
  await r.page.evaluate(() => saveQuote(true));
  await r.page.evaluate(() => { const d = JSON.parse(JSON.stringify(S.quotes.find(q => q.id === Q.id))); Q = newQuote(); renderView(); cpEdit(d); });
  await expect(sel).toHaveValue('kazeta');
  expect(await r.page.evaluate(() => [totals().count > 0, Q.lines['i-klima'].qty, Q.lines['i-klima'].pick])).toEqual([true, 2, 's-long']);
  await sel.selectOption('ziadny');
  await expect(r.page.locator('#m3-box')).toBeHidden();
  await sel.selectOption('');
  expect(await r.page.evaluate(() => 'm3' in Q.lines['i-klima'])).toBe(false);
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'nastenna');
  // varianty: každý má svoj typ a prvý prevezme ručne zvolený model
  await sel.selectOption('podstropna'); await r.page.evaluate(() => varAdd());
  const v = r.page.locator('#tbody tr.var');
  await expect(v.nth(0).locator('select[data-vf=m3]')).toHaveValue('podstropna');
  await v.nth(1).locator('input[data-vf=name]').fill('Mobilná klimatizácia 2,6 kW');
  await expect(r.page.locator('#m3-box [data-m3=typ]')).toHaveCount(2);
  await r.page.locator('#m3-box [data-m3=typ]').nth(1).click();
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'mobilna');
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('ponuka pre zákazníka: v tlači je obrázok modelu ku každej klimatizácii', async ({ browser }) => {
  const r = await start(browser);
  await r.js(PONUKA + ";Q.lines['i-klima']={qty:1,pick:'s-long'};renderView()");
  const html = async () => { await r.page.evaluate(() => m3Prep()); return r.page.evaluate(() => { const d = new DOMParser().parseFromString(buildOfferHtml(), 'text/html'); return [...d.querySelectorAll('.m3 img')].map(i => [i.src.slice(0, 23), i.src.length > 6000, i.closest('figure').textContent]); }); };
  let o = await html();
  expect(o.length).toBe(1); expect(o[0].slice(0, 2)).toEqual(['data:image/jpeg;base64,', true]); expect(o[0][2]).toContain('Daikin');
  await r.js("varAdd();Q.variants[1].name='Kazetová jednotka <b>7 kW</b>';Q.variants[1].sell=900");
  o = await html();
  expect(o.length).toBe(2); expect(o[1][2]).toContain('Kazetová jednotka <b>7 kW</b>');
  await r.js("Q.variants.forEach(v=>v.m3='ziadny')");
  expect(await html()).toEqual([]);
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('zariadenie bez WebGL: ponuka aj stiahnutie fungujú, len bez 3D a bez chýb', async ({ browser }) => {
  const r = await start(browser, { init: BEZ_GL });
  await r.js(PONUKA); await expect(r.page.locator('#m3-box[data-stav=nie]')).toBeAttached({ timeout: 15000 });
  await expect(r.page.locator('#m3-box')).toBeHidden();
  const [f] = await Promise.all([r.page.waitForEvent('download'), r.page.click('[data-act=export]')]);
  const t = require('fs').readFileSync(await f.path(), 'utf8');
  expect(t).toContain('Cenová ponuka'); expect(t).not.toContain('class="m3"');
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('Prehľad: 3D scéna beží, mimo obrazovky stojí a pri vypnutých efektoch sa nenačíta', async ({ browser }) => {
  let r = await start(browser, { init: KARTA });
  await r.js(go('prehlad')); await expect(r.page.locator('#db-3d[data-stav=ok] canvas')).toBeVisible({ timeout: 20000 });
  expect((await r.page.evaluate(() => TMS3D.stav())).bezi).toBe(true);
  await r.js(go('sklad')); await expect.poll(async () => (await r.page.evaluate(() => TMS3D.stav())).bezi).toBe(false);
  expect(r.errors).toEqual([]);
  await r.context.close();
  r = await start(browser, { init: CLOVEK, reducedMotion: 'reduce' }); // obmedzený pohyb: obraz ostane, nehýbe sa
  await r.js(go('prehlad')); await expect(r.page.locator('#db-3d[data-stav=ok] canvas')).toBeVisible({ timeout: 20000 });
  await expect.poll(async () => (await r.page.evaluate(() => TMS3D.stav())).bezi).toBe(false);
  await r.context.close();
  r = await start(browser, { init: CLOVEK });
  await r.js(go('sklad')); const pred = r.three.length;
  await r.js("document.documentElement.dataset.fx='off';" + go('prehlad')); await r.page.waitForTimeout(500);
  await expect(r.page.locator('#db-3d')).toBeHidden(); expect(r.three.length).toBe(pred);
  await r.context.close();
});

test('počítač bez grafickej karty: model stojí a stránku nebrzdí, otočiť sa dá', async ({ browser }) => {
  const r = await start(browser, { init: CLOVEK }), stav = () => r.page.evaluate(() => TMS3D.stav());
  await r.js(PONUKA); await r.page.locator('#m3-box').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await hotovo(r.page);
  await r.page.waitForTimeout(300); const a = await stav(); expect(a.bezi).toBe(false);
  await r.page.locator('#m3-box canvas').press('ArrowRight'); expect(Math.abs((await stav()).uhol - a.uhol)).toBeGreaterThan(0.1);
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('3D sa začne kresliť až po prechode medzi obrazovkami, aby stránka na pomalom zariadení neostala prázdna', async ({ browser }) => {
  const r = await start(browser, { init: CLOVEK });
  await r.page.evaluate(() => { window.__v = {}; for (const f of ['scena', 'ukazka']) { const o = TMS3D[f]; TMS3D[f] = (...a) => { __v[f] = [...document.querySelectorAll('#view>*')].every(e => +getComputedStyle(e).opacity === 1); return o(...a); }; } });
  await r.js(PONUKA + ";document.querySelector('#m3-box').scrollIntoView({ block: 'center', behavior: 'instant' })"); await hotovo(r.page);
  await r.js(go('prehlad')); await expect(r.page.locator('#db-3d[data-stav=ok]')).toBeAttached({ timeout: 20000 });
  expect(await r.page.evaluate(() => __v)).toEqual({ ukazka: true, scena: true });
  await r.context.close();
});

test('slabé zariadenie: pohyb sa sám zastaví a ďalší model sa už nehýbe', async ({ browser }) => {
  const r = await start(browser, { init: KARTA }), stav = () => r.page.evaluate(() => TMS3D.stav());
  await r.page.evaluate(() => { let t = 0; window.requestAnimationFrame = f => setTimeout(() => f(t += 200), 100); window.cancelAnimationFrame = clearTimeout; }); // 5 snímok za sekundu
  await r.js(PONUKA); await r.page.locator('#m3-box').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await hotovo(r.page);
  await expect.poll(async () => (await stav()).bezi, { timeout: 15000 }).toBe(false); expect((await stav()).setri).toBe(true);
  expect(await r.page.evaluate(async () => { await TMS3D.ukazka(document.querySelector('.m3-stage'), 'kazeta'); const { typ, bezi } = TMS3D.stav(); return [typ, bezi]; })).toEqual(['kazeta', false]);
  await r.context.close();
});

test('karty sa nakláňajú myšou aj prstom a po pustení sa vrátia', async ({ browser }) => {
  const r = await start(browser, { width: 390, height: 844, mobil: true, init: CLOVEK });
  await r.js(go('prehlad')); await r.page.waitForTimeout(1200);
  const b = await r.page.locator('.db-k .stat').first().boundingBox(), cdp = await r.context.newCDPSession(r.page);
  const x = b.x + 12, y = b.y + 14, tilt = () => r.page.locator('.db-k .stat').first().evaluate(e => [e.classList.contains('tilting'), e.style.transform]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await expect.poll(async () => (await tilt())[0]).toBe(true); expect((await tilt())[1]).toMatch(/rotate/);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect.poll(async () => (await tilt())[0]).toBe(false);
  await r.context.close();
});

for (const [w, h] of [[320, 640], [390, 844], [844, 390], [1024, 768]]) test('3D na ' + w + '×' + h + ' nič nerozťahuje a ovládanie sa dá stlačiť', async ({ browser }) => {
  const r = await start(browser, { width: w, height: h, mobil: true, init: CLOVEK });
  const sirka = () => r.page.evaluate(() => Math.max(document.scrollingElement.scrollWidth, document.querySelector('#view').getBoundingClientRect().right) - innerWidth);
  await r.js(go('prehlad')); await expect(r.page.locator('#db-3d[data-stav=ok] canvas')).toBeAttached({ timeout: 20000 });
  await r.page.waitForTimeout(1200); expect(await sirka()).toBeLessThanOrEqual(1);
  await r.js(PONUKA + ';varAdd();varAdd()'); await r.page.locator('#m3-box').scrollIntoViewIfNeeded(); await hotovo(r.page);
  await r.page.waitForTimeout(1200); expect(await sirka()).toBeLessThanOrEqual(1);
  const male = await r.page.evaluate(() => [...document.querySelectorAll('#m3-box button,#tbody select.m3s')].map(e => [e.textContent.slice(0, 20), e.getBoundingClientRect()]).filter(([, b]) => b.height < 40 || b.right > innerWidth + 1).map(([t]) => t));
  expect(male).toEqual([]);
  expect(await r.page.locator('#m3-box canvas').evaluate(c => getComputedStyle(c).touchAction), 'stránka sa dá posúvať aj cez ukážku').toBe('pan-y');
  expect(r.errors).toEqual([]);
  await r.context.close();
});
