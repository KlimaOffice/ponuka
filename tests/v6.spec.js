const { test, expect, chromium } = require('@playwright/test');
const { open, goTab } = require('./helpers');

test('6.0: paleta prikazov, zbalenie menu, toast', async () => {
  const b = await chromium.launch(), errors = [];
  const { page } = await open(b, 'elsys.html', {}, errors);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#gs')).toHaveClass(/show/);
  await expect(page.locator('#gsres .gh').first()).toHaveText('Príkazy');
  await page.fill('#gsin', 'reporty');
  await page.keyboard.press('Enter');
  await expect(page.locator('#ttl')).toContainText('Reporty');
  // zbalenie menu
  await page.keyboard.press('Control+b');
  expect(await page.evaluate(() => document.documentElement.dataset.nav)).toBe('min');
  await page.keyboard.press('Control+b');
  expect(await page.evaluate(() => document.documentElement.dataset.nav)).toBeUndefined();
  // prepinac modulov
  await page.click('#mswb');
  await expect(page.locator('#msw button')).toHaveCount(7); // 6 modulov a Prehľad
  await page.keyboard.press('Escape');
  await page.click('#view', { position: { x: 5, y: 5 } });
  // toast po ulozeni
  await goTab(page, 'contacts');
  await page.click('#addb');
  await page.fill('#f_name', 'Test Klient');
  await page.click('#msave');
  await expect(page.locator('.toast').first()).toContainText('Pridané');
  // prehlad klientov
  await goTab(page, 'clients');
  await expect(page.locator('.dt tbody tr').first()).toContainText('Test Klient');
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: statistiky, dodavatelia, presun medzi obalkami', async () => {
  const b = await chromium.launch(), errors = [];
  let r = await open(b, 'sukromny.html', {}, errors);
  await goTab(r.page, 'stats');
  await expect(r.page.locator('.heat')).toBeVisible();
  await r.context.close();
  r = await open(b, 'stavba.html', {}, errors);
  await goTab(r.page, 'suppliers');
  await expect(r.page.locator('.dt')).toBeVisible();
  await r.context.close();
  r = await open(b, 'rozpocet.html', {}, errors);
  await goTab(r.page, 'envelopes');
  await r.page.click('[data-do="envmove"]');
  await r.page.fill('#mva', '50');
  await r.page.click('#mvok');
  await expect(r.page.locator('.toast').first()).toContainText('Presunuté');
  const lims = await r.page.evaluate(() => JSON.parse(localStorage.getItem('rozpocet.docs')).filter(x => x.col === 'envelopes' && !x.deleted).map(x => x.data.limit));
  expect(lims.reduce((a, b) => a + b, 0)).toBe(350);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: tyzdenny vykaz sa da upravit v bunke, navyky v tyzdennej mriezke', async () => {
  const b = await chromium.launch(), errors = [];
  let r = await open(b, 'elsys.html', {}, errors);
  await goTab(r.page, 'week');
  const cell = r.page.locator('[data-do="wcell"][data-p="p2"]').first();
  await expect(cell).toBeVisible();
  const today = await r.page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
  await r.page.click('[data-do="wcell"][data-p="p2"][data-d="' + today + '"]');
  await r.page.fill('#askv', '4');
  await r.page.click('#askok');
  await expect(r.page.locator('[data-do="wcell"][data-p="p2"][data-d="' + today + '"]')).toHaveText('4:00');
  await r.context.close();
  r = await open(b, 'sukromny.html', {}, errors);
  await goTab(r.page, 'habits');
  const btn = r.page.locator('.hchk').first();
  const before = await btn.getAttribute('aria-pressed');
  await btn.click();
  await expect(r.page.locator('.hchk').first()).not.toHaveAttribute('aria-pressed', before);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: kalendar - zmena dlzky udalosti tahanim a mini-mesiac', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'calendar.html', {}, errors);
  r.page.setDefaultTimeout(8000);
  await goTab(r.page, 'week');
  const eb = r.page.locator('.eb', { hasText: 'Zubár' });
  await eb.hover();
  const hb = await eb.locator('.rs').boundingBox();
  await r.page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await r.page.mouse.down();
  await r.page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 52, { steps: 4 });
  await r.page.mouse.up();
  await expect(r.page.locator('.toast').first()).toContainText('120 min');
  const dur = await r.page.evaluate(() => { const e = JSON.parse(localStorage.getItem('tms.events')).find(x => x.title === 'Zubár'); return (new Date(e.ends_at) - new Date(e.starts_at)) / 60000; });
  expect(dur).toBe(120);
  await r.page.fill('#qt', 'zajtra 14:00 Obhliadka');
  await r.page.locator('#qt').dispatchEvent('input');
  await expect(r.page.locator('#qprev')).toContainText('Obhliadka');
  await r.page.fill('#qt', '');
  // vytvorenie udalosti tahanim v prazdnom stlpci (streda 13:00-15:00)
  const col = r.page.locator('[data-col]').nth(2), bb = await col.boundingBox();
  await r.page.mouse.move(bb.x + 20, bb.y + 13 * 52 + 5);
  await r.page.mouse.down();
  await r.page.mouse.move(bb.x + 20, bb.y + 15 * 52 + 5, { steps: 5 });
  await r.page.mouse.up();
  await expect(r.page.locator('#modal')).toHaveClass(/show/);
  expect(await r.page.inputValue('#fs')).toBe('13:00');
  expect(await r.page.inputValue('#fe')).toBe('15:00');
  await r.page.keyboard.press('Escape');
  // export .ics cez paletu prikazov
  await r.page.keyboard.press('Control+k');
  await r.page.fill('#gsin', 'exportovat');
  const [ics] = await Promise.all([r.page.waitForEvent('download'), r.page.keyboard.press('Enter')]);
  expect(ics.suggestedFilename()).toMatch(/\.ics$/);
  const txt = require('fs').readFileSync(await ics.path(), 'utf8');
  expect(txt).toContain('BEGIN:VCALENDAR');
  expect(txt).toContain('SUMMARY:Zubár');
  expect(txt).toContain('RRULE:FREQ=WEEKLY');
  // import .ics: export -> zmazanie -> import vrati udalosti
  const before = await r.page.evaluate(() => JSON.parse(localStorage.getItem('tms.events')).filter(x => !x.deleted).length);
  await r.page.keyboard.press('Control+k');
  await r.page.fill('#gsin', 'importovat');
  await r.page.keyboard.press('Enter');
  await r.page.setInputFiles('#icsin', { name: 'test.ics', mimeType: 'text/calendar', buffer: Buffer.from('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Importovana udalost\r\nDTSTART:20261220T090000\r\nDTEND:20261220T100000\r\nRRULE:FREQ=WEEKLY\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Cely den\r\nDTSTART;VALUE=DATE:20261221\r\nDTEND;VALUE=DATE:20261222\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n') });
  await expect(r.page.locator('.toast').last()).toContainText('Importovaných udalostí: 2');
  const after = await r.page.evaluate(() => JSON.parse(localStorage.getItem('tms.events')).filter(x => !x.deleted).length);
  expect(after).toBe(before + 2);
  await expect(r.page.locator('#mini .mg button').first()).toBeVisible();
  await r.page.click('#mini [data-m="1"]');
  await expect(r.page.locator('#mini .mh b')).toContainText('2027');
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: zmazanie sa da vratit tlacidlom Spat (modul aj kalendar)', async () => {
  const b = await chromium.launch(), errors = [];
  let r = await open(b, 'elsys.html', {}, errors);
  await goTab(r.page, 'expenses');
  await r.page.click('.item');
  await r.page.click('#mdel');
  await expect(r.page.locator('.toast button')).toBeVisible();
  await expect(r.page.locator('.item')).toHaveCount(0);
  await r.page.click('.toast button');
  await expect(r.page.locator('.item')).toHaveCount(1);
  await r.context.close();
  r = await open(b, 'calendar.html', {}, errors);
  await goTab(r.page, 'agenda');
  await r.page.locator('.ar', { hasText: 'Zubár' }).click();
  await r.page.click('#mdel');
  await expect(r.page.locator('.ar', { hasText: 'Zubár' })).toHaveCount(0);
  await r.page.click('.toast button');
  await expect(r.page.locator('.ar', { hasText: 'Zubár' })).toHaveCount(1);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: polozky sa daju otvorit klavesnicou (Enter)', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'elsys.html', {}, errors);
  await goTab(r.page, 'expenses');
  await expect(r.page.locator('.item').first()).toHaveAttribute('role', 'button');
  await r.page.locator('.item').first().focus();
  await expect(r.page.locator('.item').first()).toBeFocused();
  await r.page.keyboard.press('Enter');
  await expect(r.page.locator('#modal')).toHaveClass(/show/);
  await expect(r.page.locator('#dlg input').first()).toBeFocused();
  await r.page.keyboard.press('Escape');
  await expect(r.page.locator('#modal')).not.toHaveClass(/show/);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: dymovy test - kazda zalozka sa otvori, formular sa otvori a zavrie, nastavenia, vzhlad', async () => {
  const b = await chromium.launch(), errors = [];
  for (const pg of ['sukromny.html', 'elsys.html', 'stavba.html', 'rozpocet.html', 'calendar.html']) {
    const r = await open(b, pg, {}, errors);
    const tabs = await r.page.$$eval('#tabs button', bs => bs.map(x => x.dataset.t));
    for (const t of tabs) {
      await goTab(r.page, t);
      if (await r.page.locator('#addb').count()) {
        await r.page.click('#addb');
        await expect(r.page.locator('#modal'), pg + '/' + t).toHaveClass(/show/);
        await r.page.keyboard.press('Escape');
        await expect(r.page.locator('#modal'), pg + '/' + t).not.toHaveClass(/show/);
      }
    }
    await r.page.click('#bset');
    await expect(r.page.locator('#modal')).toHaveClass(/show/);
    await r.page.keyboard.press('Escape');
    await r.page.click('#bui');
    await expect(r.page.locator('#dlg')).toContainText('Vzhľad');
    await r.page.click('#swt .sw:nth-child(3)');
    await r.page.click('#dns button:nth-child(2)');
    await r.page.click('#scl button:nth-child(3)');
    expect(await r.page.evaluate(() => document.documentElement.dataset.density + '/' + document.documentElement.dataset.scale)).toBe('compact/l');
    await r.page.click('#dns button:nth-child(1)');
    await r.page.click('#scl button:nth-child(2)');
    await r.page.click('#mx');
    await r.context.close();
  }
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: mobil 390 px - vsetky zalozky vsetkych modulov bez pretekania', async () => {
  const b = await chromium.launch(), errors = [], bad = [];
  for (const pg of ['sukromny.html', 'elsys.html', 'stavba.html', 'rozpocet.html', 'calendar.html']) {
    const r = await open(b, pg, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, errors);
    const tabs = await r.page.$$eval('#tabs button', bs => bs.map(x => x.dataset.t));
    for (const t of tabs) {
      await goTab(r.page, t);
      await r.page.waitForTimeout(120);
      const over = await r.page.evaluate(() => { const v = document.querySelector('#view'); return Math.max(document.documentElement.scrollWidth - 390, v.scrollWidth - v.clientWidth); });
      if (over > 2) bad.push(pg + '/' + t + ': +' + over);
    }
    await r.context.close();
  }
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: import transakcii z CSV (banka), duplicity sa preskocia', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'rozpocet.html', {}, errors);
  await goTab(r.page, 'tx');
  const csv = '﻿Dátum;Popis;Suma\n01.12.2026;Lidl nákup;-45,30\n02.12.2026;Výplata;1 600,00\n03.12.2026;Orange;-1.234,56\n';
  const pick = async () => { await r.page.click('[data-do="csvimp"]'); await r.page.setInputFiles('#csvin', { name: 'vypis.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') }); };
  await pick();
  await expect(r.page.locator('.toast').last()).toContainText('Importovaných transakcií: 3');
  const tx = await r.page.evaluate(() => JSON.parse(localStorage.getItem('rozpocet.docs')).filter(x => x.col === 'tx' && !x.deleted).map(x => x.data));
  expect(tx.find(t => t.title === 'Lidl nákup')).toMatchObject({ amount: 45.3, type: 'Výdavok', date: '2026-12-01' });
  expect(tx.find(t => t.title === 'Výplata')).toMatchObject({ amount: 1600, type: 'Príjem' });
  expect(tx.find(t => t.title === 'Orange').amount).toBe(1234.56);
  expect(tx.find(t => t.title === 'Lidl nákup').category).toBe('Jedlo');
  expect(tx.find(t => t.title === 'Orange').category).toBe('Predplatné');
  await pick();
  await expect(r.page.locator('.toast').last()).toContainText('žiadne nové');
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: aktivity v dennom rezime a statistika nalady podla aktivit', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'sukromny.html', {}, errors);
  await goTab(r.page, 'daily');
  for (const [mood, d] of [[5, 0], [4, 1]]) {
    await r.page.click('#addb');
    await r.page.fill('#f_date', await r.page.evaluate(n => { const x = new Date(); x.setDate(x.getDate() - 10 - n); return x.toLocaleDateString('sv-SE'); }, d));
    await r.page.click('.mood button[data-m="' + mood + '"]');
    await r.page.fill('#f_acts', 'šport, rodina');
    await r.page.click('#msave');
  }
  await expect(r.page.locator('#view')).toContainText('#šport');
  await goTab(r.page, 'stats');
  await expect(r.page.locator('.card', { hasText: 'Čo ti mení náladu' })).toContainText('šport (2×)');
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: ulohy ako kanban tabula, presun do Hotove nastavi 100 %', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'elsys.html', {}, errors);
  await goTab(r.page, 'tasks');
  await r.page.click('[data-do="mode"]');
  await expect(r.page.locator('.kcol')).toHaveCount(3);
  await expect(r.page.locator('.kcol[data-col="Čaká"] .kc')).toHaveCount(1);
  await r.page.locator('.kc', { hasText: 'Schéma' }).dragTo(r.page.locator('.kcol[data-col="Hotové"]'));
  await expect(r.page.locator('.kcol[data-col="Hotové"] .kc')).toHaveCount(1);
  const p = await r.page.evaluate(() => JSON.parse(localStorage.getItem('elsys.docs')).find(x => x.col === 'tasks' && x.data.title === 'Schéma').data.progress);
  expect(p).toBe(100);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: stavba - etapy ako tabula, presun do Hotove', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'stavba.html', {}, errors);
  await goTab(r.page, 'stages');
  await r.page.click('#stgmode');
  await expect(r.page.locator('.kcol')).toHaveCount(3);
  await expect(r.page.locator('.kcol[data-col="Prebieha"] .kc')).toHaveCount(1);
  await r.page.locator('.kc', { hasText: 'Základy' }).dragTo(r.page.locator('.kcol[data-col="Hotové"]'));
  await expect(r.page.locator('.kcol[data-col="Hotové"] .kc')).toHaveCount(1);
  const s = await r.page.evaluate(() => JSON.parse(localStorage.getItem('stavba.docs')).find(x => x.col === 'stages' && !x.deleted).data);
  expect(s.status).toBe('Hotové');
  expect(s.progress).toBe(100);
  await r.page.click('.kc');
  await expect(r.page.locator('#modal')).toHaveClass(/show/);
  expect(errors).toEqual([]);
  await b.close();
});

