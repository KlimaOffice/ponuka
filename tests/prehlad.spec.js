// Faza 3: Dnes, rychle pridanie, upozornenia, zhrnutie, ciele, opakovane ulohy, navyky, stitky, subory (vymyslene udaje, bez siete).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { open, url, day } = require('./helpers');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const docs = (p, ns, col) => p.evaluate(([ns, col]) => JSON.parse(localStorage.getItem(ns + '.docs') || '[]').filter(r => r.col === col && !r.deleted).map(r => r.data), [ns, col]);
const seedTime = (p, ms) => p.evaluate(ms => TMSDocs.create({ ns: 'elsys' }).put('timer', { id: 'run', at: Date.now() - ms, note: 'Zapojenie', project: 'p1' }), ms);

test.describe('Dnes', () => {
  test('ukaze udalosti, casovac, obalky, platby a upozornenia', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'hub.html');
    await seedTime(p, 3725e3);
    await p.click('#bdnes');
    const d = p.locator('#dnes'); await expect(d).toBeVisible();
    await expect(d.locator('[data-k=udalosti]')).toContainText('Zubár');
    await expect(d.locator('[data-k=casovac]')).toContainText('1:02:');
    await expect(d.locator('[data-k=casovac]')).toContainText('Zapojenie');
    await expect(d.locator('[data-k=obalky]')).toContainText('Jedlo');
    await expect(d.locator('[data-k=obalky]')).toContainText('zostáva 80,00');
    await expect(d.locator('[data-k=platby]')).toContainText('Faktúra projekt');
    await expect(d.locator('[data-k=upozornenia]')).toContainText('Prekročená obálka Jedlo');
    await expect(d.locator('[data-k=upozornenia]')).toContainText('po termíne');
    expect(await p.evaluate(() => { const e = document.querySelector('#dnes'); return e.scrollWidth - e.clientWidth; })).toBeLessThanOrEqual(0);
    await p.keyboard.press('Escape'); await expect(d).toBeHidden();
    expect(errors).toEqual([]); await context.close();
  });

  test('casovac sa da zastavit a navyk odskrtnut priamo z Dnes', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    await seedTime(p, 36e5); await p.click('#bdnes');
    await p.click('#dnes [data-do=tstop]');
    expect((await docs(p, 'elsys', 'time')).some(x => x.note === 'Zapojenie' && x.hours === 1)).toBe(true);
    await p.click('#dnes [data-do=habit][data-id=habits0]');
    expect((await docs(p, 'sukromny', 'habits')).find(h => h.id === 'habits0').log).toContain(day(0));
    await expect(p.locator('#dnes [data-do=habit][data-id=habits0]')).toHaveAttribute('aria-pressed', 'true');
    await context.close();
  });

  test('zakazany modul sa v Dnes neukaze', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    await p.evaluate(() => { localStorage.setItem('tms.auth.access.user-test-1', JSON.stringify({ schvaleny: true, admin: false, moduly: ['elsys', 'kalendar'] })); });
    await p.reload(); await p.click('#bdnes');
    await expect(p.locator('#dnes [data-k=casovac]')).toBeVisible();
    await expect(p.locator('#dnes [data-k=obalky]')).toHaveCount(0);
    await expect(p.locator('#dnes')).not.toContainText('Prekročená obálka');
    await context.close();
  });
});

