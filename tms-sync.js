/* TMS synchronizácia – spoločné pravidlá pre tms-docs.js (moduly), tms-core.js (kalendár) a Klima Office:
 *   merge()      trojcestné zlúčenie (pôvodná, moja, serverová verzia) po poliach; rovnaké pole vyhrá novšia úprava
 *   conflicts()  verzie, ktoré pri zlúčení prehrali: nič sa nestratí, dajú sa obnoviť
 *   backup()     zálohy v zariadení (IndexedDB) a do súboru (Windows, Android)
 *   stores       úložiská stránky a ich spoločný stav pre indikátor */
(function (g) {
  'use strict';
  const LS = g.localStorage, KK = 'tms.konflikty';
  const jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const S = { stores: [] };
  const ls = []; S.on = f => ls.push(f); const emit = () => ls.forEach(f => { try { f(); } catch (e) {} });

  /* ---------- zlúčenie ---------- */
  const canon = x => x === undefined ? 'null' : Array.isArray(x) ? '[' + x.map(canon).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}' : JSON.stringify(x);
  const eq = (a, b) => canon(a) === canon(b);
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const ids = a => Array.isArray(a) && a.length > 0 && a.every(x => obj(x) && x.id != null);
  const prim = a => Array.isArray(a) && a.every(x => typeof x === 'string' || typeof x === 'number');
  /* st.lost = true, ak sa rovnaká vec zmenila na oboch stranách a jedna verzia musela ustúpiť */
  function mv(b, m, t, mineNewer, st) {
    if (eq(m, t)) return t; if (eq(m, b)) return t; if (eq(t, b)) return m;
    if (obj(m) && obj(t)) { const o = {}, B = obj(b) ? b : {}; new Set(Object.keys(t).concat(Object.keys(m))).forEach(k => { const v = mv(B[k], m[k], t[k], mineNewer, st); if (v !== undefined) o[k] = v; }); return o; }
    if (Array.isArray(b) && prim(b) && prim(m) && prim(t)) { const out = t.filter(x => m.includes(x) || !b.includes(x)); m.forEach(x => { if (!b.includes(x) && !out.includes(x)) out.push(x); }); return out; }
    if (Array.isArray(b) && (ids(m) || !m.length) && (ids(t) || !t.length) && Array.isArray(m) && Array.isArray(t) && (ids(b) || !b.length)) {
      const by = a => new Map(a.map(x => [String(x.id), x])), mb = by(b), mm = by(m), mt = by(t), out = [];
      const base = mineNewer ? m : t, rest = mineNewer ? t : m;
      base.concat(rest.filter(x => !(mineNewer ? mm : mt).has(String(x.id)))).forEach(x => {
        const k = String(x.id), inB = mb.has(k), a = mm.get(k), c = mt.get(k);
        if (a && c) out.push(mv(mb.get(k), a, c, mineNewer, st));
        else if (!inB) out.push(a || c);
        else if (!eq(a || c, mb.get(k))) out.push(a || c);   /* jedna strana zmazala, druhá upravila: úprava ostáva */
      });
      return out;
    }
    st.lost = true; return mineNewer ? m : t;
  }
  S.eq = eq;
  S.merge = (base, mine, theirs, mineNewer) => { const st = { lost: false }, data = mv(base, mine, theirs, mineNewer, st); return { data, lost: st.lost }; };

  /* ---------- konflikty ---------- */
  S.conflicts = () => jget(KK, []);
  S.conflict = o => { const l = S.conflicts(); l.unshift(Object.assign({ k: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString() }, o)); try { LS.setItem(KK, JSON.stringify(l.slice(0, 60))); } catch (e) {} emit(); };
  S.dropConflict = k => { try { LS.setItem(KK, JSON.stringify(S.conflicts().filter(x => x.k !== k))); } catch (e) {} emit(); };
  /* vráti odloženú verziu späť ako najnovšiu úpravu; ns bez úložiska na tejto stránke obslúži S.restorers[ns] (Klima Office) */
  S.restorers = {};
  S.restore = k => { const c = S.conflicts().find(x => x.k === k); if (!c) return false;
    if (c.ns === 'tms.events') g.TMS.events.restore(c.data); else if (S.restorers[c.ns]) S.restorers[c.ns](c); else if (g.TMSDocs) g.TMSDocs.create({ ns: c.ns }).put(c.col, c.data); else return false;
    S.dropConflict(k); return true; };
  S.titleOf = d => d ? String(d.title || d.name || d.topic || d.item || d.category || (d.customer && d.customer.name) || d.text || d.note || d.date || d.id || '').slice(0, 80) : '';

  /* ---------- zálohy v zariadení (IndexedDB) a do súboru ---------- */
  const PREF = /^(tms\.|stavba\.|sukromny\.|elsys\.|rozpocet\.|klimaoffice)/, SKIP = /\.sess$|^tms\.(dismiss|auth\.|stash\.)|^klimaoffice-cloud$/;
  S.dump = () => { const o = { app: 'tms', v: 1, at: new Date().toISOString(), data: {} }; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (PREF.test(k) && !SKIP.test(k)) o.data[k] = LS.getItem(k); } return o; };
  const idb = (name, key) => new Promise((ok, no) => { const r = g.indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('z', { keyPath: key }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const store = (name, key) => async (mode, f) => { const db = await idb(name, key); try { return await new Promise((ok, no) => { const t = db.transaction('z', mode), q = f(t.objectStore('z')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
  const tx = store('tms-zalohy', 'at'), fx = store('tms-subory', 'id');
  const uid = () => g.TMSAuth && g.TMSAuth.uid ? g.TMSAuth.uid() : '';
  /* celé súbory (fotky, doklady) v zariadení: {id, ns, name, blob, wait}. wait = ešte nie je na serveri, taký sa nikdy sám nezmaže; stiahnutých ostáva posledných 150 */
  S.files = {
    get: async id => { try { return await fx('readonly', s => s.get(id)); } catch (e) { return null; } },
    put: async f => { try { await fx('readwrite', s => s.put(Object.assign({ uid: uid(), t: Date.now() }, f))); } catch (e) { return false; }
      const old = (await S.files.all()).filter(x => !x.wait).sort((a, b) => b.t - a.t).slice(150); if (old.length) await fx('readwrite', s => { old.forEach(x => s.delete(x.id)); }).catch(() => {}); return true; },
    del: async id => { try { await fx('readwrite', s => s.delete(id)); } catch (e) {} },
    all: async () => { try { return (await fx('readonly', s => s.getAll())).filter(x => (x.uid || '') === uid()); } catch (e) { return []; } }
  };
  S.dataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  /* údaje aj so súbormi v jednom objekte; onlyWaiting = len súbory, ktoré ešte nie sú na serveri */
  S.dumpAll = async onlyWaiting => { const o = S.dump(), l = (await S.files.all()).filter(f => f.wait || !onlyWaiting); if (l.length) { o.files = {}; for (const f of l) try { o.files[f.id] = { ns: f.ns, name: f.name, wait: !!f.wait, url: await S.dataUrl(f.blob) }; } catch (e) {} } return o; };
  S.backups = async () => { try { return (await tx('readonly', s => s.getAll())).filter(b => (b.uid || '') === uid()).sort((a, b) => a.at < b.at ? 1 : -1); } catch (e) { return []; } };
  /* why: 'denna' | 'pred-synchronizaciou' | 'pred-obnovou'. Drží posledných 14 denných a 6 ostatných. */
  S.backup = async why => {
    const json = JSON.stringify(S.dump()), at = new Date().toISOString();
    try { await tx('readwrite', s => s.put({ at, why, uid: uid(), json })); } catch (e) { return false; }
    const l = await S.backups(), old = l.filter(b => b.why === 'denna').slice(14).concat(l.filter(b => b.why !== 'denna').slice(6));
    if (old.length) await tx('readwrite', s => { old.forEach(b => s.delete(b.at)); }).catch(() => {});
    S.toFile('tms-' + (why === 'denna' ? 'denna' : why) + '-' + at.slice(0, 10) + (why === 'denna' ? '' : '-' + at.slice(11, 19).replace(/:/g, '')) + '.json', JSON.stringify(await S.dumpAll(true)));
    return true;
  };
  /* Windows: priečinok záloh v Dokumentoch, Android: súbory aplikácie; na webe súbor stiahne používateľ sám */
  S.toFile = async (name, json) => { try { if (g.klimaTMS && g.klimaTMS.saveBackup) return await g.klimaTMS.saveBackup({ name, json }); if (g.TMSNative && g.TMSNative.saveBackup) return await g.TMSNative.saveBackup(name, json); } catch (e) {} return null; };
  let first = null;
  S.firstBackup = () => first || (first = (async () => { const has = Object.keys(S.dump().data).some(k => /\.docs$|^tms\.events$|^klimaoffice:/.test(k) && LS.getItem(k).length > 2); if (has) await S.backup('pred-synchronizaciou'); })());
  S.daily = async () => { const d = new Date().toLocaleDateString('sv-SE'); if (LS.getItem('tms.autobk') === d || !Object.keys(S.dump().data).some(k => /\.docs$|^tms\.events$|^klimaoffice:/.test(k))) return false; if (!await S.backup('denna')) return false; try { LS.setItem('tms.autobk', d); LS.setItem('tms.lastBackup', String(Date.now())); } catch (e) {} return true; };

  /* ---------- spoločný stav ---------- */
  S.add = s => { S.stores.push(s); };                     /* s = {ns, status(), pending(), sync(), restore(riadky)} */
  S.changed = emit;
  S.netErr = e => !!e && !e.status && !e.auth && (e.name === 'TypeError' || /timeout|Failed to fetch|NetworkError|network/i.test(e.message || ''));
  S.missing = e => !!e && (e.status === 404 || /PGRST20\d|42P01|does not exist|schema cache|Could not find/i.test(e.message || ''));
  S.waitText = n => 'Čaká na sieť' + (n ? ' · ' + n + (n === 1 ? ' zmena' : n < 5 ? ' zmeny' : ' zmien') : '');
  const RANK = ['err', 'auth', 'wait', 'sync', 'ok', 'local'];
  S.status = () => { const l = S.stores.map(s => s.status()).filter(x => x), n = S.stores.reduce((a, s) => a + s.pending(), 0); if (!l.length) return { state: 'local', text: 'Len v tomto zariadení', pending: n };
    const w = l.slice().sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state))[0]; return { state: w.state, text: w.state === 'wait' ? S.waitText(n) : w.text, pending: n }; };
  /* obnova zo zálohy: položky sa zapíšu ako najnovšia úprava (prenesú sa aj na ostatné zariadenia), nič, čo v zálohe nie je, sa nezmaže */
  S.restoreDump = async o => {
    if (!o || o.app !== 'tms' || !obj(o.data)) throw new Error('Súbor nie je platná záloha.');
    await S.backup('pred-obnovou'); let n = 0;
    const parse = v => { try { return JSON.parse(v); } catch (e) { return null; } };
    Object.keys(o.data).forEach(k => {
      const m = /^(tms|stavba|sukromny|elsys|rozpocet)\.docs$/.exec(k), v = o.data[k];
      if (m) n += g.TMSDocs.create({ ns: m[1] }).restoreAll(parse(v) || []);
      else if (k === 'tms.events') n += g.TMS ? g.TMS.events.restoreAll(parse(v) || []) : 0;
      else if (/^tms\.plan\.\d/.test(k)) { const p = parse(v); if (p) n += g.TMSDocs.create({ ns: 'tms' }).restoreAll([{ col: 'plan', id: k.slice(9), data: Object.assign({}, p, { id: k.slice(9) }) }]); }
      else if (/^klimaoffice:/.test(k)) { if (S.klimaRestore) n += S.klimaRestore(k.slice(12), parse(v)); else if (!LS.getItem('klimaoffice-cloud')) { LS.setItem(k, v); n++; } }
      else if (PREF.test(k) && !SKIP.test(k) && !/\.(cfg|last|target)$|^tms\.(konflikty|autobk|lastBackup)$|^klimaoffice-/.test(k)) LS.setItem(k, v);
    });
    for (const id in obj(o.files) ? o.files : {}) try { const f = o.files[id]; if (/^data:/.test(f.url) && !await S.files.get(id)) await S.files.put({ id, ns: f.ns, name: f.name, wait: !!f.wait, blob: await (await fetch(f.url)).blob() }); } catch (e) {}
    return n;
  };
  S.syncAll = () => Promise.all(S.stores.map(s => s.sync()));
  g.TMSSync = S;
})(window);
