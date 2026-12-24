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
