// Mobilné zobrazenie: malé telefóny (320 px), telefón naležato, dlhé texty, menu, hub, správa používateľov.
const { test, expect } = require('@playwright/test');
const { open, url, day, goTab } = require('./helpers');

const phone = (width, height) => ({ viewport: { width, height }, hasTouch: true, isMobile: true });
const LONG = 'Veľmi dlhý názov položky na montáž klimatizácie v rodinnom dome Bratislava-Petržalka';
const WORD = 'Najneobhospodarovávateľnejšieho123456789';
const row = (col, id, d) => ({ col, id, data: Object.assign({ id }, d), deleted: false, updated_at: new Date().toISOString() });
const LONGDATA = {
  sukromny: [row('tasks', 'x1', { title: LONG, progress: 20, due: day(1) }), row('tasks', 'x2', { title: WORD, progress: 0, due: day(2) }), row('habits', 'x3', { name: LONG, log: [day(0)] }), row('lists', 'x4', { name: LONG, kind: 'Nákup', items: [{ t: LONG, done: false }, { t: WORD, done: true }] }), row('notes', 'x5', { title: WORD, date: day(0), note: LONG })],
  elsys: [row('projects', 'x1', { name: LONG, status: 'Rozpracovaný', progress: 70, deadline: day(3), value: 1234567.89 }), row('tasks', 'x2', { title: LONG, progress: 0, due: day(1), project: 'x1' }), row('time', 'x3', { date: day(0), hours: 10.5, project: 'x1', note: WORD }), row('expenses', 'x4', { title: LONG, amount: 123456.78, date: day(0), category: 'Materiál', project: 'x1' })],
  stavba: [row('stages', 'x1', { name: LONG, start: day(-3), end: day(60), budget: 150000, status: 'Plánované', progress: 10 }), row('expenses', 'x2', { title: LONG, amount: 123456.78, date: day(-2), category: 'Materiál', stage: 'x1', paidBy: 'me', paid: true }), row('contractors', 'x3', { name: LONG, trade: 'Vzduchotechnika a klimatizácia', phone: '+421 900 123 456', status: 'Oslovený' })],
  rozpocet: [row('tx', 'x1', { title: LONG, amount: 123456.78, date: day(0), type: 'Výdavok', category: 'Bývanie' }), row('savings', 'x2', { name: LONG, target: 1000000, saved: 123456.78, deadline: day(300) })],
  calendar: []
};

async function openLong(browser, mod, vp, errors) {
  const r = await open(browser, mod + '.html', vp, errors);
  r.page.setDefaultTimeout(4000);
  await r.page.evaluate(([k, a]) => localStorage.setItem(k, JSON.stringify(JSON.parse(localStorage.getItem(k) || '[]').concat(a))), [mod + '.docs', LONGDATA[mod]]);
  await r.page.reload();
  await r.page.waitForTimeout(400);
  return r;
}

