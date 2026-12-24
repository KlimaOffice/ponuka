const { test, expect, _electron, chromium } = require('@playwright/test');
const FAKE_SESSION = () => { localStorage.setItem('tms.auth.cfg', '{}'); localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'a', refresh: 'r', exp: Date.now() + 36e5, email: 'test@example.com', uid: 'u1', remember: true })); localStorage.setItem('tms.auth.owner', 'u1'); };
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const root = path.join(__dirname, '..');
const appDir = path.join(root, 'dist', 'app');
const exe = path.join(root, 'dist', 'Klima Office-win32-x64', 'Klima Office.exe');
const { version } = require('../electron/package.json');
const today = () => new Date().toLocaleDateString('sv-SE');
const MODULES = ['sukromny', 'klima-office', 'elsys', 'stavba', 'calendar', 'rozpocet'];

function watchErrors(page, errors) {
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => { if (r.url().startsWith('file:')) errors.push('chyba subor: ' + r.url()); });
}

test('zostaveny balik ma rovnake web subory ako hlavny priecinok', () => {
  const files = fs.readdirSync(root).filter(f => /\.html$|^tms-.*\.(js|css)$/.test(f));
  expect(files.length).toBe(30);
  for (const f of files) expect(fs.readFileSync(path.join(appDir, f)).equals(fs.readFileSync(path.join(root, f))), f).toBe(true);
});

/* zdrojova appka aj zabaleny .exe; vzdy s docasnym profilom, aby sa nedotkli skutocnych dat */
for (const packaged of [false, true]) {
  test.describe(packaged ? 'zabaleny exe' : 'electron', () => {
    let app, page, tmp;
    const errors = [];

    test.beforeAll(async () => {
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-test-'));
      const profile = path.join(tmp, 'profile');
      fs.mkdirSync(profile);
      // autostartSet: zabaleny exe nesmie prepisat autostart; priecinky: zalohy nesmu ist do skutocnych Dokumentov
      fs.writeFileSync(path.join(profile, 'tms.json'), JSON.stringify({ autostartSet: true, lastPlanDate: today() }));
      fs.writeFileSync(path.join(profile, 'backup.json'), JSON.stringify({ dir: path.join(tmp, 'zalohy'), photoDir: path.join(tmp, 'fotky'), tmsDir: path.join(tmp, 'tms-zalohy') }));
      const env = { ...process.env, APPDATA: path.join(tmp, 'appdata') }; // odkaz v ponuke Start
      delete env.ELECTRON_RUN_AS_NODE;
      app = await _electron.launch({
        executablePath: packaged ? exe : require('electron'),
        args: [...(packaged ? [] : [appDir]), '--user-data-dir=' + profile], env
      });
      page = await app.firstWindow();
      watchErrors(page, errors);
      expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(profile);
      await page.waitForURL(/login\.html/, { timeout: 15000 }); // bez prihlasenia sa hub presmeruje na prihlasenie
      await page.waitForLoadState('load');
      await page.evaluate("(" + FAKE_SESSION.toString() + ")()");
      await page.goto(new URL('hub.html', page.url()).href);
    });
    test.afterAll(async () => {
      if (app) await app.close();
      fs.rmSync(tmp, { recursive: true, force: true });
    });
    test.beforeEach(() => { errors.length = 0; });

    test('preload API a nastavenia', async () => {
      const r = await page.evaluate(async () => ({
        apis: ['klimaMail', 'klimaBackup', 'klimaPhotos', 'klimaCal', 'klimaMap', 'klimaShop', 'klimaTMS'].filter(n => !window[n]),
        state: await klimaTMS.state(), backup: await klimaBackup.getConfig(), mail: await klimaMail.getConfig()
      }));
      expect(r.apis).toEqual([]);
      expect(r.state.version).toBe(version);
      expect(r.backup.dir).toBe(path.join(tmp, 'zalohy'));
      expect(r.mail.hasPass).toBe(false);
      expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(packaged);
    });

    test('hub ma 6 modulov', async () => {
      await expect(page.locator('#ring .mc')).toHaveCount(6);
      await expect(page.locator('#dots button')).toHaveCount(6);
      expect(errors).toEqual([]);
    });

    test('zaloha, PDF a pripomienky idu cez Windows', async () => {
      const r = await page.evaluate(() => klimaTMS.saveBackup({ name: 'tms-denna-2026-01-02.json', json: '{"app":"tms"}' }));
      expect(r.ok).toBe(true); expect(r.file.startsWith(tmp)).toBe(true); expect(fs.readFileSync(r.file, 'utf8')).toBe('{"app":"tms"}');
      expect((await page.evaluate(() => klimaTMS.saveBackup({ name: '../zle.exe', json: 'x' }))).ok).toBe(false);
      const pdf = path.join(tmp, 'skuska.pdf'); await app.evaluate(({ dialog, shell }, f) => { shell.openPath = async () => ''; /* neotvarat PDF na obrazovke */ dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); }, pdf);
      expect((await page.evaluate(() => klimaTMS.savePdf({ name: 'skuska.pdf', html: '<h1>Výkaz</h1>' }))).ok).toBe(true); expect(fs.readFileSync(pdf).subarray(0, 5).toString()).toBe('%PDF-');
      expect(await page.evaluate(() => klimaTMS.setReminders([{ id: 'x', at: Date.now() + 864e5, title: 'a', body: 'b' }]))).toBe(1);
    });

    test('3D modely v ponuke Klima Office sa nacitaju z disku a idu do PDF', async () => {
      await page.goto(new URL('klima-office.html#nova-klimatizacia', page.url()).href);
      await page.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
      const o = await page.evaluate(async () => { await m3Prep(); return { three: !!window.THREE, img: Object.entries(m3.img).map(([t, x]) => t + ' ' + x.slice(0, 15)), v: /<div class="m3">/.test(buildOfferHtml()) }; });
      expect(o).toEqual({ three: true, img: ['nastenna data:image/jpeg'], v: true });
      expect(errors).toEqual([]);
    });

    MODULES.forEach((name, i) => {
      test(`modul ${i + 1} ${name} sa otvori z hubu`, async () => {
        await page.goto(new URL('hub.html', page.url()).href);
        await page.keyboard.press(String(i + 1));
        await page.keyboard.press('Enter');
        await page.waitForURL(u => u.pathname.endsWith(`/${name}.html`));
        await page.waitForLoadState('load');
        await page.waitForTimeout(1500);
        expect((await page.locator('body').innerText()).length).toBeGreaterThan(50);
        expect(errors).toEqual([]);
      });
    });
  });
}

