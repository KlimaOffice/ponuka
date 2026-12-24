// AUX: údaje z katalógu, rozpoznanie modelu podľa kódu a názvu, 3D model v ponuke, tlač.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { open } = require('./helpers');
const { seed, go } = require('./klima-udaje');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'aux-models.json'), 'utf8'));
const MODELY = D.serie.flatMap(s => s.modely.map(m => ({ s, m, id: s.id + '-' + m.velkost })));

test.describe.configure({ mode: 'parallel' });
const start = async (browser, { width = 1280, height = 800, mobil = false } = {}) => {
  const errors = [], r = await open(browser, 'klima-office.html', { viewport: { width, height }, hasTouch: mobil, isMobile: mobil, locale: 'sk-SK' }, errors);
  await r.page.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
  await r.page.evaluate('(' + seed + ')()');
  return { ...r, errors, js: k => r.page.evaluate('(()=>{' + k + '})()') };
};
const PONUKA = go('nova', "S.tab='ponuka'");
const hotovo = page => expect(page.locator('#m3-box[data-stav=ok] canvas')).toBeVisible({ timeout: 20000 });

test('údaje v appke sú rovnaké ako v aux-models.json', () => {
  const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', 'tms-aux-data.js'), 'utf8'))(w);
  expect(w.AUX_MODELS, 'spusti node aux-data.js').toEqual(D);
  for (const { s, m } of MODELY) { expect(m.rozmery.length, s.id).toBe(3); if (m.vonkajsia) expect(D.vonkajsie.map(v => v.id)).toContain(m.vonkajsia); }
});

test('každý kód z katalógu nájde svoj model, v každom bežnom zápise', async ({ browser }) => {
  const r = await start(browser);
  const zle = await r.page.evaluate(l => {
    const zle = [];
    for (const { id, kod, rad, vonk } of l) {
      const holy = kod.replace(/\/I$/, ''), multi = rad === 'multi' ? ' multi vnútorná jednotka' : '';
      for (const n of [kod, holy, kod.toLowerCase(), holy.replace(/-/g, ' '), holy.replace(/^AUX-/, 'AUX'), 'Klimatizácia ' + holy + ' biela', holy + ' s montážou']) {
        const a = TMSAux.urci(n + multi), k = a && a.vnut.join();
        if (k !== id) zle.push([n + multi, id, k]); else if (a.von !== (multi ? '' : /\/I$/i.test(n) ? '' : vonk || '')) zle.push([n + multi, 'von ' + vonk, a.von]);
      }
    }
    return zle;
  }, MODELY.flatMap(({ s, m, id }) => m.kody.map(kod => ({ id, kod, rad: s.rad, vonk: m.vonkajsia }))));
  expect(zle).toEqual([]);
  await r.context.close();
});