test.describe('rychle pridanie', () => {
  test('Ctrl+medzera v hube: vydavok do Rozpoctu a do Stavby', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'hub.html');
    await p.keyboard.press('Control+Space');
    const d = p.locator('#rychlo'); await expect(d).toBeVisible();
    await d.locator('[name=amount]').fill('12,50'); await d.locator('[name=title]').fill('Obed');
    await p.keyboard.press('Enter'); await expect(d).toBeHidden();
    expect((await docs(p, 'rozpocet', 'tx')).find(x => x.title === 'Obed')).toMatchObject({ amount: 12.5, type: 'Výdavok', date: day(0) });
    expect(p.url()).toContain('hub.html');
    await p.click('#badd'); await d.locator('[name=kam]').selectOption('stavba');
    await d.locator('[name=amount]').fill('80'); await d.locator('[name=title]').fill('Klince');
    await d.locator('[name=files]').setInputFiles({ name: 'blocek.png', mimeType: 'image/png', buffer: PNG });
    await d.locator('button[type=submit]').click(); await expect(d).toBeHidden();
    const e = (await docs(p, 'stavba', 'expenses')).find(x => x.title === 'Klince');
    expect(e).toMatchObject({ amount: 80, paid: true, share: 50, paidBy: 'me', category: 'Materiál' });
    expect(e.files[0].name).toBe('blocek.jpg'); expect(e.files[0].thumb).toMatch(/^data:image/); expect(e.files[0].data).toBeUndefined();
    expect(errors).toEqual([]); await context.close();
  });

  test('udalost, poznamka a casovac idu do spravneho modulu', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'rozpocet.html');
    const d = p.locator('#rychlo');
    await p.click('#tquick'); await d.locator('[data-kind=udalost]').click();
    await d.locator('[name=title]').fill('Zavolať klientovi'); await d.locator('[name=date]').fill(day(1)); await d.locator('[name=time]').fill('14:30'); await p.keyboard.press('Enter');
    const ev = await p.evaluate(() => TMS.events.list(new Date(), new Date(Date.now() + 3 * 864e5)).find(e => e.title === 'Zavolať klientovi'));
    expect(ev.starts_at).toBe(new Date(day(1) + 'T14:30:00').toISOString()); expect(ev.source).toBe('manual');
    await p.keyboard.press('Control+Space'); await d.locator('[data-kind=poznamka]').click();
    await d.locator('[name=note]').fill('Kúpiť rukavice\nveľkosť 10'); await d.locator('button[type=submit]').click();
    expect((await docs(p, 'sukromny', 'notes')).find(n => n.title === 'Kúpiť rukavice').note).toContain('veľkosť 10');
    await p.keyboard.press('Control+Space'); await d.locator('[data-kind=casovac]').click();
    await d.locator('[name=note]').fill('Kreslenie'); await d.locator('[name=project]').selectOption('p1'); await d.locator('button[type=submit]').click();
    expect(await p.evaluate(() => TMS.timer.get())).toMatchObject({ note: 'Kreslenie', project: 'p1' });
    await p.keyboard.press('Control+Space'); await d.locator('[data-kind=casovac]').click();
    await expect(d).toContainText('Kreslenie'); await expect(d.locator('button[type=submit]')).toContainText('Zastaviť');
    expect(errors).toEqual([]); await context.close();
  });

  test('funguje aj v Klima Office a nic nepokazi', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'klima-office.html?hub=1'.split('?')[0]);
    await p.keyboard.press('Control+Space');
    const d = p.locator('#rychlo'); await expect(d).toBeVisible();
    await d.locator('[name=amount]').fill('9'); await d.locator('[name=title]').fill('Parkovanie'); await p.keyboard.press('Enter');
    await expect(d).toBeHidden();
    expect((await docs(p, 'rozpocet', 'tx')).some(x => x.title === 'Parkovanie')).toBe(true);
    expect(errors).toEqual([]); await context.close();
  });
});

test.describe('Klima Office a ostatne moduly', () => {
  test('montaz je v Dnes aj v kalendari a otvori sa priamo', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'app.html');
    await p.waitForFunction(() => S.loaded);
    await p.evaluate(async d => { const m = Object.assign(newMontaz(), { id: 'm1', number: '2026-077', plannedDate: d, plannedTime: '09:00', plannedDur: 3 }); Object.assign(m.customer, { name: 'Ján Vzorový', address: 'Trnava' }); S.montaze.push(m); await persist('montaze/m1', m); }, day(0));
    await p.goto(url('hub.html')); await p.click('#bdnes');
    const a = p.locator('#dnes [data-k=udalosti] a', { hasText: 'Ján Vzorový' }); await expect(a).toBeVisible();
    await a.click(); await p.waitForURL(/open=mo/);
    await expect(p.locator('[data-mo="customer.name"]')).toHaveValue('Ján Vzorový');
    await p.goto(url('calendar.html')); await p.keyboard.press('d'); await p.locator('#view').getByText('Ján Vzorový').first().click();
    await expect(p.locator('#mko')).toHaveText('Otvoriť montáž'); await p.click('#mko'); await p.waitForURL(/open=mo/);
    await expect(p.locator('[data-mo="customer.name"]')).toHaveValue('Ján Vzorový');
    expect(errors).toEqual([]); await context.close();
  });

  test('vydavok firmy sa ulozi v povodnom formate a po reloade ostane', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'klima-office.html');
    const ex = () => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('klimaoffice:expenses/')).map(k => JSON.parse(localStorage.getItem(k))));
    const add = async (sum, za) => { await p.keyboard.press('Control+Space'); const d = p.locator('#rychlo'); await d.locator('[name=kam]').selectOption('klima'); await d.locator('[name=amount]').fill(sum); await d.locator('[name=title]').fill(za); await p.keyboard.press('Enter'); await expect(d).toBeHidden(); };
    await add('45,90', 'Nafta'); let l = await ex();
    expect(l).toHaveLength(1); expect(l[0]).toMatchObject({ date: day(0), category: 'Palivo a doprava', desc: 'Nafta', amount: 45.9 }); expect(l[0].id).toMatch(/^ex-/);
    await p.goto(url('hub.html')); await add('10', 'Mýto'); l = await ex(); expect(l.map(x => x.desc).sort()).toEqual(['Mýto', 'Nafta']);
    expect(errors).toEqual([]); await context.close();
  });
});

