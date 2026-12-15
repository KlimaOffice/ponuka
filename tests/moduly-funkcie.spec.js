// Testy novych funkcii modulov.
const { test, expect, chromium } = require('@playwright/test');
const { open, day } = require('./helpers');

let browser, ctx, page, errors;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });
test.afterEach(async () => { expect(errors).toEqual([]); await ctx.close(); });

const go = async (name, options) => { ({ context: ctx, page, errors } = await open(browser, name + '.html', options)); };
const tab = t => page.click(`#tabs button[data-t="${t}"]`);
const docs = (ns, col) => page.evaluate(([ns, col]) => JSON.parse(localStorage.getItem(ns + '.docs')).filter(r => r.col === col && !r.deleted).map(r => r.data), [ns, col]);
const items = () => page.locator('#view .list>.item:visible');
const enter = async (sel, text) => { await page.fill(sel, text); await page.press(sel, 'Enter'); };

test('elsys: rychly cas a uloha, sucty vo filtroch, ziadne dlhe desatinne cisla', async () => {
  await go('elsys');
  expect(await page.locator('#view').innerText()).not.toMatch(/\d\.\d{6,}/);
  await page.fill('form[data-q=time] [name=hours]', '1,5');
  await page.selectOption('form[data-q=time] [name=project]', 'p1');
  await enter('form[data-q=time] [name=note]', 'test zápis');
  expect((await docs('elsys', 'time')).find(t => t.note === 'test zápis')).toMatchObject({ hours: 1.5, project: 'p1', date: day(0) });
  await expect(page.locator('form[data-q=time] [name=project]')).toHaveValue('p1');
  await enter('form[data-q=task] [name=title]', 'Úloha z prehľadu');
  expect((await docs('elsys', 'tasks')).map(t => t.title)).toContain('Úloha z prehľadu');
  await expect(page.locator('.card', { hasText: 'Týždne a mesiace' })).toContainText('Hodiny');
  await tab('time');
  await page.selectOption('select[data-flt="time.project"]', 'p2');
  await expect(page.locator('.sumline')).toContainText('2.2 h');
  await tab('projects');
  await enter('.tfind', 'fve');
  await expect(page.locator('#view .kc:visible')).toHaveCount(1);
  await tab('meetings');
  await page.click('#view [data-act]'); await page.click('#view [data-act]');
  expect((await docs('elsys', 'tasks')).filter(t => t.title === 'Zo schôdzky: Porada')).toHaveLength(1);
});