test('skutočné názvy a voľné zápisy; čo nie je isté, sa neháda', async ({ browser }) => {
  const r = await start(browser);
  const T = [
    // e-shop
    ['AUX CM-Smart Premium Voice 3,5 kW bezprievanový split ovládaný hlasom | AUX-12CM', 'aux:CM-12+*V705'], ['AUX Q-Smart Premium 2,1 kW vnútorná multi-split jednotka | AUX-07QP-M/I', 'aux:QP-07'],
    ['C-PRO 2,7 kW A+++ Bezprievanová nástenná split klimatizácia AUX-09CPRO', 'aux:CPRO-09+*V705'], ['C-Smart Premium Crystal 5,3 kW Bezprievanová vnútorná jednotka AUX-18CCW/I_(UV) do MULTI', 'aux:CCW-M-18'],
    ['C-Smart Premium Crystal A+++ 5,5 kW bezprievanová split klimatizácia AUX-18CCW', 'aux:CCW-18+*V785B'], ['C-Smart PREMIUM ONYX - MULTI 3,5 kW AUX-12CCB/I (UV) Bezprievanová vnútorná jednotka', 'aux:CCB-M-12'],
    ['C-Smart Premium Onyx A+++ 3,5 kW Bezprievanová split klimatizácia AUX-12CCB', 'aux:CCB-12+*V708'], ['C-Smart Premium White A+++ 5,4 kW Bezprievanová split klimatizácia AUX-18CA', 'aux:CA-18+*V785B'],
    ['Nástenná bezprievanová klimatizácia AUX C-Smart White 5,4 kW A++ AUX-18CA Split', 'aux:CAA-18+*V785B'], ['Nástenná klimatizácia AUX C-Smart 2,7kW AUX-09CAA/A++ - SPLIT', 'aux:CAA-09+*V708'],
    ['Vnútorná jednotka C-Smart 5,27 kW Wind Fine AUX-18CA/I_(UV) MULTI', 'aux:CA-M-18'], ['Klimatizácia AUX Freedom Plus 24FH/I – 6,5 kW - vnútorná jednotka multi', 'aux:FH-24'],
    ['Klimatizácia AUX J Smart ART 09 - 2,6 kW split', 'aux:JP-09+*V710'], ['Klimatizácia AUX J Smart ART 18JP - 5,4 kW split', 'aux:JP-18+*V785C'], ['Klimatizácia AUX Q-Smart Premium Grey 09QB 2,7 kW - split', 'aux:QB-09+*V710'],
    ['Nástenná klimatizácia AUX Q Smart Plus  2,7 kW 09QC – split', 'aux:QC-09+*V708P'], ['Limitovaná AKCIA 18 x AUX Q-Smart Plus 3,5kW split', 'aux:QC-12+*V708P'], ['Q-Smart Eco 7,2kW AUX-24QG - Nástenná klimatizácia split', 'aux:QG-24+*V823P'],
    ['4-smerná stropná/kazetová klimatizácia 2,5 kW AUX-C-09CAC - vnútorná jednotka (multi)', 'aux:C-09'], ['4-smerná stropná/kazetová klimatizácia 3,6 kW AUX-M-C12 - vnútorná jednotka (multi)', 'aux:C-12'], ['AUX C-36CAC – 4-smerná kazetová klimatizácia 10,6 kW – split, kompletná zostava', 'aux:CAC-36+*C36'],
    ['Podstropná / prípodlahová split klimatizácia 16 kW AUX C60 CAF | R32', 'aux:CAF-60+*C60'], ['Parapetná klimatizácia AUX Console 18 -  4,7 kW- AUX-18K -Split', 'aux:K-18+*C18'], ['Parapetná klimatizácia AUX Console 3,5 kW – AUX-K12 – kompletný split', 'aux:K-12+*C12'], ['Parapetná klimatizácia AUX Console 3,5 kW - AUX-M-K12 - vnútorná jednotka do multi', 'aux:K-M-12'],
    ['Klimatizácia AUX M2-14LCLH - multisplit', 'aux:*M2-14'], ['Klimatizácia AUX M5-42LCLH - multisplit', 'aux:*M5-42'],
    ['Bezprievanový SET AUX M Smart Multisplit 2 x 2,1 kW + M2-18 A+++', 'aux:MA-07+MA-07+*M2-18A'], ['Bezprievanový SET AUX M Smart Multisplit 2,7 kW + 2,1 kW A+++ M2-18', 'aux:MA-09+MA-07+*M2-18A'],
    // voľné zápisy
    ['AUX 12 Onyx', 'aux:CCB-12+*V708'], ['aux onyx 3.5kw', 'aux:CCB-12+*V708'], ['09QB', 'aux:QB-09+*V710'], ['9qb', 'aux:QB-09+*V710'], ['AUX-12CM', 'aux:CM-12+*V705'], ['aux 12 ccb', 'aux:CCB-12+*V708'], ['AUX-12CCB/I + AUX-12CCB/O', 'aux:CCB-12+*V708'], ['AUX-24CCB/O', 'aux:*V890'],
    ['AUX J-Smart 5,3 kW', 'aux:J2O-18+*V785C'], ['AUX J-Smart Art 24', 'aux:JP-24+*V900C'], ['C-Smart Premium White 7,3 kW', 'aux:CA-24+*V890'], ['AUX C-Smart White 12000 BTU', 'aux:CAA-12+*V708'], ['AUX kazeta 7 kW', 'aux:CAC-24+*C24'], ['AUX kanálová 10,5 kW', 'aux:CAD-36+*C36'], ['AUX M4-28 + 2x AUX-07FH/I + AUX-12FH/I', 'aux:FH-07+FH-07+FH-12+*M4-28'],
    ['2× Klimatizácia AUX-12CCB', 'aux:CCB-12+*V708'],
    // neisté: séria bez farby, bez veľkosti, mimo katalógu, protirečenie
    ['Klimatizácia AUX- C-Smart Premium 3,5 KW', '?CA-12,CCW-12,CCB-12'], ['AUX klimatizácia 3,5 kW', '?'], ['AUX Onyx', '?CCB-09,CCB-12,CCB-18,CCB-24'], ['Klimatizácia AUX Halo DeLuxe 09 Black 2,8 kW AUX-09HE - split', '?'], ['C-Smart LITE 3,5 kW Bezprievanová nástenná klimatizácia AUX-12CLA/I MULTI', '?'], ['AUX Onyx 24 2,7 kW', /^\?/], ['AUX-09CCB alebo AUX-12CCB', '?CCB-09,CCB-12'],
    // nie je to klimatizácia AUX
    ['Klimatizácia nástenná jednotka s vonkajšou jednotkou Daikin Perfera FTXM35R/RXM35R 3,5 kW biela', null], ['Midea Xtreme Save 12 3,5 kW', null], ['TCL Elite 09', null], ['Montáž klimatizácie AUX-12CCB', null], ['Káblový ovládač XK06 pre AUX-12CCB', null], ['Konzola pod vonkajšiu jednotku AUX', null], ['Tepelné čerpadlo AUX 8,4 kW split ACHP-H08/4R3HA-I', null], ['Prenosná klimatizácia (mobilná) AUX-AM-09', null], ['Izolácia 12 cm', null], ['Klimatizácia 3,5 kW', null], ['Kábel CYKY-J 3G2,5', null], ['', null],
  ];
  const vys = await r.page.evaluate(l => l.map(n => { const a = TMSAux.urci(n); return a && (a.istota ? TMSAux.kluc(a.vnut, a.von) : '?' + a.kand.join()); }), T.map(x => x[0]));
  T.forEach(([n, o], i) => o instanceof RegExp ? expect.soft(vys[i], n).toMatch(o) : expect.soft(vys[i], n).toBe(o));
  expect(await r.page.evaluate(() => TMSAux.urci('Vnútorná jednotka nástenná', 'AUX-12CCB/I').vnut), 'kód skladovej položky').toEqual(['CCB-M-12']);
  await r.context.close();
});

