// Android obal: stranky z android-app/www s napodobenym Capacitorom (vymyslene udaje, bez siete). Skutocne APK sa skusa v emulatore.
const { test, expect } = require('@playwright/test');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process'), { pathToFileURL } = require('url');
const { open, root, day } = require('./helpers');
const www = path.join(require('os').tmpdir(), 'tms-www-' + process.pid), url = p => { const [f, q] = p.split('?'); return pathToFileURL(path.join(www, f)).href + (q ? '?' + q : ''); };
test.beforeAll(() => { execFileSync(process.execPath, [path.join(root, 'android-app', 'build-android.js'), 'www'], { env: Object.assign({}, process.env, { TMS_WWW: www }) }); });
test.afterAll(() => { fs.rmSync(www, { recursive: true, force: true }); });

async function phone(browser, o) {
  const calls = [], a = await open(browser, 'login.html', Object.assign({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, o));
  await a.context.exposeFunction('__zapis', (n, x) => { calls.push([n, x]); });
  await a.context.addInitScript(() => {
    const L = {}, z = (n, r) => x => window.__zapis(n, x && JSON.parse(JSON.stringify(x))).then(() => typeof r === 'function' ? r(x) : r), pend = () => JSON.parse(localStorage.getItem('test.pend') || '[]');
    window.Capacitor = { Plugins: {
      Tms: { save: z('save', x => ({ uri: 'content://x/1', name: x.name })), open: z('open'), share: z('share'), print: z('print'), settings: z('settings') },
      App: { minimizeApp: z('minimize'), addListener: (n, f) => { L[n] = f; } }, SystemBars: { setStyle: z('style') },
      LocalNotifications: { checkPermissions: async () => ({ display: localStorage.getItem('test.perm') || 'prompt' }), requestPermissions: z('ask', () => { localStorage.setItem('test.perm', 'granted'); return { display: 'granted' }; }), createChannel: z('channel'), checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }), getPending: async () => ({ notifications: pend().map(id => ({ id })) }), cancel: z('cancel', () => localStorage.setItem('test.pend', '[]')), schedule: z('schedule', x => localStorage.setItem('test.pend', JSON.stringify(x.notifications.map(n => n.id)))), addListener: (n, f) => { L[n] = f; } }
    } };
    window.__L = L;
  });
  a.calls = calls; a.go = async p => { await a.page.goto(url(p)); await a.page.waitForTimeout(400); }; a.of = n => calls.filter(c => c[0] === n).map(c => c[1]);
  a.back = () => a.page.evaluate(() => { window.__L.backButton({ canGoBack: true }); });
  return a;
}

for (const [n, w, h] of [['telefon', 390, 844], ['tablet na vysku', 800, 1280], ['tablet na sirku', 1280, 800]])
  test('vsetky stranky sa otvoria bez chyb a presahu: ' + n, async ({ browser }) => {
    const a = await phone(browser, { viewport: { width: w, height: h } });
    for (const p of ['index.html', 'hub.html', 'sukromny.html', 'app.html?hub=1', 'elsys.html', 'stavba.html', 'calendar.html', 'rozpocet.html', 'prehlad.html']) {
      await a.go(p); const x = await a.page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, !!window.TMSNative, document.body.innerText.trim().length]);
      expect(x[0], p).toBeLessThanOrEqual(0); expect(x[1], p).toBe(true); expect(x[2], p).toBeGreaterThan(40);
    }
    expect(a.errors).toEqual([]); await a.context.close();
  });

test('tlacidlo Spat zavrie okno, menu a modul, v hube appku odlozi', async ({ browser }) => {
  const a = await phone(browser), p = a.page;
  await a.go('elsys.html?hub=1&open=tasks'); await p.click('#tnav'); await expect(p.locator('body')).toHaveClass(/navopen/); await a.back(); await expect(p.locator('body')).not.toHaveClass(/navopen/);
  await p.click('#tadd'); await expect(p.locator('#modal')).toHaveClass(/show/); await a.back(); await expect(p.locator('#modal')).not.toHaveClass(/show/); expect(p.url()).toContain('elsys.html');
  await a.back(); await p.waitForURL(/hub\.html/); await p.waitForTimeout(1500);
  await p.click('#badd'); await expect(p.locator('#rychlo')).toBeVisible(); await a.back(); await expect(p.locator('#rychlo')).toHaveCount(0);
  await p.click('#bdnes'); await expect(p.locator('#dnes')).toBeVisible(); await a.back(); await expect(p.locator('#dnes')).toBeHidden(); expect(a.of('minimize').length).toBe(0);
  await a.back(); await expect.poll(() => a.of('minimize').length).toBe(1);
  await a.go('app.html?hub=1'); await p.evaluate(() => { location.hash = '#sklad'; }); await p.waitForTimeout(300); await a.back(); await expect.poll(() => p.url()).not.toContain('#sklad'); expect(p.url()).toContain('app.html');
  await a.back(); await p.waitForURL(/hub\.html/); await a.context.close();
});