for (const mod of Object.keys(LONGDATA)) {
  test('320 px, ' + mod + ': nič nepreteká, polia majú aspoň 16 px, tlačidlá sa dajú trafiť', async ({ browser }) => {
    const errors = [], r = await openLong(browser, mod, phone(320, 568), errors), bad = [];
    for (const t of await r.page.$$eval('#tabs button', bs => bs.map(b => b.dataset.t))) {
      await goTab(r.page, t);
      bad.push(...(await r.page.evaluate(() => {
        const v = document.querySelector('#view'), out = [], vis = e => e.checkVisibility() && e.getBoundingClientRect().width > 0;
        const scrolls = e => { for (let p = e.parentElement; p && p !== v; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; };
        if (v.scrollWidth > v.clientWidth + 1) out.push('preteká ' + v.scrollWidth + '>' + v.clientWidth);
        for (const e of v.querySelectorAll('input,select,textarea')) if (vis(e) && !/checkbox|radio|range|file|hidden/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push('malé písmo poľa: ' + (e.className || e.id || e.tagName));
        for (const e of v.querySelectorAll('.btn,.hb')) { const b = e.getBoundingClientRect(); if (vis(e) && (b.height < 40 || b.width < 40)) out.push('malé tlačidlo ' + e.textContent.trim() + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); }
        for (const e of v.querySelectorAll('.item .t,.item .s,.chkl span,.kc b,.bars span')) if (vis(e) && !scrolls(e) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth) out.push('orezaný text: ' + e.textContent.slice(0, 30));
        return out;
      })).map(x => t + ': ' + x));
    }
    expect(bad).toEqual([]);
    expect(errors).toEqual([]);
    await r.context.close();
  });
}

for (const [w, h] of [[740, 360], [667, 375], [932, 430], [320, 568]]) {
  test('menu ' + w + 'x' + h + ': dá sa otvoriť každá záložka, nastavenia aj odhlásenie', async ({ browser }) => {
    const errors = [], r = await open(browser, 'stavba.html', phone(w, h), errors);
    r.page.setDefaultTimeout(4000);
    for (const t of ['expenses', 'warranties', 'home']) {
      await goTab(r.page, t);
      await expect(r.page.locator('#tabs button[data-t="' + t + '"]')).toHaveClass(/on/);
    }
    if (await r.page.locator('#tnav').isVisible()) await r.page.click('#tnav');
    // zoznam záložiek nesmie byť stlačený na pár pixelov
    expect(await r.page.evaluate(() => { const t = document.querySelector('#tabs'), s = document.querySelector('#side'); return t.clientHeight >= Math.min(t.scrollHeight, 180) || s.scrollHeight > s.clientHeight; })).toBe(true);
    await r.page.locator('#blogout').click({ trial: true });
    await r.page.click('#bset');
    await expect(r.page.locator('#modal')).toHaveClass(/show/);
    expect(errors).toEqual([]);
    await r.context.close();
  });
}

test('mobilné menu: bez zbytočného „Zbaliť menu“, nastavenia ho zavrú, zbalenie z počítača neskryje nadpisy', async ({ browser }) => {
  const r = await open(browser, 'elsys.html', phone(390, 844));
  await r.page.evaluate(() => localStorage.setItem('tms.nav', 'min'));
  await r.page.reload(); await r.page.waitForTimeout(400);
  await r.page.click('#tnav');
  await expect(r.page.locator('#bcol')).toBeHidden();
  expect(await r.page.locator('#tabs .grp').first().evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(9);
  await expect(r.page.locator('#tabs .cnt').first()).toBeVisible();
  await r.page.click('#bset');
  await expect(r.page.locator('body')).not.toHaveClass(/navopen/);
  await r.context.close();
});

test('kalendár na mobile: výber dňa v menu zavrie menu', async ({ browser }) => {
  const r = await open(browser, 'calendar.html', phone(390, 844));
  await r.page.click('#tnav');
  await r.page.locator('#mini [data-d]').nth(10).click();
  await expect(r.page.locator('body')).not.toHaveClass(/navopen/);
  await r.context.close();
});

for (const mod of ['elsys', 'stavba']) {
  test(mod + ': nová záložka začína hore, prekreslenie tej istej posun nezmení', async ({ browser }) => {
    const r = await openLong(browser, mod, phone(390, 664)), top = () => r.page.evaluate(() => document.querySelector('#view').scrollTop);
    await r.page.evaluate(() => { document.querySelector('#view').scrollTop = 300; });
    expect(await top()).toBe(300);
    await goTab(r.page, 'expenses');
    expect(await top()).toBe(0);
    await r.page.evaluate(() => { document.querySelector('#view').scrollTop = 120; });
    await r.page.locator('select.flt').first().evaluate(s => { s.selectedIndex = 0; s.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(await top()).toBe(120);
    await r.context.close();
  });
}

for (const [w, h] of [[320, 568], [360, 640], [390, 664], [740, 360], [844, 390]]) {
  test('hub ' + w + 'x' + h + ': horné tlačidlá, Otvoriť aj bodky sú na obrazovke', async ({ browser }) => {
    const errors = [], r = await open(browser, 'hub.html', phone(w, h), errors);
    await r.page.waitForTimeout(500);
    const out = await r.page.evaluate(() => ['#bview', '#bsearch', '#bui', '#bplan', '#bset', '#bout', '#go', '#dots'].map(s => [s, document.querySelector(s).getBoundingClientRect()]).filter(([, b]) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight || b.width < 34).map(([s, b]) => s + ' ' + [b.left, b.right, b.top, b.bottom].map(Math.round)));
    expect(out).toEqual([]);
    const logo = await r.page.locator('#logo').evaluate(e => { const b = e.getBoundingClientRect(); return b.width === 0 || Math.abs(b.width - b.height) < 1; });
    expect(logo).toBe(true);
    // info pod kartou ju neprekrýva
    expect(await r.page.evaluate(() => { const c = document.querySelector('.mc[data-pos=front] .face').getBoundingClientRect(), g = document.querySelector('#it').getBoundingClientRect(); return g.top >= c.bottom - 1 || g.left >= c.right - 1; })).toBe(true);
    expect(errors).toEqual([]);
    await r.context.close();
  });
}

async function sprava(browser, vp) {
  const c = await browser.newContext(Object.assign({ locale: 'sk-SK' }, vp));
  const users = Array.from({ length: 9 }, (_, i) => ({ user_id: 'u' + i, email: i === 1 ? 'velmi.dlhy.email.pouzivatela.aplikacie@stavebna-firma-bratislava.example.com' : 'user' + i + '@example.com', schvaleny: true, admin: i === 0, moduly: ['klima'] }));
  await c.route(/^https?:/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/user_id=eq/.test(r.request().url()) ? [users[0]] : users) }));
  await c.addInitScript(() => {
    localStorage.setItem('tms.auth.cfg', JSON.stringify({ url: 'https://mock.example.com', key: 'k' }));
    localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'a', refresh: 'r', exp: Date.now() + 36e5, email: 'user0@example.com', uid: 'u0', remember: true }));
    localStorage.setItem('tms.auth.owner', 'u0');
  });
  const page = await c.newPage();
  await page.goto(url('sprava.html'));
  await page.click('[data-f=all]');
  await expect(page.locator('.u')).toHaveCount(9);
  return { c, page };
}
for (const [name, vp] of [['mobil 320', phone(320, 568)], ['mobil 390', phone(390, 844)], ['počítač', { viewport: { width: 1300, height: 700 } }]]) {
  test('správa používateľov, ' + name + ': zoznam sa dá posúvať, okno je v strede a text z neho nepreteká', async ({ browser }) => {
    const { c, page } = await sprava(browser, vp);
    expect(await page.evaluate(() => { scrollTo(0, 1e6); return scrollY; })).toBeGreaterThan(200);
    expect(await page.evaluate(() => document.querySelector('.u:last-child').getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    // posúvanie musí dovoliť aj dotyk/koliesko, nielen skript
    expect(await page.evaluate(() => [document.documentElement, document.body].some(e => getComputedStyle(e).overflowY === 'hidden'))).toBe(false);
    await page.locator('[data-a=del]').first().click();
    const d = await page.locator('#dlg').evaluate(e => { const b = e.getBoundingClientRect(); return { dx: Math.abs(b.left - (document.documentElement.clientWidth - b.right)), top: b.top, right: b.right, over: e.scrollWidth > e.clientWidth + 1, w: innerWidth }; });
    expect(d.dx).toBeLessThan(3); expect(d.top).toBeGreaterThan(10); expect(d.over).toBe(false); expect(d.right).toBeLessThanOrEqual(d.w);
    await c.close();
  });
}
