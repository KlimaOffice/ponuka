// Drobnosti, ktore bolo vidiet az na skutocnom telefone a tablete (vymyslene udaje, bez siete).
const { test, expect } = require('@playwright/test');
const { open, url } = require('./helpers');
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

test('Klima Office na telefone: tlacidlo spat do hubu neprekryva logo ani hladanie', async ({ browser }) => {
  for (const width of [320, 412]) {
    const { page: p, context } = await open(browser, 'hub.html', Object.assign({}, PHONE, { viewport: { width, height: 844 } }));
    await p.goto(url('app.html') + '?hub=1'); await p.locator('#hub-back-m').waitFor();
    const zle = await p.evaluate(() => {
      const r = document.querySelector('#hub-back-m').getBoundingClientRect(), out = r.width < 44 || r.height < 44 ? ['male tlacidlo'] : [];
      document.querySelectorAll('.sidebar .brand-mark, .sidebar .gs, .sidebar #bell').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) out.push(e.className || e.id); }); return out;
    });
    expect(zle, width + ' px').toEqual([]);
    await p.click('#hub-back-m'); await expect(p).toHaveURL(/hub\.html/); await context.close();
  }
});

test('sumy v kartach Stavby sa na tablete neorezavaju', async ({ browser }) => {
  const { page: p, context } = await open(browser, 'stavba.html', { viewport: { width: 1280, height: 726 } });
  await p.locator('.kpi b').first().waitFor();
  expect(await p.evaluate(() => [...document.querySelectorAll('.kpi b')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent))).toEqual([]);
  await context.close();
});

test('pocty maju spravny tvar slova', async ({ browser }) => {
  const { page: p, context } = await open(browser, 'stavba.html');
  await expect(p.locator('.kpi', { hasText: 'Nezaplatené' })).toContainText('1 faktúra');
  await p.goto(url('elsys.html') + '?hub=1&open=reports'); await p.click('#view [data-do=rrange][data-v=month]');
  await expect(p.locator('.kpi', { hasText: 'Hodiny' }).first()).toContainText('2 záznamy');
  await expect(p.locator('.kpi', { hasText: 'Výdavky' })).toContainText('1 doklad');
  expect(await p.locator('.kpi', { hasText: 'Výdavky' }).textContent()).not.toContain('dokladov');
  await context.close();
});

test('nadpis obrazovky Dnes nema po otvoreni ram', async ({ browser }) => {
  const { page: p, context } = await open(browser, 'hub.html');
  await p.goto(url('hub.html') + '#dnes'); await p.reload(); await expect(p.locator('#dnes h2').first()).toBeVisible();
  expect(await p.evaluate(() => { const e = document.activeElement; return /^H\d$/.test(e.tagName) ? getComputedStyle(e).outlineStyle : 'none'; })).toBe('none');
  await context.close();
});

test('prazdna zalozka ma tlacidlo, ktore rovno otvori novy zaznam', async ({ browser }) => {
  for (const [f, tab] of [['elsys.html', 'contacts'], ['sukromny.html', 'trips'], ['stavba.html', 'milestones']]) {
    const { page: p, context } = await open(browser, f, PHONE);
    const t = await p.evaluate(k => { const b = document.querySelector('#tabs button[data-t="' + k + '"]'); b.click(); return b.dataset.t; }, tab);
    const b = p.locator('.empty button'); await expect(b, f + ' ' + t).toHaveText(/^\+ Pridať /); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await b.click(); await expect(p.locator('#msave')).toBeVisible(); await context.close();
  }
});

test('klavesnica: okno drzi fokus a po zatvoreni ho vrati na tlacidlo, ktore ho otvorilo', async ({ browser }) => {
  for (const [f, tab, btn] of [['hub.html', '', 'bset'], ['calendar.html', '', 'add'], ['elsys.html', 'contacts', 'addb'], ['stavba.html', 'milestones', 'addb']]) {
    const { page: p, context } = await open(browser, f);
    if (tab) await p.evaluate(k => document.querySelector('#tabs button[data-t="' + k + '"]').click(), tab);
    await p.focus('#' + btn); await p.keyboard.press('Enter'); await expect(p.locator('#modal')).toHaveClass(/show/);
    await expect(p.locator('#dlg'), f).toHaveAttribute('role', 'dialog');
    const vnutri = () => p.evaluate(() => document.querySelector('#modal').contains(document.activeElement));
    await expect.poll(vnutri, f + ' po otvoreni').toBe(true);
    for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); expect(await vnutri(), f + ' Tab ' + i).toBe(true); }
    await p.keyboard.press('Shift+Tab'); expect(await vnutri(), f + ' Shift+Tab').toBe(true);
    await p.keyboard.press('Escape'); await expect(p.locator('#modal')).not.toHaveClass(/show/);
    await expect.poll(() => p.evaluate(() => document.activeElement.id), f + ' po zatvoreni').toBe(btn); await context.close();
  }
});