test('stiahnutie ide do Stiahnute/TMS a tlac cez system', async ({ browser }) => {
  const a = await phone(browser), p = a.page;
  await a.go('elsys.html?hub=1&open=reports'); await p.locator('#view [data-do=rexport]').first().click();
  await expect.poll(() => a.of('save').length).toBe(1); const s = a.of('save')[0]; expect(s.name).toMatch(/^elsys-cas-.*\.csv$/); expect(s.mime).toBe('text/csv'); expect(Buffer.from(s.data, 'base64').toString('utf8')).toContain('zapojenie');
  await expect(p.locator('#tmsn')).toContainText('Stiahnuté'); await p.click('#tmsn button:has-text("Zdieľať")'); await expect.poll(() => a.of('share').length).toBe(1);
  await p.locator('#view [data-do=rpdf]').first().click(); await expect.poll(() => a.of('print').length).toBe(1); expect(a.of('print')[0].html).toContain('Výkaz hodín');
  await p.evaluate(() => { const w = window.open('', '_blank'); w.document.write('<b>objednavka</b>'); w.document.close(); w.print(); }); await expect.poll(() => a.of('print').length).toBe(2); expect(a.of('print')[1].html).toBe('<b>objednavka</b>');
  await a.context.close();
});

test('pripomienky sa naplanuju raz, prekrocena obalka pride raz, povolenie sa pyta raz', async ({ browser }) => {
  const a = await phone(browser), p = a.page;
  await a.go('hub.html'); await expect.poll(() => a.of('schedule').length).toBe(1);
  const n = a.of('schedule')[0].notifications; expect(a.of('ask').length).toBe(1); expect(n.some(x => /obálka Jedlo/i.test(x.title))).toBe(true); expect(new Set(n.map(x => x.id)).size).toBe(n.length);
  expect(n.every(x => Number.isInteger(x.id) && Math.abs(x.id) < 2 ** 31 && x.channelId === 'pripomienky' && x.schedule.allowWhileIdle)).toBe(true);
  await p.waitForTimeout(1800); await a.go('hub.html'); await p.waitForTimeout(1500);
  expect(a.of('schedule').slice(1).some(s => s.notifications.some(x => /obálka Jedlo/i.test(x.title)))).toBe(false); const k = a.of('schedule').length;
  await p.evaluate(d => { TMS.events.add({ module: 1, title: 'Nová schôdzka', starts_at: d + 'T09:00:00', remind_min: 15 }); }, day(2));
  await expect.poll(() => a.of('schedule').length).toBeGreaterThan(k); expect(a.of('schedule').pop().notifications.some(x => /Nová schôdzka/.test(x.title))).toBe(true); expect(a.of('ask').length).toBe(1);
  await p.evaluate(() => { window.__L.localNotificationActionPerformed({ notification: { extra: { url: 'hub.html#dnes' } } }); }); await expect(p.locator('#dnes')).toBeVisible();
  await a.context.close();
});

test('denna zaloha sa ulozi do suboru a obnova hesla vedie na web', async ({ browser }) => {
  const a = await phone(browser), p = a.page; await a.go('hub.html');
  await p.evaluate(async () => { localStorage.removeItem('tms.autobk'); await TMSSync.daily(); });
  await expect.poll(() => a.of('save').filter(s => s.backup).length).toBeGreaterThan(0); const s = a.of('save').find(x => x.backup); expect(s.name).toMatch(/^tms-denna-\d{4}-\d\d-\d\d\.json$/); expect(JSON.parse(s.text).app).toBe('tms');
  expect(await p.evaluate(() => TMSAuth.redirectUrl())).not.toContain('localhost'); expect(await p.evaluate(() => TMSAuth.redirectUrl())).not.toContain('file:');
  await a.context.close();
});
