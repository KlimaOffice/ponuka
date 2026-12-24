// Klima Office na telefóne: nič nepreteká, všetko sa dá stlačiť, záložky sa dajú posúvať.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { open, url } = require('./helpers');
const { seed, go, SCREENS } = require('./klima-udaje');

const start = async (browser, width, height = 740) => {
  const r = await open(browser, 'klima-office.html', { viewport: { width, height }, hasTouch: true, isMobile: true, locale: 'sk-SK' }, []);
  await r.page.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
  await r.page.evaluate('(' + seed + ')()');
  return r;
};
const show = async (page, js) => { await page.evaluate('(()=>{' + js + '})()'); await page.waitForTimeout(100); await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity)); }; // úvodná animácia kariet dočasne mení ich šírku

// Tabuľky, ktoré sa na mobile zámerne posúvajú do strany (len čísla na čítanie a mriežka balíčkov)
const SCROLL_OK = 'table.tight, table.pktab';

for (const w of [320, 390]) {
  test('Klima Office ' + w + ' px: na žiadnej obrazovke nič nie je mimo displeja', async ({ browser }) => {
    const r = await start(browser, w), bad = [];
    for (const [name, js] of SCREENS) {
      await show(r.page, js);
      const out = await r.page.evaluate(ok => {
        const v = document.querySelector('#view'), W = screen.width, o = [];
        if (innerWidth > W || document.scrollingElement.scrollWidth > W || v.scrollWidth > v.clientWidth + 1) o.push('stránka je širšia ako displej (' + Math.max(innerWidth, document.scrollingElement.scrollWidth, v.scrollWidth) + ')');
        if (document.querySelector('.sidebar').offsetHeight > 75) o.push('hlavička vysoká ' + document.querySelector('.sidebar').offsetHeight);
        for (const e of v.querySelectorAll('input,select,textarea,button,a[href],.badge,td,b,small')) {
          if (!e.offsetWidth || !e.checkVisibility({ visibilityProperty: true }) || e.closest(ok + ',.seg,.leaflet-container')) continue;
          const b = e.getBoundingClientRect();
          if (b.right > W + 1 || b.left < -1) o.push(e.tagName + ' „' + (e.textContent || e.placeholder || e.dataset.xf || '').trim().slice(0, 24) + '“ ' + Math.round(b.left) + '..' + Math.round(b.right));
        }
        for (const td of v.querySelectorAll('table td')) {
          if (!td.offsetWidth || td.closest(ok) || !td.textContent.trim()) continue;
          const c = td.getBoundingClientRect(), g = document.createRange();
          for (const n of td.childNodes) if (n.nodeType === 3 && n.data.trim()) { g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (b.left < c.left - 2 || b.right > c.right + 2) o.push('text mimo bunky „' + n.data.trim().slice(0, 24) + '“'); }
        }
        return [...new Set(o)].slice(0, 4);
      }, SCROLL_OK);
      if (out.length) bad.push(name + ': ' + out.join(' | '));
    }
    expect(bad).toEqual([]);
    await r.context.close();
  });
}

test('Klima Office: záložky sa dajú posúvať prstom a otvorená záložka je vidieť', async ({ browser }) => {
  const r = await start(browser, 390), cdp = await r.context.newCDPSession(r.page);
  const state = () => r.page.evaluate(() => { const t = document.querySelector('.mtabs'), l = t.lastElementChild.getBoundingClientRect(), o = t.querySelector('.on').getBoundingClientRect(); return { x: t.scrollLeft, y: t.getBoundingClientRect().top + 20, last: l.right, on: [o.left, o.right] }; });
  for (const [m, first, last] of [['sklad', "S.skTab='zoznam'", "S.skTab='nastavenie'"], ['servis', "S.svTab='prehliadky'", "S.svTab='chladivo'"], ['obrat', "S.obTab='prehlad'", "S.obTab='ludia'"]]) {
    await show(r.page, go(m, first));
    const { y } = await state(), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    for (let i = 0; i < 3; i++) { await touch('touchStart', 350); for (let x = 330; x >= 30; x -= 20) { await touch('touchMove', x); await r.page.waitForTimeout(8); } await touch('touchEnd'); await r.page.waitForTimeout(250); }
    expect((await state()).last, m + ': posledná záložka sa dá dotiahnuť na displej').toBeLessThanOrEqual(391);
    await show(r.page, go(m, last));
    const s = await state();
    expect(s.on[0], m + ': otvorená záložka je vidieť').toBeGreaterThanOrEqual(0);
    expect(s.on[1], m + ': otvorená záložka je vidieť').toBeLessThanOrEqual(391);
  }
  await r.context.close();
});