test.describe('upozornenia', () => {
  test('platba, prekrocena obalka, navyk a zhrnutie sa poslu Windowsu', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    await context.addInitScript(() => { window.__rem = []; window.klimaTMS = { setReminders: l => { window.__rem = l; }, state: async () => ({ today: '', lastPlanDate: '' }), onOpenPlan() {} }; });
    await p.evaluate(d => { const r = JSON.parse(localStorage.getItem('rozpocet.docs')); r.push({ col: 'recurring', id: 'zitra', deleted: false, updated_at: new Date().toISOString(), data: { id: 'zitra', name: 'Internet', amount: 20, type: 'Výdavok', category: 'Predplatné', freq: 'Mesačne', day: +d.slice(8), start: '2026-01-01' } }); localStorage.setItem('rozpocet.docs', JSON.stringify(r)); }, day(1));
    await p.reload(); await p.waitForTimeout(1200);
    const l = await p.evaluate(() => window.__rem);
    if (+day(1).slice(8) <= 28) expect(l.find(x => /Internet/.test(x.title))).toBeTruthy();
    const env = l.filter(x => /obálka Jedlo/i.test(x.title)); expect(env.length).toBe(1);
    expect(new Set(l.map(x => x.id)).size).toBe(l.length);
    // druhe nacitanie neohlasi obalku nanovo (rovnaky cas prveho zistenia)
    await p.reload(); await p.waitForTimeout(1200);
    expect(await p.evaluate(() => window.__rem.find(x => /obálka Jedlo/i.test(x.title)).at)).toBe(env[0].at);
    // vypnutie v nastaveniach
    await p.evaluate(() => TMS.saveSettings(Object.assign(TMS.settings(), { envs: false, pays: false })));
    expect(await p.evaluate(() => window.__rem.some(x => /obálka|Internet/i.test(x.title)))).toBe(false);
    await context.close();
  });

  test('web: po povoleni ukaze oznamenie prave raz', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    await context.addInitScript(() => { window.__n = []; class N { constructor(t, o) { window.__n.push(t); } close() {} } N.permission = 'granted'; N.requestPermission = async () => 'granted'; window.Notification = N; });
    await p.reload(); await p.waitForTimeout(1500);
    expect((await p.evaluate(() => window.__n)).filter(t => /obálka Jedlo/i.test(t)).length).toBe(1);
    await p.reload(); await p.waitForTimeout(1500);
    expect((await p.evaluate(() => window.__n)).filter(t => /obálka Jedlo/i.test(t)).length).toBe(0);
    await context.close();
  });
});

