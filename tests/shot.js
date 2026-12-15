// Pomocný skript: node tests/shot.js <stránka> <priečinok> [mobil]  -> uloží screenshoty všetkých záložok (vzorové dáta, bez siete)
const { chromium } = require('@playwright/test');
const { open } = require('./helpers');
const fs = require('fs'), path = require('path');
(async () => {
  const [pg, out, mob] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), errors = [];
  const { page } = await open(b, pg, mob ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {}, errors);
  const tabs = await page.$$eval('#tabs button', bs => bs.map(x => x.dataset.t));
  for (const t of tabs) {
    await page.click('#tabs button[data-t="' + t + '"]'); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, pg.replace('.html', '') + (mob ? '-m-' : '-') + t + '.png') });
  }
  console.log('záložky:', tabs.join(','), '| chyby:', errors.length ? errors : 'žiadne');
  await b.close();
})();