test('Klima Office: tlačidlá a záložky na telefóne majú aspoň 40 px', async ({ browser }) => {
  const r = await start(browser, 390), bad = new Set();
  for (const [name, js] of SCREENS) {
    await show(r.page, js);
    (await r.page.evaluate(() => [...document.querySelectorAll('#view button,#view .btn,#view select')].filter(e => e.offsetWidth && !e.closest('.leaflet-container,.snip') && !e.matches('.link,.sw') && e.offsetHeight < 40).map(e => (e.className || e.tagName) + ' „' + (e.tagName === 'SELECT' ? e.dataset.cf || '' : e.textContent.trim().slice(0, 20)) + '“ ' + e.offsetHeight))).forEach(x => bad.add(name + ': ' + x));
  }
  expect([...bad]).toEqual([]);
  await r.context.close();
});

test('app.html (web a telefón) je rovnaká ako klima-office.html', () => {
  const f = n => fs.readFileSync(path.join(__dirname, '..', n), 'utf8').replace(/\r\n/g, '\n');
  expect(f('app.html') === f('klima-office.html')).toBe(true);
});

test('Klima Office 320 px: v kartičkách sa nič neprekrýva', async ({ browser }) => {
  const r = await start(browser, 320), bad = [];
  for (const n of ['sklad-zoznam', 'nova-cennik', 'sklad-objednavky', 'sklad-doklad-detail', 'obrat-ludia', 'kal']) {
    await show(r.page, SCREENS.find(x => x[0] === n)[1]);
    const out = await r.page.evaluate(() => {
      const o = new Set(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      document.querySelectorAll('.skm-bot').forEach(c => { c.querySelectorAll('.badge').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) o.add('sklad: text odznaku vyteká cez tlačidlo'); }); const k = [...c.querySelectorAll('.stepper,.badge,.btn')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()); k.forEach((a, i) => k.slice(i + 1).forEach(b => { if (hit(a, b)) o.add('sklad: odznak cez tlačidlo'); })); });
      const cx = document.createElement('canvas').getContext('2d');
      document.querySelectorAll('table.mgrid td[data-l]').forEach(td => {
        const s = getComputedStyle(td, '::before'); if (s.display === 'none' || !td.offsetWidth) return;
        cx.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
        for (const w of td.dataset.l.toUpperCase().split(' ')) if (cx.measureText(w).width + w.length * (parseFloat(s.letterSpacing) || 0) > td.clientWidth + 6) o.add('popisok „' + w + '“ sa nezmestí');
      });
      document.querySelectorAll('.dayitem .t').forEach(e => { if (e.offsetWidth < 130) o.add('udalosť má len ' + e.offsetWidth + ' px'); });
      return [...o];
    });
    if (out.length) bad.push(n + ': ' + out.join(' | '));
  }
  expect(bad).toEqual([]);
  await r.context.close();
});

test('verejná ponuka (index.html) na 320 px: dlhá pripomienka ju neroztiahne, pole má 16 px', async ({ browser }) => {
  const q = { number: '2026-001', date: '2026-12-22', validUntil: '2099-01-22', customer: { name: 'Novák' }, items: [{ name: 'Klimatizácia nástenná', unit: 'kpl', qty: 2, total: 12345.6 }], variants: [], total: 246913.1 };
  const c = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  await c.route(/^https?:/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: q, notes: [{ at: '2026-12-22T10:00:00Z', text: 'Najneobhospodarovávateľnejšieho1234567890123456789012345' }] }) }));
  const p = await c.newPage();
  await p.goto(url('index.html') + '?p=abcdef01-2345-6789-abcd-ef0123456789');
  await p.waitForSelector('.notes');
  expect(await p.evaluate(() => [document.scrollingElement.scrollWidth <= screen.width, parseFloat(getComputedStyle(document.querySelector('textarea')).fontSize) >= 16, document.querySelector('.total b').getClientRects().length])).toEqual([true, true, 1]);
  await c.close();
});