/* každý model z katalógu: ponuka s jeho kódom ukáže správnu jednotku, veľkosť aj farbu; výsledok ide do tabuľky v PRACA.md */
const CASTI = 4;
for (let c = 0; c < CASTI; c++) test('ponuka s každým modelom ukáže presne jeho jednotku, časť ' + (c + 1), async ({ browser }, info) => {
  test.setTimeout(120000);
  const r = await start(browser), l = MODELY.filter((_, i) => i % CASTI === c), tab = [];
  await r.js(PONUKA + ";Q.variants=[{id:'v-t',stockId:null,name:'AUX-12CCB',buy:0,sell:900}];renderView();document.querySelector('#m3-box').scrollIntoView({block:'center',behavior:'instant'})"); await hotovo(r.page);
  for (const { s, m, id } of l) {
    const nazov = 'Klimatizácia ' + m.kody[0] + (s.rad === 'multi' ? ' – vnútorná jednotka multi' : ' split'), kluc = 'aux:' + id + (m.vonkajsia ? '+*' + m.vonkajsia : '');
    await r.page.locator('#tbody tr.var input[data-vf=name]').fill(nazov);
    await r.page.waitForFunction(k => TMS3D.stav().typ === k, kluc, { timeout: 10000 }).catch(() => {});
    const v = await r.page.evaluate(async id => {
      const st = TMS3D.stav(), im = new Image(); im.src = await TMS3D.snimka('aux:' + id); await im.decode();
      const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(im.width * .42, im.height * .44, im.width * .12, im.height * .06).data; let j = 0; for (let i = 0; i < d.length; i += 4) j += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
      return { typ: st.typ, casti: st.casti, jas: Math.round(j / d.length * 4), popis: document.querySelector('#m3-typ').textContent, varovanie: !document.querySelector('#m3-warn').hidden };
    }, id);
    const cm = m.panel ? [m.panel[0], m.panel[1]] : m.rozmery, blizko = (a, b) => b.every((x, i) => Math.abs(a[i] - x) <= Math.max(6, x * .04)), farba = s.typ !== 'nastenna' ? s.farba : v.jas < 45 ? 'čierna' : v.jas < 185 ? 'sivá' : 'biela';
    expect.soft(v.typ, nazov).toBe(kluc); expect.soft(v.varovanie, nazov).toBe(false); expect.soft(v.popis, nazov).toContain(s.nazov.replace(/ \(multi\)$/, '') + ' ' + m.velkost);
    expect.soft(v.casti.map(x => x.id), nazov).toEqual([id, ...(m.vonkajsia ? ['*' + m.vonkajsia] : [])]);
    const okR = blizko(v.casti[0].mm, cm); expect.soft(okR, nazov + ' rozmery ' + v.casti[0].mm + ' / ' + cm).toBe(true);
    const o = D.vonkajsie.find(x => x.id === m.vonkajsia); if (o) expect.soft(blizko(v.casti[1].mm, o.rozmery), nazov + ' vonkajšia ' + v.casti[1].mm + ' / ' + o.rozmery).toBe(true);
    expect.soft(farba, nazov + ' jas ' + v.jas).toBe(s.farba);
    tab.push([s.nazov, m.kody.join(', '), s.farba, farba, v.casti[0].mm.slice(0, 2).join(' × '), o ? o.rozmery.join(' × ') : '–', v.typ === kluc && okR && farba === s.farba ? 'OK' : 'CHYBA', MODELY.findIndex(x => x.id === id)]);
  }
  if (process.env.AUX_TAB) fs.writeFileSync(path.join(process.env.AUX_TAB, 'tab' + c + '.json'), JSON.stringify(tab));
  expect(r.errors).toEqual([]);
  await r.context.close();
});

