// Testy modulov 1, 3, 4, 5, 6 priamo v prehliadaci (bez buildu), s cistym profilom a vzorovymi datami.
const { test, expect, chromium } = require('@playwright/test');
const { open, day } = require('./helpers');

let browser, ctx, page, errors;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });
test.afterEach(async () => { expect(errors).toEqual([]); await ctx.close(); });

const go = async (name, options) => { ({ context: ctx, page, errors } = await open(browser, name + '.html', options)); };
const tab = t => page.click(`#tabs button[data-t="${t}"]`);
const docs = (ns, col) => page.evaluate(([ns, col]) => JSON.parse(localStorage.getItem(ns + '.docs')).filter(r => r.col === col && !r.deleted).map(r => r.data), [ns, col]);

/* pridat, upravit, hladat, zmazat v zozname */
for (const [name, col, field, extra] of [
  ['sukromny', 'tasks', 'title'], ['sukromny', 'notes', 'title'], ['elsys', 'contacts', 'name'], ['elsys', 'expenses', 'title', { amount: '5' }],
  ['rozpocet', 'tx', 'title', { amount: '12' }], ['rozpocet', 'savings', 'name', { target: '100' }], ['stavba', 'contractors', 'name'], ['stavba', 'tasks', 'title']
]) {
  test(`${name}/${col}: pridat, hladat, upravit, zmazat`, async () => {
    await go(name); await tab(col);
    const before = (await docs(name, col).catch(() => [])).length;
    await page.click('#addb');
    await page.fill('#f_' + field, 'Žltý testík');
    for (const k in extra || {}) await page.fill('#f_' + k, extra[k]);
    await page.click('#msave');
    expect((await docs(name, col)).length).toBe(before + 1);
    await page.fill('.tfind', 'zlty testik');                       // bez diakritiky
    await expect(page.locator('#view .list>.item:visible')).toHaveCount(1);
    await page.fill('.tfind', 'nieco co neexistuje');
    await expect(page.locator('#view .list>.item:visible')).toHaveCount(0);
    await page.press('.tfind', 'Escape');                            // zmaze hladanie, modul nezavrie
    expect(page.url()).toContain(name + '.html');
    await page.locator('#view .item', { hasText: 'Žltý testík' }).click();
    await page.fill('#f_' + field, 'Upravený testík');
    await page.click('#msave');
    await page.locator('#view .item', { hasText: 'Upravený testík' }).click();
    await page.click('#mdel');                                       // potvrdenie prijme helpers
    expect((await docs(name, col)).length).toBe(before);
  });
}

test('mobil 390 px: ziadny modul nepreteka a zalozky sa daju prepnut', async () => {
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  errors = [];
  for (const [name, tabs] of [['sukromny', ['home', 'tasks', 'lists', 'health']], ['elsys', ['home', 'time', 'projects', 'expenses']], ['rozpocet', ['home', 'tx', 'envelopes', 'advisor']], ['stavba', ['home', 'expenses', 'gantt', 'contractors']], ['calendar', ['month', 'week', 'agenda', 'overview']]]) {
    const r = await open(browser, name + '.html', mobile, errors); ctx = r.context; page = r.page;
    expect(await page.locator('#tabs').evaluate(e => e.clientWidth), name + ' zalozky').toBeGreaterThan(250);
    for (const t of tabs) {
      await tab(t); await page.waitForTimeout(250);
      const w = await page.evaluate(() => { const v = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - 390, v.scrollWidth - v.clientWidth); });
      expect(w, name + '/' + t + ' pretekanie').toBeLessThanOrEqual(2);
    }
    await ctx.close();
  }
  ctx = { close: async () => {} };
});