test.describe('zhrnutie a ciele', () => {
  test('tyzdenne a mesacne zhrnutie: hodiny, vydavky, splnene ulohy, export CSV a PDF', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'hub.html');
    await p.evaluate(() => { const D = TMSDocs.create({ ns: 'elsys' }), t = D.get('tasks', 'tasks0'); D.put('tasks', Object.assign({}, t, { progress: 100 })); });
    expect((await docs(p, 'elsys', 'tasks'))[0].doneAt).toBe(day(0));
    await p.goto(url('prehlad.html')); await p.waitForTimeout(400);
    const v = p.locator('#view');
    await expect(v).toContainText('3:18'); await expect(v).toContainText('Schéma'); await expect(v).toContainText('Rozvádzač A');
    await v.locator('[data-do=sper][data-v=month]').click();
    await expect(v).toContainText('Jedlo'); await expect(v).toContainText('Stavba');
    const [csv] = await Promise.all([p.waitForEvent('download'), v.locator('[data-do=scsv]').click()]);
    const txt = fs.readFileSync(await csv.path(), 'utf8'); expect(csv.suggestedFilename()).toMatch(/^zhrnutie-\d{4}-\d{2}\.csv$/);
    expect(txt).toContain('Odpracované hodiny'); expect(txt).toContain('Jedlo'); expect(txt).toContain('Schéma');
    await p.evaluate(() => { window.__pdf = null; window.klimaTMS = { savePdf: async o => { window.__pdf = o; return { ok: true }; } }; });
    await v.locator('[data-do=spdf]').click();
    const pdf = await p.evaluate(() => window.__pdf); expect(pdf.name).toMatch(/\.pdf$/); expect(pdf.html).toContain('Schéma'); expect(pdf.html).not.toContain('<script');
    await v.locator('[data-do=sprev]').click(); await expect(v).not.toContainText('Schéma');
    expect(errors).toEqual([]); await context.close();
  });

  test('ciele zo vsetkych modulov s postupom, ciel hodin sa rata sam', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'prehlad.html');
    await p.click('#tabs [data-t=goals]'); const v = p.locator('#view');
    for (const t of ['Rezerva', 'Polmaratón', 'Základy']) await expect(v).toContainText(t);
    await expect(v.locator('.item', { hasText: 'Rezerva' })).toContainText('17 %');
    await expect(v.locator('.item', { hasText: 'Základy' })).toContainText('60 %');
    await v.locator('#addb').click();
    await p.fill('#f_title', 'Ročné hodiny'); await p.fill('#f_target', '11'); await p.selectOption('#f_per', 'Mesiac'); await p.click('#msave');
    await expect(v.locator('.item', { hasText: 'Ročné hodiny' })).toContainText('30 %');
    expect(errors).toEqual([]); await context.close();
  });

  test('ponuka minuleho zhrnutia sa ukaze raz', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    await p.click('#bdnes');
    const c = p.locator('#dnes [data-k=zhrnutie]'); await expect(c).toContainText('minulého týždňa');
    await context.close();
  });
});

test.describe('opakovane ulohy a navyky', () => {
  test('dokoncena opakovana uloha sa posunie na dalsi termin a pocita seriu', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'sukromny.html');
    await p.click('#tabs [data-t=tasks]'); await p.click('#addb');
    await p.fill('#f_title', 'Vyniesť kôš'); await p.fill('#f_due', day(0)); await p.selectOption('#f_rep', 'Každý týždeň'); await p.click('#msave');
    const it = p.locator('#view .item', { hasText: 'Vyniesť kôš' });
    await it.locator('[data-act]').click();
    let t = (await docs(p, 'sukromny', 'tasks')).find(x => x.title === 'Vyniesť kôš');
    expect(t).toMatchObject({ due: day(7), progress: 0, ser: 1, log: [day(0)] });
    await expect(it).toContainText('séria 1');
    // jednorazova uloha ostane hotova
    await p.locator('#view .item', { hasText: 'Kúpiť darček' }).locator('[data-act]').click();
    t = (await docs(p, 'sukromny', 'tasks')).find(x => x.title === 'Kúpiť darček'); expect(t).toMatchObject({ progress: 100, doneAt: day(0) });
    expect(errors).toEqual([]); await context.close();
  });

  test('31. v mesiaci sa neposunie na 28. natrvalo a zmeskane terminy sa preskocia', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    const n = await p.evaluate(() => { const f = TMSDocs.nextDue; return [f('Každý mesiac', '2026-01-31', '2026-01-31'), f('Každý mesiac', '2026-01-31', '2026-02-28'), f('Každý deň', '2026-01-01', '2026-03-10'), f('Pracovné dni', '2026-01-02', '2026-01-02'), f('Každé 2 týždne', '2026-01-05', '2026-01-20'), f('Každý rok', '2024-02-29', '2024-02-29')]; });
    expect(n).toEqual(['2026-02-28', '2026-03-31', '2026-03-11', '2026-01-05', '2026-02-02', '2025-02-28']);
    await context.close();
  });

  test('navyk s frekvenciou: seria, najlepsia seria a uspesnost', async ({ browser }) => {
    const { page: p, context } = await open(browser, 'hub.html');
    const r = await p.evaluate(() => { const V = TMSPrehlad, a = V.u.addDays, t = V.u.today(), wk = V.u.mondayOf(t), d = [];
      for (let i = 1; i <= 21; i++) { const x = a(t, -i), w = new Date(x + 'T12:00').getDay(); if (w > 0 && w < 6) d.push(x); }
      const denny = V.habit({ freq: 'Pracovné dni', log: d }), tyz = V.habit({ freq: '2× za týždeň', log: [a(wk, -7), a(wk, -5), a(wk, -14), a(wk, -13), a(wk, -21)] }), stary = V.habit({ log: [a(t, -1), a(t, -2), a(t, -10), a(t, -11), a(t, -12)] });
      return { denny: denny.streak, dni: d.length, tyz: tyz.streak, unit: tyz.unit, stary: [stary.streak, stary.best] }; });
    expect(r.denny).toBe(r.dni); expect(r.tyz).toBe(2); expect(r.unit).toMatch(/týžd/); expect(r.stary).toEqual([2, 3]);
    await context.close();
  });
});