test('neistý model: upozornenie, výber zo zoznamu sa uloží a stará ponuka bez neho funguje', async ({ browser }) => {
  const r = await start(browser);
  await r.js(PONUKA + ";Q.lines['i-klima']={qty:1,pick:''};renderView();document.querySelector('#m3-box').scrollIntoView({block:'center',behavior:'instant'})"); await hotovo(r.page);
  const box = r.page.locator('#m3-box'), sel = r.page.locator('tr[data-id="i-klima"] select[data-f=m3]');
  await expect(box).toHaveAttribute('data-typ', 'nastenna'); await expect(r.page.locator('#m3-warn')).toBeVisible(); await expect(sel).toHaveClass(/neiste/);
  expect(await r.page.locator('#m3-pick optgroup').first().evaluate(g => [g.label, ...[...g.children].map(o => o.value)])).toEqual(['Pravdepodobné modely', 'aux:CA-12', 'aux:CCW-12', 'aux:CCB-12']);
  await r.page.selectOption('#m3-pick', 'aux:CCB-12');
  await expect(box).toHaveAttribute('data-typ', 'aux:CCB-12+*V708'); await expect(r.page.locator('#m3-warn')).toBeHidden(); await expect(sel).toHaveValue('aux:CCB-12');
  await r.page.evaluate(() => saveQuote(true));
  expect(await r.page.evaluate(() => S.quotes.find(q => q.id === Q.id).state.lines['i-klima'].m3)).toBe('aux:CCB-12');
  await r.page.evaluate(() => { const d = JSON.parse(JSON.stringify(S.quotes.find(q => q.id === Q.id))); Q = newQuote(); renderView(); cpEdit(d); });
  await expect(sel).toHaveValue('aux:CCB-12'); await expect(box).toHaveAttribute('data-typ', 'aux:CCB-12+*V708');
  await sel.selectOption(''); await expect(r.page.locator('#m3-warn')).toBeVisible(); expect(await r.page.evaluate(() => 'm3' in Q.lines['i-klima'])).toBe(false);
  // neznáma hodnota (napr. z novšej verzie) ponuku nepokazí
  await r.js("Q.lines['i-klima'].m3='aux:NIC-99';renderView()"); await expect(box).toHaveAttribute('data-typ', 'nastenna');
  expect(r.errors).toEqual([]); await r.context.close();
});

test('iné značky sa správajú ako doteraz a pri prepísaní názvu sa zoznam AUX objaví', async ({ browser }) => {
  const r = await start(browser);
  await r.js(PONUKA + ";Q.variants=[{id:'v-t',stockId:null,name:'Midea Xtreme Save 12, 3,5 kW',buy:0,sell:900}];renderView();document.querySelector('#m3-box').scrollIntoView({block:'center',behavior:'instant'})"); await hotovo(r.page);
  const sel = r.page.locator('#tbody tr.var select[data-vf=m3]');
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'nastenna'); await expect(r.page.locator('#m3-warn')).toBeHidden(); await expect(r.page.locator('#m3-pick')).toBeHidden();
  expect(await sel.locator('option').allTextContents()).toEqual(['3D model podľa názvu: nástenná', '3D model: nástenná', '3D model: bezprievanová', '3D model: konzolová (parapetná)', '3D model: kazetová 4-cestná', '3D model: podstropná', '3D model: vonkajšia jednotka', '3D model: multisplit', '3D model: mobilná', 'Bez 3D modelu']);
  await r.page.locator('#tbody tr.var input[data-vf=name]').fill('AUX-24JP');
  await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'aux:JP-24+*V900C'); expect(await sel.locator('optgroup').count()).toBeGreaterThan(20);
  expect(r.errors).toEqual([]); await r.context.close();
});