test('zaloha: denna vznikne sama, pripomienka sa ukaze len ked sa do zariadenia ulozit neda', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'elsys.html', {}, errors);
  const old = () => r.page.evaluate(() => { localStorage.setItem('tms.lastBackup', String(Date.now() - 20 * 864e5)); localStorage.removeItem('tms.nudged'); localStorage.removeItem('tms.autobk'); });
  await old(); await r.page.reload();
  await expect.poll(() => r.page.evaluate(() => TMSSync.backups().then(l => l.map(x => x.why))), { timeout: 15000 }).toEqual(['denna']);
  await expect(r.page.locator('.toast', { hasText: 'zálohu' })).toHaveCount(0);
  await old(); await r.page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await r.page.reload();
  const nt = r.page.locator('.toast', { hasText: 'zálohu' }).first();
  await expect(nt).toBeVisible({ timeout: 15000 });
  const [dl] = await Promise.all([r.page.waitForEvent('download'), nt.locator('button').click()]);
  expect(dl.suggestedFilename()).toMatch(/^tms-zaloha-/);
  const last = await r.page.evaluate(() => Date.now() - (+localStorage.getItem('tms.lastBackup')));
  expect(last).toBeLessThan(10000);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: hub - mriezka modulov, prepinanie na karusel, otvorenie modulu', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'hub.html', {}, errors);
  await expect(r.page.locator('.gc')).toHaveCount(6);
  await expect(r.page.locator('.gc').first()).toBeVisible();
  await expect(r.page.locator('#scene')).toBeHidden();
  await r.page.click('#bview');
  await expect(r.page.locator('#scene')).toBeVisible();
  await expect(r.page.locator('.gc').first()).toBeHidden();
  await r.page.click('#bview');
  await r.page.click('.gc:nth-child(3)');
  await r.page.waitForURL(u => u.pathname.endsWith('/elsys.html'), { timeout: 8000 });
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: Enter v poli formulara uklada, Ctrl+Enter v poznamke tiez', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'elsys.html', {}, errors);
  await goTab(r.page, 'contacts');
  await r.page.click('#addb');
  await r.page.fill('#f_name', 'Enter Test');
  await r.page.press('#f_name', 'Enter');
  await expect(r.page.locator('#modal')).not.toHaveClass(/show/);
  await expect(r.page.locator('.item', { hasText: 'Enter Test' })).toHaveCount(1);
  await r.page.click('#addb');
  await r.page.fill('#f_name', 'Ctrl Test');
  await r.page.fill('#f_note', 'poznamka');
  await r.page.press('#f_note', 'Control+Enter');
  await expect(r.page.locator('.item', { hasText: 'Ctrl Test' })).toHaveCount(1);
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: prazdny modul ukaze kartu Zaciname a nema chyby', async () => {
  const { url } = require('./helpers');
  const b = await chromium.launch(), errors = [];
  for (const pg of ['sukromny', 'elsys', 'rozpocet', 'stavba', 'calendar']) {
    const c = await b.newContext({ viewport: { width: 1400, height: 900 }, locale: 'sk-SK' });
    await c.route(/^https?:/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await c.addInitScript(() => { localStorage.setItem('tms.auth.cfg', '{}'); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'a', refresh: 'r', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'u1', remember: true })); localStorage.setItem('tms.auth.owner', 'u1'); });
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(pg + ': ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(pg + ': ' + m.text()); });
    await p.goto(url(pg + '.html'));
    await p.waitForTimeout(400);
    if (['sukromny', 'elsys', 'rozpocet'].includes(pg)) await expect(p.locator('.onb')).toBeVisible();
    await c.close();
  }
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: stavba plan po kategoriach sa ulozi', async () => {
  const b = await chromium.launch(), errors = [];
  const r = await open(b, 'stavba.html', {}, errors);
  await goTab(r.page, 'expenses');
  await r.page.fill('.cbin[data-cb="Materiál"]', '5000');
  await r.page.press('.cbin[data-cb="Materiál"]', 'Tab');
  await expect(r.page.locator('.toast').first()).toContainText('Plán kategórie');
  const cb = await r.page.evaluate(() => JSON.parse(localStorage.getItem('stavba.docs')).find(x => x.col === 'settings' && !x.deleted).data.catBudget);
  expect(cb['Materiál']).toBe(5000);
  await expect(r.page.locator('.cbin[data-cb="Materiál"]')).toHaveValue('5000');
  // vyrovnanie s partnerkou: dlh 1000 sa po zapisani vynuluje
  await expect(r.page.locator('#view')).toContainText('Jana ti dlhuje');
  await r.page.click('#settleb');
  await expect(r.page.locator('#askv')).toHaveValue('1000');
  await r.page.click('#askok');
  await expect(r.page.locator('#view')).toContainText('Vyrovnané');
  await expect(r.page.locator('#view')).toContainText('Posledné vyrovnania');
  expect(errors).toEqual([]);
  await b.close();
});

