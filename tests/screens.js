// Pomocný skript: node tests/screens.js <priečinok>  -> screenshoty všetkých modulov (desktop, mobil, svetlý režim, hub, paleta, okno). Vzorové dáta, bez siete.
const { chromium } = require('@playwright/test');
const { open, goTab } = require('./helpers');
const fs = require('fs'), path = require('path');

(async () => {
  const out = process.argv[2] || 'screenshots';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), errors = [];
  const mods = { sukromny: '1-sukromny', elsys: '3-elsys', stavba: '4-stavba', calendar: '5-kalendar', rozpocet: '6-rozpocet', prehlad: '7-prehlad' };
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const uloha = async (pg, mode) => {
      const { page, context } = await open(b, pg + '.html', mode === 'mobil' ? mobile : {}, errors);
      const tabs = await page.$$eval('#tabs button', bs => bs.map(x => x.dataset.t));
      for (const t of tabs) {
        await goTab(page, t);
        await page.waitForTimeout(350);
        await page.screenshot({ path: path.join(out, mods[pg] + '-' + mode + '-' + t + '.png') });
      }
      await context.close();
  };
  const rad = Object.keys(mods).flatMap(pg => [[pg, 'desktop'], [pg, 'mobil']]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (rad.length) await uloha(...rad.shift()); }));
  // svetly rezim, paleta prikazov, okno, zbalene menu
  for (const [pg, tab] of [['sukromny', 'home'], ['elsys', 'timer'], ['stavba', 'home'], ['calendar', 'week'], ['rozpocet', 'home'], ['prehlad', 'goals']]) {
    const { page, context } = await open(b, pg + '.html', {}, errors);
    await page.evaluate(() => localStorage.setItem('tms.theme', 'light'));
    await page.reload(); await page.waitForTimeout(1500);
    await goTab(page, tab); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, mods[pg] + '-svetly-' + tab + '.png') });
    await context.close();
  }
  {
    const { page, context } = await open(b, 'elsys.html', {}, errors);
    await page.keyboard.press('Control+k'); await page.fill('#gsin', 'pridat'); await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, '3-elsys-paleta-prikazov.png') });
    await page.keyboard.press('Escape');
    await goTab(page, 'projects'); await page.click('.kc'); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, '3-elsys-okno-formular.png') });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+b'); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, '3-elsys-zbalene-menu.png') });
    await context.close();
  }
  {
    const { page, context } = await open(b, 'elsys.html', mobile, errors);
    await page.click('#tnav'); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, '3-elsys-mobil-zasuvka-menu.png') });
    await context.close();
  }
  for (const [name, opts] of [['hub-desktop', {}], ['hub-mobil', mobile]]) {
    const { page, context } = await open(b, 'hub.html', opts, errors);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, name + '.png') });
    await context.close();
  }
  // prihlasenie, Dnes, rychle pridanie, Klima Office (vymyslene udaje, tests/server.js)
  const { server, device } = require('./server');
  for (const [mode, view] of [['desktop', { viewport: { width: 1280, height: 850 } }], ['mobil', mobile]]) {
    const d = await device(b, server(), 'snimky-' + mode, { klima: true, view }), snim = n => d.page.screenshot({ path: path.join(out, n + '-' + mode + '.png') });
    await d.open('hub.html'); await d.page.evaluate(() => { location.hash = 'dnes'; }); await d.page.waitForTimeout(700); await snim('hub-dnes');
    await d.page.evaluate(() => TMSRychlo.open()); await d.page.waitForTimeout(400); await snim('hub-rychle-pridanie');
    await d.open('klima-office.html'); await d.page.waitForTimeout(900);
    const n = await d.page.evaluate(() => document.querySelectorAll('#nav button, #nav a').length);
    for (let i = 0; i < n; i++) { const t = await d.page.evaluate(i => { const x = document.querySelectorAll('#nav button, #nav a')[i]; x.click(); return x.textContent.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-'); }, i); await d.page.waitForTimeout(350); await snim('2-klima-' + t); }
    await d.context.addInitScript(() => localStorage.removeItem('tms.auth.sess')); await d.page.evaluate(() => { localStorage.removeItem('tms.auth.sess'); localStorage.removeItem('tms.fx'); }); await d.open('login.html'); await d.page.waitForTimeout(2500); await snim('login');
    errors.push(...d.errors); await d.context.close();
  }
  console.log('hotovo:', fs.readdirSync(out).length, 'súborov | chyby:', errors.length ? errors : 'žiadne');
  await b.close();
})();
