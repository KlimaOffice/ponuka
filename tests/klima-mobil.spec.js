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