test.describe('hub v prehliadaci', () => {
  let browser;
  test.beforeAll(async () => { browser = await chromium.launch(); });
  test.afterAll(async () => { await browser.close(); });

  async function open(options) {
    const context = await browser.newContext(options);
    await context.addInitScript(d => sessionStorage.setItem('tms.dismiss', d), today()); // bez okna Ranny plan
    await context.addInitScript(FAKE_SESSION);
    const page = await context.newPage();
    const errors = [];
    watchErrors(page, errors);
    await page.goto(pathToFileURL(path.join(root, 'hub.html')).href);
    return { context, page, errors };
  }

  test('mobil: swipe meni modul a nic nepretieka', async () => {
    const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const cdp = await context.newCDPSession(page);
    const box = await page.locator('#scene').boundingBox();
    const y = box.y + box.height / 2, before = await page.evaluate(() => __tms.cur);
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] });
    await touch('touchStart', 300); await touch('touchMove', 200); await touch('touchMove', 90); await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => __tms.cur)).toBe((before + 1) % 6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(page.locator('#today')).toBeHidden();
    expect(errors).toEqual([]);
    await context.close();
  });

  test('ranny plan: rucne zadanie rozpozna moduly 1 az 6', async () => {
    const { context, page, errors } = await open({ viewport: { width: 1600, height: 1000 } });
    await page.click('#bdnes'); await page.click('#dnes [data-do=plan]');
    await page.fill('#mt', [1, 2, 3, 4, 5, 6].map(n => `${n}: uloha ${n}`).join('\n'));
    await page.click('#msave');
    const items = await page.evaluate(d => TMS.plan.get(d).items, today());
    expect(items.map(t => [t.module, t.title])).toEqual([1, 2, 3, 4, 5, 6].map(n => [n, `uloha ${n}`]));
    expect(errors).toEqual([]);
    await context.close();
  });

  test('desktop: mobilne ulahcenia sa neuplatnia', async () => {
    const { context, page, errors } = await open({ viewport: { width: 1600, height: 1000 } });
    await expect(page.locator('#today')).toBeVisible();
    await expect(page.locator('#clock')).toBeVisible();
    await expect(page.locator('header h1')).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#bg i')).filter)).not.toBe('none');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.mc[data-pos=back]')).filter)).not.toBe('none');
    expect(errors).toEqual([]);
    await context.close();
  });
});
