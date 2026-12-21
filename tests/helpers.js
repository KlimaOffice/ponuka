// Spolocne pomocky testov modulov: cisty profil prehliadaca, vzorove data, ziadna siet.
const path = require('path');
const { pathToFileURL } = require('url');

const root = path.join(__dirname, '..');
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const rows = (col, list) => list.map((data, i) => ({ col, id: data.id || col + i, data: Object.assign({ id: col + i }, data), deleted: false, updated_at: new Date().toISOString() }));

function seed() {
  const ev = (id, title, d, h, extra) => Object.assign({ id, module: 1, title, notes: '', place: '', all_day: false, remind_min: null, done: false, source: 'manual', source_id: null, deleted: false, updated_at: new Date().toISOString(), starts_at: new Date(day(d) + 'T' + h + ':00').toISOString(), ends_at: new Date(+new Date(day(d) + 'T' + h + ':00') + 3600000).toISOString() }, extra || {});
  return {
    'sukromny.docs': [
      ...rows('tasks', [{ title: 'Zavolať mame', progress: 0, due: day(-1) }, { title: 'Kúpiť darček', progress: 50, due: day(3) }]),
      ...rows('habits', [{ name: 'Beh', log: [day(-1), day(-2)] }, { name: 'Čítanie', log: [day(0)] }]),
      ...rows('daily', [{ date: day(-2), mood: 4, energy: 3, sleep: 7 }, { date: day(-1), mood: 3, energy: 2, sleep: 6 }]),
      ...rows('health', [{ date: day(-3), kind: 'Váha', weight: 82 }, { date: day(-1), kind: 'Tréning', mins: 45, value: 'beh 5 km' }, { date: day(-10), kind: 'Váha', weight: 83 }]),
      ...rows('goals', [{ title: 'Polmaratón', progress: 30, date: day(60) }]),
      ...rows('family', [{ title: 'Narodeniny otca', date: day(0), yearly: true }]),
      ...rows('lists', [{ name: 'Nákup', kind: 'Nákup', items: [{ t: 'mlieko', done: false }, { t: 'chlieb', done: true }] }]),
      ...rows('notes', [{ title: 'Nápad', date: day(0), note: 'text poznámky' }])
    ],
    'elsys.docs': [
      ...rows('projects', [{ id: 'p1', name: 'Rozvádzač A', status: 'Rozpracovaný', progress: 40, deadline: day(10), value: 1200 }, { id: 'p2', name: 'FVE Trnava', status: 'Nový', progress: 0 }]),
      ...rows('tasks', [{ title: 'Schéma', progress: 0, due: day(-2), project: 'p1' }]),
      ...rows('time', [{ date: day(0), hours: 1.1, project: 'p1', note: 'zapojenie' }, { date: day(0), hours: 2.2, project: 'p2' }, { date: day(-35), hours: 8, project: 'p1' }]),
      ...rows('expenses', [{ title: 'Káble', amount: 120.5, date: day(0), category: 'Materiál', project: 'p1' }]),
      ...rows('meetings', [{ title: 'Porada', date: day(1), time: '09:00' }])
    ],
    'rozpocet.docs': [
      ...rows('settings', [{ id: 'main', salary: 1600, payDay: 10, klimaOn: 0, klimaShare: 100, stavbaOn: 1, salaryFrom: '2026-01' }]),
      ...rows('tx', [{ title: 'Potraviny', amount: 260, date: day(0), type: 'Výdavok', category: 'Jedlo' }, { title: 'Benzín', amount: 70, date: day(-1), type: 'Výdavok', category: 'Doprava' }, { title: 'Potraviny minule', amount: 200, date: day(-32), type: 'Výdavok', category: 'Jedlo' }]),
      ...rows('recurring', [{ name: 'Nájom', amount: 500, type: 'Výdavok', category: 'Bývanie', freq: 'Mesačne', day: 28, start: '2026-01-01' }, { name: 'Staré predplatné', amount: 999, type: 'Výdavok', category: 'Predplatné', freq: 'Mesačne', day: 28, start: '2025-01-01', end: '2025-06-01' }]),
      ...rows('envelopes', [{ category: 'Jedlo', limit: 200 }, { category: 'Doprava', limit: 150 }]),
      ...rows('savings', [{ name: 'Rezerva', target: 3000, saved: 500, deadline: day(200) }])
    ],
    'stavba.docs': [
      ...rows('settings', [{ id: 'main', budget: 100000, reserve: 10, share: 50, partner: 'Jana' }]),
      ...rows('stages', [{ id: 's1', name: 'Základy', start: day(-30), end: day(5), budget: 15000, status: 'Prebieha', progress: 60 }]),
      ...rows('expenses', [{ title: 'Betón', amount: 4000, date: day(-5), category: 'Materiál', stage: 's1', paidBy: 'me', paid: true }, { title: 'Murári', amount: 2000, date: day(-35), category: 'Práca', stage: 's1', paidBy: 'partner', paid: true }, { title: 'Faktúra projekt', amount: 800, date: day(0), category: 'Projekt', paid: false, due: day(7), paidBy: 'me' }]),
      ...rows('tasks', [{ title: 'Objednať okná', progress: 0, due: day(2) }]),
      ...rows('contractors', [{ name: 'Novák', trade: 'elektrikár', phone: '0900', status: 'Oslovený' }])
    ],
    'tms.events': [
      ev('e1', 'Zubár', 0, '10:00'),
      ev('e2', 'Porada tímu', 1, '09:00', { module: 3 }),
      ev('rep-old', 'Týždenný tréning', -420, '18:00', { source_id: 'rep:weekly' })
    ]
  };
}

// web sa otvara z priecinka projektu, alebo zo zostaveneho (TMS_DIR)
const url = page => pathToFileURL(path.join(process.env.TMS_DIR || root, page)).href;

async function open(browser, page, options = {}, errors = []) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 1500, height: 950 }, locale: 'sk-SK' }, options));
  await context.route(/^https?:/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await context.addInitScript(([data, today]) => {
    if (localStorage.getItem('test.seeded')) return;
    for (const k in data) localStorage.setItem(k, JSON.stringify(data[k]));
    localStorage.setItem('tms.fx', 'off');
    localStorage.setItem('tms.lastBackup', String(Date.now()));
    // simulovane prihlasenie (testovaci pouzivatel, ziadny realny ucet)
    localStorage.setItem('tms.auth.cfg', '{}'); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'test-access', refresh: 'test-refresh', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'user-test-1', remember: true }));
    localStorage.setItem('tms.auth.owner', 'user-test-1');
    localStorage.setItem('test.seeded', '1');
    sessionStorage.setItem('tms.dismiss', today);
  }, [seed(), day(0)]);
  const p = await context.newPage();
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto(url(page));
  await p.waitForTimeout(500);
  return { context, page: p, errors };
}

async function goTab(page, t) {
  if (await page.locator('#tnav').isVisible()) await page.click('#tnav');
  await page.click('#tabs button[data-t=\"' + t + '\"]');
}

module.exports = { open, url, day, root, goTab };