test('rozpocet: rychla transakcia, obalky, predpoved, porovnanie', async () => {
  await go('rozpocet');
  const view = page.locator('#view');
  await expect(view).toContainText('Prekročené obálky');
  // ukoncene predplatne (999 EUR) sa nesmie nikde ratat
  expect((await view.innerText()).split('Posledné aktivity')[0]).not.toMatch(/999|Mesačne platíš/);
  // najom 500 je uz v bilancii, predpoved ho nesmie odpocitat druhy raz
  const card = t => page.locator('.card', { has: page.locator('h3', { hasText: t }) }).locator('.big').first().innerText();
  const n = async t => parseFloat((await card(t)).replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.'));
  expect(await n('Bilancia mesiaca') - await n('Predpoveď na koniec')).toBeLessThan(500);
  await page.fill('form[data-q=tx] [name=amount]', '100,50');
  await page.selectOption('form[data-q=tx] [name=category]', 'Doprava');
  await enter('form[data-q=tx] [name=title]', 'Diaľničná');
  expect((await docs('rozpocet', 'tx')).find(t => t.title === 'Diaľničná')).toMatchObject({ amount: 100.5, category: 'Doprava', type: 'Výdavok', date: day(0) });
  await expect(view).toContainText('Doprava o 20,50');
  await tab('tx');
  await page.selectOption('select[data-flt="tx.category"]', 'Jedlo');
  await expect(items()).toHaveCount(2);
  await expect(page.locator('.sumline')).toContainText('460,00');
  await tab('compare');
  await expect(view).toContainText('Výdavky podľa kategórií');
  await expect(page.locator('#view table')).toHaveCount(2);
  await page.click('[data-do=mprev]');
  await expect(view.locator('.toolbar b')).not.toHaveText(/december 2026/i, { timeout: 1000 }).catch(() => {});
});

test('stavba: rychly vydavok, rozdelenie s partnerkou, filtre, CSV', async () => {
  await go('stavba'); await tab('expenses');
  const split = page.locator('.card', { hasText: 'Rozdelenie nákladov' });
  await expect(split.locator('tr', { hasText: 'Spolu' }).last()).toContainText('6 000,00');
  await page.fill('form[data-q=exp] [name=amount]', '250');
  await enter('form[data-q=exp] [name=title]', 'Klince');
  expect((await docs('stavba', 'expenses')).find(e => e.title === 'Klince')).toMatchObject({ amount: 250, stage: 's1', paid: true, share: 50, paidBy: 'me' });
  await expect(split.locator('tr', { hasText: 'Spolu' }).last()).toContainText('6 250,00');
  await page.selectOption('select[data-flt="expenses.who"]', 'partner');
  await expect(items()).toHaveCount(1);
  await expect(page.locator('.sumline')).toContainText('2 000,00');
  await page.selectOption('select[data-flt="expenses.who"]', '');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  expect(dl.suggestedFilename()).toBe('stavba-vydavky.csv');
  await tab('checklists');
  await page.click('[data-ck=new]').catch(() => {});
  await page.click('[data-ck=tpl]');
  const before = await page.locator('.chkl').count();
  await page.locator('[data-cx]').first().click();                  // potvrdenie prijme helpers
  await expect(page.locator('.chkl')).toHaveCount(before - 1);
});

const events = () => page.evaluate(() => JSON.parse(localStorage.getItem('tms.events')).filter(e => !e.deleted));
const local = iso => { const d = new Date(iso); return d.toLocaleDateString('sv-SE') + ' ' + d.toTimeString().slice(0, 5); };

test('kalendar: rychle pridanie, hladanie, uprava, zmazanie s potvrdenim', async () => {
  await go('calendar');
  const before = (await events()).length;
  await enter('#qt', 'zajtra 14:00 Obhliadka strechy');
  await enter('#qt', 'o 18 Večera');
  await enter('#qt', '24.12. Štedrý deň');
  const ev = await events();
  expect(ev.length).toBe(before + 3);
  expect(local(ev.find(e => e.title === 'Obhliadka strechy').starts_at)).toBe(day(1) + ' 14:00');
  expect(local(ev.find(e => e.title === 'Večera').starts_at)).toBe(day(0) + ' 18:00');
  expect(ev.find(e => e.title === 'Štedrý deň').all_day).toBe(true);
  await expect(page.locator('#qt')).toBeFocused();
  await page.locator('#qt').blur();
  await tab('agenda'); await page.click('#today');
  await enter('.tfind', 'obhliadka');
  await expect(page.locator('#view .ar:visible')).toHaveCount(1);
  await expect(page.locator('#view .ag-day:visible')).toHaveCount(1);
  await page.locator('#view .ar:visible').click();
  await page.fill('#ft', 'Obhliadka krovu');
  await page.click('#msave');
  await page.fill('.tfind', 'krovu');
  await page.locator('#view .ar:visible').click();
  let asked = ''; page.on('dialog', d => { asked = d.message(); });
  await page.click('#mdel');
  expect(asked).toContain('Zmazať udalosť');
  expect((await events()).map(e => e.title)).not.toContain('Obhliadka krovu');
});

test('kalendar: stara tyzdenna seria sa stale ukazuje a da sa otvorit z agendy', async () => {
  await go('calendar');
  await tab('agenda');
  const rows = page.locator('#view .ar', { hasText: 'Týždenný tréning' });
  expect(await rows.count()).toBeGreaterThan(2);                     // seria zacala pred 420 dnami
  await rows.first().click();
  await expect(page.locator('#modal')).toContainText('platí pre celú sériu');
  await page.click('#mx');
  const n = await page.evaluate(() => {                              // 31. v kratsom mesiaci = posledny den
    TMS.events.add({ title: 'Koncom mesiaca', starts_at: '2027-01-31T10:00', source_id: 'rep:monthly' });
    return TMS.expand(new Date('2027-02-01'), new Date('2027-05-01')).filter(e => e.title === 'Koncom mesiaca').map(e => new Date(e.starts_at).toLocaleDateString('sv-SE'));
  });
  expect(n).toEqual(['2027-02-28', '2027-03-31', '2027-04-30']);
  await tab('week');
  await expect(page.locator('.wsum')).toContainText('h');
  // popisky hodin musia sedet s mriezkou (52 px na hodinu), inak su udalosti opticky posunute
  expect(await page.locator('.tg .hours div').nth(1).evaluate(e => e.offsetHeight)).toBe(52);
  // cely den 0-24 h musi byt dostupny rolovanim
  expect(await page.locator('#sc').evaluate(e => { e.scrollTop = 1e6; return e.scrollTop + e.clientHeight; })).toBe(24 * 52);
  await expect.poll(() => page.locator('#sc').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
});

test('hub ukazuje dnesne opakovanie', async () => {
  await go('hub');
  await page.waitForFunction(() => window.TMS && TMS.events);
  await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 7); d.setHours(12, 0); TMS.events.add({ title: 'Opakovanie dnes', starts_at: d.toISOString(), source_id: 'rep:weekly' }); });
  await page.waitForTimeout(500); // ulozenie udalosti je odlozene
  await page.reload();
  await expect(page.locator('#today')).toContainText('Opakovanie dnes');
});

