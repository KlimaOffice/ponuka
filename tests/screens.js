// Pomocný skript: node tests/screens.js <priečinok>  -> screenshoty všetkých modulov (desktop, mobil, svetlý režim, hub, paleta, okno). Vzorové dáta, bez siete.
const { chromium } = require('@playwright/test');
const { open, goTab } = require('./helpers');
const fs = require('fs'), path = require('path');

(async () => {
  const out = process.argv[2] || 'screenshots';
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), errors = [];
  const mods = { sukromny: '1-sukromny', elsys: '3-elsys', stavba: '4-stavba', calendar: '5-kalendar', rozpocet: '6-rozpocet' };
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  for (const pg of Object.keys(mods)) {
    for (const mode of ['desktop', 'mobil']) {
      const { page, context } = await open(b, pg + '.html', mode === 'mobil' ? mobile : {}, errors);
      const tabs = await page.$$eval('#tabs button', bs => bs.map(x => x.dataset.t));
      for (const t of tabs) {
        await goTab(page, t);
        await page.waitForTimeout(350);
        await page.screenshot({ path: path.join(out, mods[pg] + '-' + mode + '-' + t + '.png') });
      }
      await context.close();
    }
  }
  // svetly rezim, paleta prikazov, okno, zbalene menu
  for (const [pg, tab] of [['sukromny', 'home'], ['elsys', 'timer'], ['stavba', 'home'], ['calendar', 'week'], ['rozpocet', 'home']]) {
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
  console.log('hotovo:', fs.readdirSync(out).length, 'súborov | chyby:', errors.length ? errors : 'žiadne');
  await b.close();
})();