test('6.0: ciel sporenia (prispiet), dennik, dotykove prvky na mobile', async () => {
  const b = await chromium.launch(), errors = [];
  let r = await open(b, 'rozpocet.html', {}, errors);
  await goTab(r.page, 'savings');
  await r.page.click('[data-act="1"]');
  await r.page.fill('#askv', '100');
  await r.page.click('#askok');
  await expect(r.page.locator('.toast').first()).toContainText('Pridané');
  const saved = await r.page.evaluate(() => JSON.parse(localStorage.getItem('rozpocet.docs')).find(x => x.col === 'savings' && !x.deleted).data.saved);
  expect(saved).toBe(600);
  await r.context.close();
  r = await open(b, 'sukromny.html', {}, errors);
  await r.page.fill('textarea[name="note"]', 'Dnes bol dobrý deň');
  await r.page.click('form[data-q="journal"] button');
  await expect(r.page.locator('.toast').first()).toContainText('Zápis');
  await r.context.close();
  r = await open(b, 'elsys.html', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, errors);
  const small = await r.page.evaluate(() => Array.from(document.querySelectorAll('#top button, .btn:not(.sm), #view select, #view input[type=text]')).filter(e => e.offsetParent && e.getBoundingClientRect().height < 43).map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().height)));
  expect(small).toEqual([]);
  expect(errors).toEqual([]);
  await b.close();
});