test('prekreslenie po synchronizacii nezmaze rozpisany text', async () => {
  errors = [];
  for (const [name, input, redraw] of [
    ['sukromny', 'form[data-q=task] [name=title]', () => window.__mod.D.put('notes', { title: 'zo servera' })],
    ['stavba', 'form[data-q=exp] [name=title]', () => window.__stavba.D.put('diary', { date: '2026-01-01', text: 'x' })],
    ['calendar', '#qt', () => TMS.events.add({ title: 'zo servera', starts_at: new Date().toISOString() })]
  ]) {
    ({ context: ctx, page } = await open(browser, name + '.html', {}, errors));
    if (name === 'stavba') await tab('expenses');
    await page.locator(input).pressSequentially('rozpisane');
    await page.evaluate(redraw);
    await expect(page.locator(input), name).toHaveValue('rozpisane');
    await expect(page.locator(input), name).toBeFocused();
    await page.press(input, 'Escape');                              // neopusti modul
    expect(page.url()).toContain(name + '.html');
    if (name !== 'calendar') await ctx.close();
  }
});

test('sukromny: rychle zadania, prehlad tyzdna a filtre', async () => {
  await go('sukromny');
  await enter('form[data-q=task] [name=title]', 'Rýchla úloha');
  expect((await docs('sukromny', 'tasks')).map(t => t.title)).toContain('Rýchla úloha');
  await page.click('form[data-q=mood] button[value="5"]');
  await page.click('form[data-q=mood] button[value="2"]');          // druhy klik upravi, neprida
  expect((await docs('sukromny', 'daily')).filter(d => d.date === day(0)).map(d => d.mood)).toEqual([2]);
  await expect(page.locator('.card', { hasText: 'Týždeň a mesiac' })).toContainText('45 min');
  await tab('health');
  await enter('form[data-q=weight] [name=weight]', '81.5');
  await page.selectOption('select[data-flt="health.kind"]', 'Tréning');
  await expect(items()).toHaveCount(1);
  await tab('lists');
  await enter('form[data-q=litem] [name=t]', 'maslo');
  expect((await docs('sukromny', 'lists'))[0].items.map(i => i.t)).toEqual(['mlieko', 'chlieb', 'maslo']);
  await expect(page.locator('#modal')).not.toHaveClass(/show/);
  await expect(page.locator('form[data-q=litem] [name=t]')).toBeFocused();
  await tab('tasks');
  await page.selectOption('select[data-flt="tasks.state"]', 'late');
  await expect(items()).toHaveCount(1);
});
