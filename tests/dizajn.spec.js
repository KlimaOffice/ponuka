const { test, expect, chromium } = require('@playwright/test');
const { open } = require('./helpers');

const PAGES = ['sukromny.html', 'elsys.html', 'stavba.html', 'calendar.html', 'rozpocet.html'];

test('spolocny dizajn: horna listna, skratky, tema, bez chyb v konzole', async () => {
  const b = await chromium.launch(), errors = [];
  for (const pg of PAGES) {
    const { page, context } = await open(b, pg, {}, errors);
    await expect(page.locator('#top #ttl')).not.toBeEmpty();
    await page.keyboard.press('?');
    await expect(page.locator('#kh')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#kh')).not.toHaveClass(/show/);
    const t0 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.click('#tth');
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(t0);
    await page.keyboard.press('/');
    await expect(page.locator('#gs')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    // KPI karty na hlavnej obrazovke (kalendar: v Prehlade tyzdna)
    await page.click('#tabs button[data-t="' + (pg === 'calendar.html' ? 'overview' : 'home') + '"]');
    await expect(page.locator('.kpi').first()).toBeVisible();
    await context.close();
  }
  expect(errors).toEqual([]);
  await b.close();
});

test('mobil 390 px: nove obrazovky nepretekaju', async () => {
  const b = await chromium.launch(), errors = [];
  const checks = [['elsys.html', ['home', 'timer', 'week', 'reports']], ['sukromny.html', ['home', 'daily']], ['rozpocet.html', ['home', 'envelopes']], ['stavba.html', ['home']], ['calendar.html', ['overview']]];
  for (const [pg, tabs] of checks) {
    const { page, context } = await open(b, pg, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, errors);
    for (const t of tabs) {
      await page.click('#tabs button[data-t="' + t + '"]');
      await page.waitForTimeout(250);
      const over = await page.evaluate(() => { const v = document.querySelector('#view'); return v.scrollWidth - v.clientWidth; });
      expect(over, pg + ' / ' + t).toBeLessThanOrEqual(1);
    }
    await context.close();
  }
  expect(errors).toEqual([]);
  await b.close();
});