test('tlač a PDF ponuky: obrázok jednotky v správnej farbe s popisom série a rozmerov', async ({ browser }) => {
  const r = await start(browser);
  await r.js(PONUKA + ";Q.variants=[{id:'v1',stockId:null,name:'AUX-12CCB split',buy:0,sell:900},{id:'v2',stockId:null,name:'AUX-12CCW split',buy:0,sell:950}];renderView()");
  await r.page.evaluate(() => m3Prep()); const html = await r.page.evaluate(() => buildOfferHtml());
  const p = await r.context.newPage(); await p.setContent(html, { waitUntil: 'domcontentloaded' });
  await expect(p.locator('.m3 figcaption span')).toHaveText(['Ilustračný obrázok: AUX C-Smart Premium Onyx 12 (834 × 298 × 202 mm) s vonkajšou jednotkou', 'Ilustračný obrázok: AUX C-Smart Premium Crystal 12 (834 × 298 × 202 mm) s vonkajšou jednotkou']);
  const jas = await p.locator('.m3 img').evaluateAll(l => Promise.all(l.map(async i => { await i.decode(); const k = document.createElement('canvas'); k.width = i.naturalWidth; k.height = i.naturalHeight; const x = k.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(k.width * .22, k.height * .43, 30, 12).data; return Math.round(d.reduce((a, v, n) => n % 4 < 3 ? a + v : a, 0) / d.length * 4 / 3); })));
  expect(jas[0], 'Onyx je čierny').toBeLessThan(60); expect(jas[1], 'Crystal je biely').toBeGreaterThan(190);
  const pdf = (await p.pdf({ format: 'A4', printBackground: true })).toString('latin1'); expect((pdf.match(/\/Subtype\s*\/Image/g) || []).length).toBeGreaterThanOrEqual(2);
  expect(r.errors).toEqual([]); await r.context.close();
});

for (const [w, h] of [[390, 844], [844, 390], [320, 640]]) test('AUX v mobile ' + w + '×' + h + ': model sa dá otočiť a nič nepretečie', async ({ browser }) => {
  const r = await start(browser, { width: w, height: h, mobil: true });
  await r.js(PONUKA + ";Q.lines['i-klima']={qty:1,pick:''};renderView();document.querySelector('#m3-box').scrollIntoView({block:'center',behavior:'instant'})"); await hotovo(r.page);
  await expect(r.page.locator('#m3-warn')).toBeVisible(); await r.page.selectOption('#m3-pick', 'aux:JP-24'); await expect(r.page.locator('#m3-box')).toHaveAttribute('data-typ', 'aux:JP-24+*V900C');
  const zle = await r.page.evaluate(() => [Math.max(document.scrollingElement.scrollWidth, document.querySelector('#view').getBoundingClientRect().right) - innerWidth > 1 && 'šírka', ...[...document.querySelectorAll('#m3-box button,#m3-box select,#tbody select.m3s')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.height < 43.5 || b.right > innerWidth + 1); }).map(e => e.outerHTML.slice(0, 60))].filter(Boolean));
  expect(zle).toEqual([]);
  await r.page.waitForFunction(() => TMS3D.stav().typ === 'aux:JP-24+*V900C');
  expect(await r.page.locator('#m3-box canvas').evaluate(c => [c.style.touchAction, c.tabIndex, c.getAttribute('aria-label')]), 'ovládanie ostane aj po zmene modelu').toEqual(['pan-y', 0, '3D model: AUX J-Smart Art 24 (1151 × 329 × 245 mm) s vonkajšou jednotkou. Šípkami sa otáča.']);
  const a = await r.page.evaluate(() => TMS3D.stav().uhol); await r.page.locator('#m3-box canvas').press('ArrowRight'); expect(Math.abs(await r.page.evaluate(() => TMS3D.stav().uhol) - a)).toBeGreaterThan(.1);
  expect(r.errors).toEqual([]); await r.context.close();
});
