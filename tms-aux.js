/* Rozpoznanie klimatizácie AUX v texte položky: najprv podľa kódu (AUX-12CCB/I), potom podľa série a veľkosti.
   Údaje sú v aux-models.json. Čo sa nedá určiť s istotou, vráti len ako kandidátov, nikdy neháda. */
window.TMSAux = (function () {
'use strict';
const D = window.AUX_MODELS || { serie: [], vonkajsie: [] }, MOD = {}, VON = {}, KODY = [], VKODY = [];
const bez = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const S = {}; for (const s of D.serie) { S[s.id] = s; for (const m of s.modely) MOD[s.id + '-' + m.velkost] = { id: s.id + '-' + m.velkost, s, m }; }
for (const v of D.vonkajsie) VON[v.id] = v;

/* kód → výraz, ktorý znesie medzery, pomlčky a chýbajúcu nulu */
const cis = n => (+n < 10 ? '0?' : '') + +n, M = '[\\s-]*';
function vyraz(kod) {
  const c = kod.replace(/^AUX-/, '').replace(/\/I$/, ''); let x;
  if ((x = /^M-([A-Z])(\d+)$/.exec(c))) x = 'm' + M + x[1] + M + cis(x[2]);
  else if ((x = /^C-(\d+)([A-Z]+)$/.exec(c))) x = '(?:c' + M + ')?' + cis(x[1]) + M + x[2];
  else if ((x = /^(M\d)-(\d+)LCLH$/.exec(c))) x = x[1] + '[\\s/-]*' + x[2] + '(?:' + M + 'lclh)?';
  else if ((x = /^K(\d+)$/.exec(c))) x = 'k' + M + cis(x[1]);
  else { x = /^(\d+)(\w+)$/.exec(c); x = cis(x[1]) + (/^(CM|K)$/.test(x[2]) ? '-?' : M) + x[2].replace('J2O', 'J2[O0]'); } // „12 cm“ ani „18 k“ nie je kód
  return new RegExp('(?<![a-z0-9,.])' + x.toLowerCase() + '(?![a-z0-9])', 'g');
}
const pridaj = (kam, kod, id) => { const k = kam.find(x => x.kod === kod.replace(/\/I$/, '')); if (k) k.ids.push(id); else kam.push({ kod: kod.replace(/\/I$/, ''), re: vyraz(kod), ids: [id] }); };
for (const s of D.serie) for (const m of s.modely) for (const k of m.kody) pridaj(KODY, k, s.id + '-' + m.velkost);
for (const s of D.serie) for (const m of s.modely) for (const k of m.aliasy || []) pridaj(KODY, k, s.id + '-' + m.velkost);
for (const v of D.vonkajsie) for (const k of v.kody || []) pridaj(VKODY, k, v.id);

/* série, ktoré text menuje; text má namiesto pomlčiek medzery */
function menovane(s) {
  if (/\bc ?smart lite\b|\bhalo\b/.test(s)) return []; // v katalógu nie sú
  if (/\bcm ?smart|premium voice/.test(s)) return ['CM'];
  if (/\bc ?pro\b/.test(s)) return ['CPRO'];
  if (/crystal|\bccw ?smart/.test(s)) return ['CCW', 'CCW-M'];
  if (/\bonyx|\bccb ?smart/.test(s)) return ['CCB', 'CCB-M'];
  if (/\bc ?smart premium white/.test(s)) return ['CA', 'CA-M'];
  if (/\bc ?smart premium/.test(s)) return ['CA', 'CCW', 'CCB', 'CA-M', 'CCW-M', 'CCB-M']; // bez farby sa nedá určiť
  if (/\bc ?smart/.test(s)) return ['CAA', 'CA-M'];
  if (/\bm ?smart/.test(s)) return ['MA'];
  if (/\bj ?smart art/.test(s)) return ['JP', 'JB'];
  if (/\bj ?smart/.test(s)) return ['J2O', 'JO'];
  if (/\bq ?smart eco( a)? plus/.test(s)) return ['QC', 'QG'];
  if (/\bq ?smart eco/.test(s)) return ['QG'];
  if (/\bq ?smart plus/.test(s)) return ['QC'];
  if (/\bq ?smart (premium )?gr[ea]y/.test(s)) return ['QB', 'QB-M'];
  if (/\bq ?smart premium/.test(s)) return ['QP', 'QB'];
  if (/\bq ?smart/.test(s)) return ['QC', 'QG', 'QB', 'QP', 'QB-M'];
  if (/\bfreedom/.test(s)) return ['FH'];
  if (/kazet|cassette/.test(s)) return ['CAC', 'C'];
  if (/podstrop|pripodlah|pridlah/.test(s)) return ['CAF', 'F'];
  if (/kanal/.test(s)) return ['CAD', 'D'];
  if (/konzol|parapet|console/.test(s)) return ['K', 'K-M'];
  return [];
}
const model = (sid, v) => MOD[sid + '-' + v];
/* model série podľa čísla (12) a výkonu (3,5 kW); keď si odporujú, nič */
function podla(sid, n, kw) {
  const l = S[sid].modely, bliz = (m, t) => Math.abs(m.kw - kw) / m.kw <= t;
  if (n) { const m = l.find(m => +m.velkost === n); return m && (!kw || bliz(m, .15)) ? model(sid, m.velkost) : null; }
  if (!kw) return null; const m = l.slice().sort((a, b) => Math.abs(a.kw - kw) - Math.abs(b.kw - kw))[0]; return bliz(m, .12) ? model(sid, m.velkost) : null;
}
const CUDZIE = /\b(midea|tcl|daikin|samsung|lg|gree|mitsubishi|toshiba|panasonic|haier|hisense|fujitsu|bosch|vivax|sinclair|rotenso|nordis|cooper|hyundai|hitachi|carrier|electrolux|vaillant|viessmann|kaisai|inventor|sharp|york|airwell)\b/;

/* null = nie je to AUX (alebo to nie je klimatizácia); inak { vnut: [id], von: id, kand: [id], sada, istota } */
function urci(nazov, kod) {
  const t = bez(nazov + ' ' + (/[a-z]/i.test(kod || '') ? kod : '')).replace(/_/g, ' ').replace(/(^|[^a-z])aux(?=\d|[mck]-?\d|m-)/g, '$1aux ').trim(), aux = /(^|[^a-z])aux(?![a-z])/.test(t);
  if (!t || !aux && CUDZIE.test(t)) return null;
  const s = t.replace(/[-/|.+]+/g, ' ').replace(/\s+/g, ' ');
  let von = '', zvysok = t; const mena = menovane(s), hity = [];
  for (const k of VKODY) for (const x of t.matchAll(k.re)) { if (!aux && !/lclh|cao/.test(x[0]) && !/multi/.test(t)) continue; von = k.ids.length > 1 && (/a\+\+\+/.test(t) || mena[0] === 'MA') ? k.ids[1] : k.ids[0]; zvysok = zvysok.replace(x[0], ' '); hity.push({ od: x.index }); }
  const kody = [];
  for (const k of KODY) for (const x of t.matchAll(k.re)) if (aux || !/^AUX-(\d+CM|M-.\d+|K\d+|\d+K)$/.test(k.kod) || mena.length) kody.push({ od: x.index, po: x.index + x[0].length, ids: k.ids });
  const vlastne = kody.filter(a => !kody.some(b => b !== a && b.od <= a.od && b.po >= a.po && b.po - b.od > a.po - a.od)).sort((a, b) => a.od - b.od);
  hity.push(...vlastne);
  if (!aux && !hity.length && !/\b(cm|c|q|j|m|ccw|ccb) ?smart\b/.test(s)) return null;
  const typ = window.TMS3D ? TMS3D.typ : () => 'nastenna', pred = hity.length ? t.slice(0, Math.min(...hity.map(h => h.od))) : t;
  if (!typ(pred + ' klimatizacia', true) || /mobiln|prenosn/.test(t)) return null; // montáž, držiak, kábel, čerpadlo…

  const oznac = h => /^\s*(?:-m)?\s*[-/]\s*([io])(?![a-z0-9])/.exec(t.slice(h.po)), jeI = vlastne.some(h => (oznac(h) || [])[1] === 'i'), jeO = vlastne.some(h => (oznac(h) || [])[1] === 'o');
  const vonk = /vonkajs|venkovn/.test(t) || jeO || !!von, vnut = /vnutorn|vnitrn/.test(t) || jeI, setSlovo = /split|\bset\b|\bsada\b|komplet|zostav/.test(t.replace(/multi[\s-]*split/g, ''));
  const multi = /multi/.test(t) || !!von && /^M\d/.test(von) || vnut && !vonk && !setSlovo;
  const rad = l => { const f = l.filter(id => (S[id] || MOD[id].s).rad === (multi ? 'multi' : 'split')); return f.length ? f : l; };
  const jednaZ = ids => { const m = ids.filter(id => mena.includes(MOD[id].s.id)); return rad(m.length ? m : ids)[0]; };
  const sada = !multi && !(vnut && !vonk && !setSlovo), out = { vnut: [], von, kand: [], sada, istota: false };
  const hotovo = l => { out.vnut = l.slice(0, 5); if (!out.von && sada && l.length === 1) out.von = MOD[l[0]].m.vonkajsia || ''; out.istota = true; return out; };

  if (vlastne.length) {
    const l = [], lenO = [];
    for (const h of vlastne) {
      const id = jednaZ(h.ids), o = (oznac(h) || [])[1] === 'o', n = +(/([1-5])\s*[x×]\s*(?:aux[\s-]*)?$/.exec(t.slice(0, h.od)) || [])[1] || 1;
      if (o) lenO.push(id); else if (von) for (let i = 0; i < n; i++) l.push(id); else if (!l.includes(id)) l.push(id);
    }
    if (!l.length) { out.von = MOD[lenO[0]].m.vonkajsia || ''; out.istota = !!out.von; return out; }
    if (l.length === 1 || von) return hotovo(l);
    out.kand = l; return out; // viac rôznych jednotiek v jednej položke
  }
  const kw = [...zvysok.matchAll(/(?:(?<![\d,.])([1-5])\s*[x×]\s*)?(?<![\d,.])(\d{1,2}(?:[.,]\d+)?)\s*kw/g)].map(x => ({ n: +x[1] || 1, kw: parseFloat(x[2].replace(',', '.')) }));
  const btu = /(\d{1,2})[ .]?000\s*btu/.exec(zvysok), c = /(?<![\d,.a-z])0?(7|9|12|16|18|24|30|36|42|48|60)(?![\d,.a-z]|\s*(?:kw|ks|x|×|m|mm|cm|%|€|eur|rok\w*|mesiac\w*|db|btu|000)(?![a-z]))/.exec(zvysok), cislo = btu ? +btu[1] : c ? +c[1] : 0;
  if (!mena.length) { if (von) out.istota = true; return out; } // samotná vonkajšia jednotka alebo neznáma séria
  const serie = rad(mena);
  if (von && kw.length) { const l = kw.flatMap(k => Array(k.n).fill((podla(serie[0], 0, k.kw) || {}).id)); if (serie.length === 1 && l.every(Boolean)) return hotovo(l); }
  const naj = serie.map(id => podla(id, cislo, kw.length ? kw[0].kw : 0)).filter(Boolean).map(x => x.id);
  if (serie.length === 1 && naj.length === 1) {
    if (typ(nazov, true) === 'vonkajsia') { out.von = MOD[naj[0]].m.vonkajsia || ''; out.istota = !!out.von; return out; }
    return hotovo(naj);
  }
  out.kand = naj.length ? naj : serie.flatMap(id => S[id].modely.map(m => id + '-' + m.velkost));
  return out;
}

/* kľúč modelu pre 3D: aux:CCB-12+*V708 (hviezdička = vonkajšia jednotka) */
const kluc = (vnut, von) => vnut.length || von ? 'aux:' + vnut.concat(von ? '*' + von : []).join('+') : '';
const rozober = k => { if (!/^aux:/.test(k || '')) return null; const l = k.slice(4).split('+'), v = l.filter(x => x[0] !== '*').map(x => MOD[x]), o = l.filter(x => x[0] === '*').map(x => VON[x.slice(1)]); return l.length && [...v, ...o].every(Boolean) ? { vnut: v, von: o[0] || null } : null; };
/* ručne vybraný model + vonkajšia jednotka, ak ide o sadu */
function vlastny(k, a) { const r = rozober(k); if (!r) return ''; if (r.von || r.vnut.length !== 1) return k; const v = a && /^M\d/.test(a.von) ? a.von : (!a || a.sada) && r.vnut[0].s.rad === 'split' ? r.vnut[0].m.vonkajsia : ''; return kluc([r.vnut[0].id], v || ''); }
const popis = x => 'AUX ' + x.s.nazov.replace(/ \(multi\)$/, '') + ' ' + x.m.velkost;
const mm = r => r.join(' × ') + ' mm';
function nazov(k) {
  const r = rozober(k); if (!r) return ''; if (!r.vnut.length) return 'AUX ' + r.von.nazov.replace(/^V/, 'v') + ', ' + mm(r.von.rozmery);
  const p = {}; for (const x of r.vnut) p[x.id] = (p[x.id] || 0) + 1;
  return Object.entries(p).map(([id, n]) => (n > 1 ? n + '× ' : '') + popis(MOD[id]) + ' (' + mm(MOD[id].m.panel ? [MOD[id].m.panel[0], MOD[id].m.panel[1]] : MOD[id].m.rozmery) + ')').join(' + ') + (r.von ? ' s vonkajšou jednotkou' : '');
}
return { D, MOD, VON, urci, kluc, rozober, vlastny, nazov, popis };
})();
