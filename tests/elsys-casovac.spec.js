const { test, expect, chromium } = require('@playwright/test');
const { open } = require('./helpers');

test('elsys: casovac, tyzdenny vykaz, reporty a export', async () => {
  const b = await chromium.launch(), errors = [];
  const { page } = await open(b, 'elsys.html', {}, errors);
  // casovac: stat, zastavit -> vznikne zaznam
  await page.click('#tabs button[data-t="timer"]');
  await page.fill('#tm-note', 'Test casovaca');
  await page.selectOption('#tm-proj', 'p1');
  await page.click('[data-do="tstart"]');
  await expect(page.locator('#tm-el')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.click('#tabs button[data-t="projects"]');
  await expect(page.locator('#tmchip')).toBeVisible();
  await page.click('#tmchip');
  await expect(page.locator('#tm-el')).toBeVisible();
  expect(await page.textContent('#tm-el')).toMatch(/^0:00:0\d/);
  await page.click('[data-do="tstop"]');
  await expect(page.locator('#view')).toContainText('Test casovaca');
  // tyzdenny vykaz: sucet dnes = 1.1 + 2.2 + (casovac ~0.01)
  await page.click('#tabs button[data-t="week"]');
  await expect(page.locator('#wkt')).toContainText('Spolu');
  await page.click('[data-do="wk"][data-d="-1"]');
  await page.click('[data-do="wk"][data-d="0"]');
  // reporty + export CSV
  await page.click('#tabs button[data-t="reports"]');
  await expect(page.locator('.kpis')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-do="rexport"]')]);
  expect(dl.suggestedFilename()).toMatch(/^elsys-cas-.*\.csv$/);
  const [inv] = await Promise.all([page.waitForEvent('download'), page.click('[data-do="rinvoice"]')]);
  expect(inv.suggestedFilename()).toMatch(/^podklad-faktura-.*\.html$/);
  // triedenie tabulky
  await page.click('.dt th.num');
  // tabulkovy rezim zaznamov
  await page.click('#tabs button[data-t="time"]');
  await page.click('[data-do="tmode"]');
  await expect(page.locator('table.dt tbody tr').first()).toBeVisible();
  expect(errors).toEqual([]);
  await b.close();
});