test.describe('vykaz, stitky, subory a hladanie', () => {
  test('vykaz hodin do PDF po dnoch so suctom', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'elsys.html');
    await p.evaluate(() => { window.klimaTMS = { savePdf: async o => { window.__pdf = o; return { ok: true }; } }; });
    await p.click('#tabs [data-t=reports]'); await p.click('#view [data-do=rrange][data-v=month]'); await p.click('#view [data-do=rpdf]');
    const o = await p.evaluate(() => window.__pdf); expect(o.html).toContain('Výkaz hodín'); expect(o.html).toContain('zapojenie'); expect(o.html).toContain('3:18');
    expect(errors).toEqual([]); await context.close();
  });

  test('stitky na vydavku: filter, hladanie #stitok a doklad pri transakcii', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'rozpocet.html');
    await p.click('#tabs [data-t=tx]'); await p.locator('#view .item', { hasText: 'Benzín' }).click();
    await p.fill('#f_tags', 'auto, faktúra'); await p.setInputFiles('#finp', { name: 'doklad.png', mimeType: 'image/png', buffer: PNG }); await expect(p.locator('#fl img')).toBeVisible(); await p.click('#msave');
    const d = (await docs(p, 'rozpocet', 'tx')).find(x => x.title === 'Benzín'); expect(d.files.length).toBe(1); expect(d.files[0].data).toBeUndefined();
    await expect(p.locator('#view .item', { hasText: 'Benzín' })).toContainText('#auto');
    await p.locator('#view .item', { hasText: 'Benzín' }).locator('.thumbs img').click(); await expect(p.locator('#lb img')).toHaveAttribute('src', /^blob:/); await p.click('#lb');
    await p.selectOption('#view [data-flt="tx.tag"]', 'auto'); await expect(p.locator('#view .list .item')).toHaveCount(1);
    await p.click('#tsrch'); await p.fill('#gsin', '#faktura'); await expect(p.locator('#gsres .r', { hasText: 'Benzín' })).toBeVisible();
    await p.fill('#gsin', 'doklad.jpg'); await expect(p.locator('#gsres .r', { hasText: 'Benzín' })).toBeVisible();
    expect(errors).toEqual([]); await context.close();
  });

  test('stitky aj v Stavbe a export vsetkeho do jedneho suboru vratane fotiek', async ({ browser }) => {
    const { page: p, context, errors } = await open(browser, 'stavba.html');
    await p.click('#tabs [data-t=expenses]'); await p.locator('#view .list .item', { hasText: 'Betón' }).click();
    await p.fill('#f_tags', 'zaklady'); await p.setInputFiles('#finp', { name: 'f.png', mimeType: 'image/png', buffer: PNG }); await expect(p.locator('#fl img')).toBeVisible(); await p.click('#msave');
    await expect(p.locator('#view .list .item', { hasText: 'Betón' })).toContainText('#zaklady');
    await p.click('#bui'); const [f] = await Promise.all([p.waitForEvent('download'), p.click('#bk')]);
    const o = JSON.parse(fs.readFileSync(await f.path(), 'utf8')); expect(Object.keys(o.files).length).toBe(1); expect(Object.values(o.files)[0].url).toMatch(/^data:image\/jpeg/);
    for (const k of ['stavba.docs', 'elsys.docs', 'rozpocet.docs', 'sukromny.docs', 'tms.events']) expect(o.data[k]).toBeTruthy();
    expect(Object.keys(o.data).some(k => /auth|sess/.test(k))).toBe(false);
    expect(errors).toEqual([]); await context.close();
  });
});