test('telefon: nazov zalozky sa neskracuje a sipky obdobia v Zhrnuti su v jednom riadku', async ({ browser }) => {
  for (const f of ['sukromny.html', 'stavba.html', 'rozpocet.html', 'elsys.html']) {
    const { page: p, context } = await open(browser, f, PHONE), zle = [];
    for (const t of await p.evaluate(() => [...document.querySelectorAll('#tabs button[data-t]')].map(x => x.dataset.t))) {
      await p.evaluate(k => document.querySelector('#tabs button[data-t="' + k + '"]').click(), t);
      await p.waitForFunction(k => { const s = document.querySelector('#tabs button[data-t="' + k + '"] span'); return s && document.querySelector('#ttl').textContent === s.textContent; }, t);
      const r = await p.evaluate(() => { const h = document.querySelector('#ttl'); return h.scrollWidth > h.clientWidth + 1 ? h.textContent : ''; }); if (r) zle.push(r);
    }
    expect(zle, f).toEqual([]); await context.close();
  }
  const { page: p, context } = await open(browser, 'prehlad.html', PHONE);
  const y = await p.evaluate(() => ['‹', '›'].map(z => Math.round([...document.querySelectorAll('#view button')].find(b => b.textContent.trim() === z).getBoundingClientRect().top)));
  expect(y[0]).toBe(y[1]); await context.close();
});

test('rychle pridanie sa da otvorit znova hned po zatvoreni', async ({ browser }) => {
  const { page: p, context } = await open(browser, 'rozpocet.html');
  await p.evaluate(async () => { await TMSRychlo.open('poznamka'); document.querySelector('#rychlo').close(); await TMSRychlo.open('udalost'); });
  await p.waitForTimeout(200); await expect(p.locator('#rychlo')).toHaveCount(1); await expect(p.locator('#rychlo [data-kind=udalost]')).toHaveAttribute('aria-pressed', 'true'); await context.close();
});
test('prazdny termin ma na telefone popis (Android a iPhone prazdny datum nezobrazia), po vybere zmizne', async ({ browser }) => {
  const popis = (p, s) => p.evaluate(x => getComputedStyle(document.querySelector(x), '::before').content, s);
  const a = await open(browser, 'elsys.html', PHONE); await a.page.goto(url('elsys.html') + '?hub=1&open=tasks');
  const due = '#view .quick input[name=due]'; await a.page.locator(due).waitFor(); expect(await popis(a.page, due)).toBe('"Termín"');
  await a.page.fill(due, '2030-01-05'); expect(await popis(a.page, due)).toBe('none'); await a.context.close();
  const b = await open(browser, 'app.html', PHONE); await b.page.locator('#ul-due').waitFor(); expect(await popis(b.page, '#ul-due')).toBe('"Termín"');
  await b.page.fill('#ul-text', 'Objednať potrubie'); await b.page.fill('#ul-due', '2030-01-05'); expect(await popis(b.page, '#ul-due')).toBe('none');
  await b.page.click('#ul-form button[type=submit]'); await expect(b.page.locator('.ul-item')).toHaveCount(1); expect(await popis(b.page, '#ul-due')).toBe('"Termín"'); await b.context.close();
  const c = await open(browser, 'elsys.html'); await c.page.goto(url('elsys.html') + '?hub=1&open=tasks'); await c.page.locator(due).waitFor(); expect(await popis(c.page, due)).toBe('none'); await c.context.close();
});

test('nazvy tlacidiel nepouzivaju znak, ktory Android nema; PDF a CSV su na telefone vedla seba', async ({ browser }) => {
  const fs = require('fs'), path = require('path'), d = path.join(__dirname, '..');
  const zle = fs.readdirSync(d).filter(f => /\.html$|^tms-.*\.js$/.test(f) && fs.readFileSync(path.join(d, f), 'utf8').includes('\u{1f5ce}')); expect(zle).toEqual([]);
  for (const width of [360, 412]) {
    const { page: p, context } = await open(browser, 'prehlad.html', Object.assign({}, PHONE, { viewport: { width, height: 844 } }));
    const a = await p.locator('[data-do=spdf]').boundingBox(), b = await p.locator('[data-do=scsv]').boundingBox(); expect(Math.abs(a.y - b.y), width + ' px').toBeLessThan(2); await context.close();
  }
});