test('index.html je rovnaká ako šablóna SHARE_SITE v Klima Office', () => {
  const f = n => fs.readFileSync(path.join(__dirname, '..', n), 'utf8'), n = x => x.replace(/\r\n/g, '\n').trim();
  expect(n(JSON.parse(f('klima-office.html').match(/const SHARE_SITE = ("(?:[^"\\]|\\.)*");/)[1])) === n(f('index.html')).replace(/URL_='[^']*', KEY_='[^']*'/, "URL_='__URL__', KEY_='__KEY__'")).toBe(true);
});

// ---- podpis v protokole ----
const PODPIS = "S.cpTab='mont';S.moId=S.montaze[0].id";
// zvislé stredy čiary (v CSS px obrazovky) nameraných z pixelov plátna; null = v tom mieste nič nie je
const ciara = (p, x, y) => p.evaluate(([x, y]) => {
  const c = document.querySelector('canvas[data-sig]'), r = c.getBoundingClientRect(), k = c.width / r.width, kv = c.height / r.height, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const plne = (X, Y) => { const i = (Math.floor((Y - r.top) * kv) * c.width + Math.floor((X - r.left) * k)) * 4; return d[i + 3] > 60; };
  const naOsi = (vod) => { let a = null, b = null; for (let t = -40; t <= 40; t += .25) if (plne(vod ? x + t : x, vod ? y : y + t)) { if (a === null) a = t; b = t; } return a === null ? null : (a + b) / 2; };
  return { vodorovne: naOsi(true), zvisle: naOsi(false) };
}, [x, y]);
const tah = async (p, body) => { await p.mouse.move(...body[0]); await p.mouse.down(); for (const b of body.slice(1)) await p.mouse.move(...b, { steps: 6 }); await p.mouse.up(); };
const ram = p => p.evaluate(() => { const c = document.querySelector('canvas[data-sig]'); c.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

for (const [nazov, a, b, dpr] of [['telefón', [390, 844], [844, 390], 3], ['telefón', [390, 844], [844, 390], 2], ['tablet', [768, 1024], [1024, 768], 2]]) {
  test('podpis: ' + nazov + ' (DPR ' + dpr + ') po otočení kreslí presne pod prstom a nestratí sa', async ({ browser }) => {
    const r = await open(browser, 'klima-office.html', { viewport: { width: a[0], height: a[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: dpr, locale: 'sk-SK' }, []), p = r.page;
    await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded); await p.evaluate('(' + seed + ')()'); await show(p, go('cp', PODPIS));
    const skontroluj = async (kde, fx) => {   // kríž: zvislá čiara v podiele fx šírky, vodorovná v 60 % výšky
      const m = await ram(p), x = m.x + m.w * fx, y = m.y + m.h * .3;
      await tah(p, [[x, m.y + 15], [x, m.y + m.h * .5]]); const v = await ciara(p, x, y);
      expect(v.vodorovne, kde + ': čiara je pod prstom vodorovne').not.toBeNull(); expect(Math.abs(v.vodorovne), kde + ' vodorovne ' + v.vodorovne).toBeLessThanOrEqual(1);
      const y2 = m.y + m.h * .7; await tah(p, [[x - 30, y2], [x + 30, y2]]); const h = await ciara(p, x + 20, y2);   // vedľa zvislého ťahu
      expect(h.zvisle, kde + ': čiara je pod prstom zvisle').not.toBeNull(); expect(Math.abs(h.zvisle), kde + ' zvisle ' + h.zvisle).toBeLessThanOrEqual(1);
    };
    await skontroluj('pred otočením', .3);
    await p.setViewportSize({ width: b[0], height: b[1] }); await p.waitForTimeout(250);
    const m = await ram(p); expect((await ciara(p, m.x + m.w * .3, m.y + m.h * .3)).vodorovne, 'pôvodný podpis ostal').not.toBeNull();
    await skontroluj('po otočení', .8);
    await p.setViewportSize({ width: a[0], height: a[1] }); await p.waitForTimeout(250); await skontroluj('po otočení späť', .55);
    await p.click('[data-act=sig-save][data-k=signCust], [data-act=sig-save]'); await expect(p.locator('.sig-pad img').first()).toBeVisible();
    expect(r.errors || []).toEqual([]); await r.context.close();
  });
}

test('podpis: vymazanie, opakované otáčanie ani podpis pri okraji nič neodrežú, uložený obrázok je celý', async ({ browser }) => {
  const r = await open(browser, 'klima-office.html', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, locale: 'sk-SK' }, []), p = r.page;
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded); await p.evaluate('(' + seed + ')()'); await show(p, go('cp', PODPIS));
  let m = await ram(p); await tah(p, [[m.x + 20, m.y + 40], [m.x + m.w - 6, m.y + 90]]);
  const rozsah = () => p.evaluate(() => { const c = document.querySelector('canvas[data-sig]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 1e9, b = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 60) { a = Math.min(a, x); b = Math.max(b, x); } return { od: a / c.width, do: b / c.width, sirka: (b - a) / devicePixelRatio }; });
  const pred = await rozsah();
  for (let i = 0; i < 3; i++) { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(120); const u = await rozsah(); expect(u.od).toBeGreaterThan(0); expect(u.do, 'pravý okraj sa neodrezal').toBeLessThan(1 - 1 / 400); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(120); }
  const po = await rozsah(); expect(Math.abs(po.sirka - pred.sirka), 'po troch otočeniach má podpis pôvodnú veľkosť').toBeLessThan(3);
  await p.click('[data-act=sig-reset]'); expect((await rozsah()).do, 'vymazané').toBeLessThan(0);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(120); expect((await rozsah()).do, 'po otočení sa vymazaný podpis nevráti').toBeLessThan(0);
  expect(r.errors).toEqual([]); await r.context.close();
});
