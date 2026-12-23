/* Klima Office – pripojenie k spoločnej databáze a práca bez internetu. Používa ju klima-office.html (Cloud) aj hub, kalendár a rozpočet (K.auto).
 *   klimaoffice:<kolekcia>/<id>   miestna kópia dokumentu (formát sa nemení)
 *   klimaoffice-queue             neodoslané zmeny: d = dokumenty, sk = pohyby skladu, dok = doklady, ph = fotky
 *   klimaoffice-known             posledná známa verzia (updated_at) dokumentov zo servera
 * Zmena sa vždy najprv uloží v zariadení a do fronty, až potom sa posiela. Pri konflikte sa zlučuje po poliach (TMSSync.merge). */
(function (g) {
  'use strict';
  const LS = g.localStorage, Y = g.TMSSync, PRE = 'klimaoffice:', KC = 'klimaoffice-cloud', KQ = 'klimaoffice-queue', KN = 'klimaoffice-known';
  const jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
  const enc = encodeURIComponent, now = () => new Date().toISOString(), ms = s => Date.parse(s) || 0;
  const K = {};
  /* nastavenia, ktoré ostávajú len v zariadení */
  K.LOCAL = ['pinHash', 'mailTpl', 'mailBccSelf', 'bkMail', 'bkMailAt', 'lastBackup', 'autoBkAt', 'geo', 'calUrl', 'calToken', 'calSync'];
  K.shared = o => { const r = {}; for (const k in o) if (!K.LOCAL.includes(k)) r[k] = o[k]; return r; };
  const timeout = (p, t) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), t))]);
  /* prechodná chyba: sieť alebo výpadok servera, zmena ostáva vo fronte */
  K.soft = e => Y.netErr(e) || (!!e && (e.status >= 500 || e.status === 429));

  /* ---------- spojenie (prihlásenie do projektu Klima Office) ---------- */
  K.client = {
    cfg: null, role: 'majitel', known: {}, _rf: null,
    tbl() { return this.role === 'majitel' ? 'docs' : 'docs_pub'; },
    load() { this.cfg = jget(KC, null); },
    save() { try { LS.setItem(KC, JSON.stringify(this.cfg)); } catch (e) {} },
    async auth(grant, body, url, key) {
      const r = await timeout(fetch(url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), 15000);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || j.error || ('HTTP ' + r.status)), { status: r.status, auth: r.status < 500 && r.status !== 429 });
      return { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    },
    async fresh() {
      const c = this.cfg; if (!c || !c.ses) throw Object.assign(new Error('nie si prihlásený'), { auth: true });
      if (c.ses.exp - Date.now() > 60e3) return;
      const o = jget(KC, null); if (o && o.ses && o.url === c.url && o.email === c.email && o.ses.exp - Date.now() > 60e3) { c.ses = o.ses; return; }   /* token už obnovilo iné okno */
      if (!this._rf) this._rf = this.auth('refresh_token', { refresh_token: c.ses.refresh }, c.url, c.key).then(ses => { c.ses = ses; this.save(); if (this.rtSend) this.rtSend('realtime:klima', 'access_token', { access_token: ses.access }); }).finally(() => { this._rf = null; });
      await this._rf;
    },
    async http(method, path, o) {
      o = o || {}; await this.fresh(); const c = this.cfg;
      const r = await timeout(fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + c.ses.access, 'Content-Type': 'application/json' }, o.headers || {}), body: o.body !== undefined ? JSON.stringify(o.body) : undefined }), 20000);
      const t = await r.text().catch(() => ''); if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status + ' ' + t.slice(0, 200)), { status: r.status });
      return t ? JSON.parse(t) : null;
    },
    async sto(method, path, o) {
      o = o || {}; await this.fresh(); const c = this.cfg;
      const r = await timeout(fetch(c.url + '/storage/v1/object/' + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + c.ses.access }, o.headers || {}), body: o.body }), 60000);
      if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('HTTP ' + r.status + ' ' + t.slice(0, 200)), { status: r.status }); }
      return r;
    },
    async all(q) { const out = []; for (let off = 0; ; off += 950) { const rows = await this.http('GET', '/rest/v1/' + this.tbl() + '?' + q + '&limit=1000&offset=' + off) || []; out.push(...rows); if (rows.length < 1000) return off ? [...new Map(out.map(r => [r.col + '/' + r.id, r])).values()] : out; } },   /* stránky sa prekrývajú, aby zmazanie počas sťahovania nič nevynechalo */
    split(p) { const i = p.indexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; },
    q(p) { const [c, i] = this.split(p); return 'col=eq.' + enc(c) + '&id=eq.' + enc(i); }
  };

  /* ---------- fronta (vždy sa číta z localStorage, aby sedela aj pri viacerých oknách) ---------- */
  let mem = null;   /* náhrada, keď je úložisko plné */
  const read = () => Object.assign({ n: 0, d: {}, sk: [], dok: [], ph: [] }, mem || jget(KQ, {}));
  const edit = f => { const q = read(), r = f(q), empty = !Object.keys(q.d).length && !q.sk.length && !q.dok.length && !q.ph.length && !q.force;
    try { if (empty) LS.removeItem(KQ); else LS.setItem(KQ, JSON.stringify(q)); mem = null; } catch (e) { mem = q; } return r; };
  K.queue = read;
  K.pending = () => { const q = read(); return Object.keys(q.d).length + q.sk.length + q.dok.length + q.ph.length; };
  const locked = f => g.navigator.locks ? g.navigator.locks.request('klimaoffice-queue', f) : f();

  /* fotky čakajúce na nahratie (IndexedDB) */
  const idb = () => new Promise((ok, no) => { const r = g.indexedDB.open('klimaoffice-fotky', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const ptx = async (mode, f) => { const db = await idb(); try { return await new Promise((ok, no) => { const t = db.transaction('f', mode), q = f(t.objectStore('f')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
  K.photo = async file => read().ph.includes(file) ? ptx('readonly', s => s.get(file)) : null;
  K.addPhoto = async (file, blob) => { await ptx('readwrite', s => s.put(blob, file)); edit(q => { q.ph.push(file); }); };
  K.dropPhoto = async file => { edit(q => { q.ph = q.ph.filter(x => x !== file); }); await ptx('readwrite', s => s.delete(file)).catch(() => {}); };

  /* ---------- synchronizácia ----------
   * C = klient (K.client + on), h = napojenie stránky: get/set/del miestnej kópie, apply(kolekcia, id, údaje|null, predtým), link() zmena stavu, hold() používateľ práve píše */
  K.engine = (C, h) => {
    h = Object.assign({
      get: p => jget(PRE + p, null), set: (p, d) => LS.setItem(PRE + p, JSON.stringify(d)), del: p => LS.removeItem(PRE + p),
      apply() {}, link() {}, hold: () => false
    }, h);
    const E = { net: true, sending: false, last: 0 }, fail = {};
    const target = () => C.cfg.url + '|' + String(C.cfg.email || '').toLowerCase();
    const isSet = p => p === 'app/settings', snap = p => { const d = clone(h.get(p)); return d && isSet(p) ? K.shared(d) : d; };
    const put = (p, d) => h.set(p, isSet(p) ? Object.assign({}, h.get(p) || {}, d) : d);
    const keep = (p, data, why) => { const [col, id] = C.split(p); if (data) Y.conflict({ ns: 'klimaoffice', col, id, data, title: Y.titleOf(data.customer && data.customer.name ? data.customer : data) || (col === 'app' ? { sklad: 'Sklad', settings: 'Nastavenia', catalog: 'Cenník', naradie: 'Náradie' }[id] || id : id), why }); };
    /* známe verzie */
    let kt = 0; const saveKnown = () => { if (!kt) kt = setTimeout(writeKnown, 40); }, writeKnown = () => { if (!kt) return; clearTimeout(kt); kt = 0; try { LS.setItem(KN, JSON.stringify({ t: target(), k: C.known })); } catch (e) {} };
    g.addEventListener('pagehide', writeKnown);
    const ver = p => { const v = C.known[p]; return v && v !== '?' ? v : ''; }, note = (p, v) => { C.known[p] = v; saveKnown(); };
    E.forget = () => { Object.keys(C.known).forEach(p => { C.known[p] = '?'; }); };   /* všetko znova stiahnuť, zoznam ostáva */
    const take = r => { const p = r.col + '/' + r.id; note(p, r.updated_at); put(p, r.data); return p; };
    const rows = p => C.http('GET', '/rest/v1/' + C.tbl() + '?' + C.q(p) + '&select=col,id,data,updated_at').then(r => (r || [])[0]);

    /* pri štarte: načíta známe verzie; zmeny iného účtu sa neposielajú, odložia sa bokom */
    E.open = () => {
      const o = jget(KN, null); E.hasKnown = !!(o && o.t === target()); C.known = E.hasKnown ? o.k : {};
      const q = read(); if (q.t && q.t !== target()) { Object.keys(q.d).forEach(p => { if (q.d[p].op === 'set') keep(p, h.get(p), 'iný účet'); }); q.dok.forEach(x => keep('doklady/' + x.tmp, x.d, 'iný účet')); edit(n => { n.d = {}; n.sk = []; n.dok = []; n.ph = []; delete n.t; }); }
    };
    E.pending = K.pending;

    const mark = (p, op) => edit(q => { const n = ++q.n, e = q.d[p]; q.t = target(); if (e) Object.assign(e, { op, n, at: now() }); else q.d[p] = { op, n, at: now(), base: snap(p), u: ver(p) }; });
    const full = () => { if (mem) throw new Error('Úložisko zariadenia je plné, zmena sa bez internetu neuloží.'); };
    const push = async p => { for (let i = 0; i < 6; i++) { await E.flush(); if (fail[p]) { const e = fail[p]; delete fail[p]; throw e; } if (!E.net) return full(); if (!read().d[p]) return; } };
    const readonly = p => C.role !== 'majitel' && (/^(quotes|expenses)\//.test(p) || p === 'app/catalog' || p === 'app/settings');
    E.set = async (p, d) => { if (p === 'app/draft' || readonly(p)) return h.set(p, d); mark(p, 'set'); h.set(p, d); h.link(); await push(p); };
    E.del = async p => { mark(p, 'del'); h.del(p); h.link(); await push(p); };
    E.adjust = x => edit(q => { q.t = target(); q.sk.push(x); });                          /* pohyb skladu: prírastok, nie celý stav */
    E.replaceSklad = () => edit(q => { q.sk = []; q.force = true; });                      /* obnova zo zálohy: stav skladu sa prepíše */
    E.dok = (tmp, d) => edit(q => { q.t = target(); q.dok.push({ tmp, d, at: now() }); });
    E.known = id => { const b = (read().d['app/sklad'] || {}).base; return !b || (b.items || []).some(x => x.id === id); };   /* je položka skladu už na serveri? */

    E.get = async p => {
      const q = read().d[p]; if (p === 'app/draft') return h.get(p); if (q) return q.op === 'del' ? null : h.get(p);
      if (E.net) try { const r = await timeout(rows(p), 7000); if (read().d[p]) return h.get(p); if (!r) return null; take(r); return h.get(p); } catch (e) { if (!K.soft(e)) throw e; E.net = false; h.link(); }
      return h.get(p);
    };
    E.list = async c => {
      const pre = c + '/', out = new Map(); let ok = false;
      if (E.net) try {
        const got = await timeout(C.all('col=eq.' + enc(c) + '&select=col,id,data,updated_at&order=id'), 7000), q = read().d, seen = new Set(); ok = true;
        got.forEach(r => { const p = pre + r.id; seen.add(p); if (!q[p]) { take(r); out.set(r.id, r.data); } });
        Object.keys(C.known).forEach(p => { if (p.startsWith(pre) && !seen.has(p) && !q[p]) { delete C.known[p]; saveKnown(); h.del(p); } });
      } catch (e) { if (!K.soft(e)) throw e; E.net = false; h.link(); }
      const q = read(), loc = [];
      if (!ok) { if (E.hasKnown) loc.push(...Object.keys(C.known)); else for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k.startsWith(PRE)) loc.push(k.slice(PRE.length)); } }
      loc.concat(Object.keys(q.d), q.dok.map(x => 'doklady/' + x.tmp)).forEach(p => { if (!p.startsWith(pre) || (q.d[p] && q.d[p].op === 'del')) return; const d = h.get(p); if (d) out.set(p.slice(pre.length), d); });
      return [...out.values()].map(clone);
    };

    /* ---------- odosielanie ---------- */
    const reject = (p, e) => { const x = read().d[p]; if (x) { keep(p, x.op === 'set' ? h.get(p) : null, 'server odmietol'); edit(q => { delete q.d[p]; }); } if (C.known[p]) C.known[p] = '?'; fail[p] = e; };
    const sent = (p, n, data, v) => { if (v) note(p, v); edit(q => { const e = q.d[p]; if (!e) return; if (e.n === n) delete q.d[p]; else { e.base = data; e.u = v || ''; } }); };
    /* sklad: množstvá rátajú pohyby na serveri, pri zlučovaní sa berú odtiaľ */
    const align = (mine, base, srv) => { const by = new Map((srv.items || []).map(x => [x.id, x])), was = new Map(((base && base.items) || []).map(x => [x.id, x.stock]));
      [mine, base].forEach(o => o && (o.items || []).forEach(x => { const s = by.get(x.id); if (!s) return; x.stock = C.legacySklad && o === mine ? Math.round(((+s.stock || 0) + (+x.stock || 0) - (+was.get(x.id) || 0)) * 1000) / 1000 : s.stock; if (s.loc === undefined) delete x.loc; else x.loc = clone(s.loc); }));
      [mine, base].forEach(o => { if (o) o.log = clone(srv.log); }); };
    async function send(p) {
      const [c, i] = C.split(p), direct = C.role === 'majitel' && p !== 'app/sklad';
      for (let k = 0; k < 6; k++) {
        let e = read().d[p]; if (!e) return;
        if (e.op === 'del') {
          const r = await rows(p); if (r && e.u && r.updated_at !== e.u) {
            if (ms(r.updated_at) > ms(e.at)) { edit(q => { delete q.d[p]; }); take(r); h.apply(c, i, clone(r.data)); return; }   /* novšia úprava iného vyhráva */
            keep(p, r.data, 'zmazané');
          }
          if (r) await (C.role === 'majitel' ? C.http('DELETE', '/rest/v1/docs?' + C.q(p)) : C.http('POST', '/rest/v1/rpc/delete_doc', { body: { p_col: c, p_id: i } }));
          delete C.known[p]; saveKnown(); sent(p, e.n, null, ''); return;
        }
        let mine = snap(p); if (!mine) { edit(q => { delete q.d[p]; }); return; }
        if (direct && e.u) {   /* zapíše sa len vtedy, ak dokument medzitým nikto nezmenil */
          const r = await C.http('PATCH', '/rest/v1/docs?' + C.q(p) + '&updated_at=eq.' + enc(e.u), { headers: { Prefer: 'return=representation' }, body: { data: mine } });
          if (r && r[0]) return sent(p, e.n, mine, r[0].updated_at);
        }
        const r = await rows(p), force = p === 'app/sklad' && read().force;
        e = read().d[p]; if (!e || e.op !== 'set') continue; mine = snap(p);   /* medzitým mohla pribudnúť ďalšia úprava */
        if (r && r.updated_at !== e.u && !force) {
          const base = clone(e.base), mineNewer = ms(e.at) >= ms(r.updated_at), was = clone(mine);
          if (p === 'app/sklad') align(mine, base, r.data);
          if (isSet(p)) { const m = Math.max(+mine.counter || 0, +r.data.counter || 0); mine.counter = m; r.data.counter = m; if (base) base.counter = m; }
          const m = Y.merge(base || undefined, mine, r.data, mineNewer); if (m.lost) keep(p, mineNewer ? r.data : mine, 'upravené');
          put(p, m.data); edit(q => { Object.assign(q.d[p], { base: r.data, u: r.updated_at }); }); h.apply(c, i, clone(m.data), was);
          if (Y.eq(m.data, r.data)) return sent(p, e.n, r.data, r.updated_at);
          if (direct) continue; mine = m.data;
        }
        if (direct) { const w = await C.http('POST', '/rest/v1/docs?on_conflict=col,id', { headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { col: c, id: i, data: mine } }); return sent(p, e.n, mine, w && w[0] && w[0].updated_at); }
        const ts = await C.http('POST', '/rest/v1/rpc/save_doc', { body: { p_col: c, p_id: i, p_data: force ? Object.assign({}, mine, { _force: true }) : mine } });
        if (force) edit(q => { delete q.force; });
        sent(p, e.n, mine, ts);
        if (p === 'app/sklad' && !read().d[p]) { const x = await rows(p); if (x && !read().d[p]) { take(x); h.apply(c, i, clone(x.data), mine); } }   /* server mohol zlúčiť zmeny iných */
        return;
      }
    }
    async function sendSk() {
      if (!read().sk.length) return;
      if (read().skT) {   /* odpoveď sa predtým nemusela vrátiť: pohyby, ktoré už sú v histórii na serveri, sa neposielajú znova */
        const r = await rows('app/sklad'), log = (r && r.data && r.data.log) || [];
        edit(q => { q.sk = q.sk.filter(x => !(x.log && log.some(y => y.ts === x.log.ts && y.sid === x.log.sid && y.delta === x.log.delta))); delete q.skT; });
      }
      const l = read().sk; if (!l.length) return;
      edit(q => { q.skT = true; });
      try {
        const res = await C.http('POST', '/rest/v1/rpc/sklad_adjust', { body: { p_changes: l } }) || {};
        edit(q => { q.sk = q.sk.slice(l.length); delete q.skT; });
        const d = h.get('app/sklad'), more = read().sk; if (d) { const was = clone(d); let ch = false; (d.items || []).forEach(x => { if (x.id in res && !more.some(y => y.id === x.id) && x.stock !== res[x.id]) { x.stock = res[x.id]; ch = true; } }); if (ch) { h.set('app/sklad', d); h.apply('app', 'sklad', clone(d), was); } }
      } catch (e) { if (e.status !== 404) throw e; C.legacySklad = true; edit(q => { q.sk = q.sk.slice(l.length); delete q.skT; }); mark('app/sklad', 'set'); }   /* starý server bez funkcie: ukladá sa celý dokument */
    }
    const same = (a, b) => a.type === b.type && (a.loc || 'main') === (b.loc || 'main') && ((a.ref && a.ref.montazId) || '') === ((b.ref && b.ref.montazId) || '') && (a.lines || []).length === (b.lines || []).length && a.lines.every((x, i) => x.id === b.lines[i].id && +(x.qty || x.counted) === +(b.lines[i].qty || b.lines[i].counted));
    async function sendDok() {
      for (const x of read().dok) {
        let doc = null;
        if (x.tried) { const l = await C.http('GET', '/rest/v1/' + C.tbl() + '?col=eq.doklady&select=data&order=updated_at.desc&limit=40') || []; const f = l.find(r => ms(r.data.at) > ms(x.at) - 6e4 && same(r.data, x.d)); if (f) doc = f.data; }   /* odpoveď sa predtým nemusela vrátiť */
        if (!doc) {
          edit(q => { const y = q.dok.find(z => z.tmp === x.tmp); if (y) y.tried = true; });
          try { doc = (await C.http('POST', '/rest/v1/rpc/sklad_doklad', { body: { p_doc: x.d } })).doc; }
          catch (e) { if (K.soft(e) || e.auth || e.status === 401) throw e; keep('doklady/' + x.tmp, h.get('doklady/' + x.tmp) || x.d, 'server odmietol'); if (h.dokErr) h.dokErr(e); }
        }
        edit(q => { q.dok = q.dok.filter(y => y.tmp !== x.tmp); }); h.del('doklady/' + x.tmp); h.apply('doklady', x.tmp, null);
        if (doc) { h.set('doklady/' + doc.id, doc); h.apply('doklady', doc.id, clone(doc)); }
        if (C.known['app/sklad']) C.known['app/sklad'] = '?';
      }
    }
    async function sendPhotos() {
      for (const f of read().ph) {
        const b = await ptx('readonly', s => s.get(f)).catch(() => null);
        if (b) try { await C.sto('POST', 'fotky/' + f, { headers: { 'Content-Type': 'image/jpeg' }, body: b }); } catch (e) { if (K.soft(e) || e.auth || e.status === 401) throw e; if (!/exist|duplicate/i.test(e.message)) continue; }
        await K.dropPhoto(f);
      }
    }
    let fl = null;
    E.flush = () => fl || (fl = locked(async () => {
      if (!C.on || !K.pending()) return;
      E.sending = true; h.link();
      try {
        try { await sendSk(); } catch (e) { if (K.soft(e) || e.auth || e.status === 401) throw e; edit(q => { q.sk = []; delete q.skT; }); if (C.known['app/sklad']) C.known['app/sklad'] = '?'; E.skErr = e; }
        const l = Object.entries(read().d).sort((a, b) => (b[0] === 'app/sklad') - (a[0] === 'app/sklad') || a[1].n - b[1].n).map(x => x[0]), one = async p => { try { await send(p); } catch (e) { if (K.soft(e) || e.auth || e.status === 401) throw e; reject(p, e); } };
        if (l[0] === 'app/sklad') await one(l.shift());
        await sendDok(); for (const p of l) await one(p);
        await sendPhotos(); E.net = true; E.last = Date.now();
      } catch (e) { if (!K.soft(e)) throw e; E.net = false; }
      finally { E.sending = false; h.link(); }
    }).finally(() => { fl = null; }));

    /* ---------- sťahovanie zmien od iných ---------- */
    E.pull = async () => {
      let ids; try { ids = await C.all('select=col,id,updated_at&order=col,id'); } catch (e) { if (K.soft(e)) { E.net = false; h.link(); } throw e; }
      const was = E.net; E.net = true; E.last = Date.now(); if (!was) h.link();
      let q = read().d; const seen = new Set(), by = {}; let ch = 0;
      ids.forEach(r => { const p = r.col + '/' + r.id; seen.add(p); if (C.known[p] !== r.updated_at && !q[p]) (by[r.col] = by[r.col] || []).push(r.id); });
      const gone = Object.keys(C.known).filter(p => !seen.has(p) && !q[p]);
      if ((!Object.keys(by).length && !gone.length) || h.hold()) return 0;
      for (const c in by) for (let i = 0; i < by[c].length; i += 60) {
        const l = by[c].slice(i, i + 60), got = await C.http('GET', '/rest/v1/' + C.tbl() + '?col=eq.' + enc(c) + '&id=' + (l.length === 1 ? 'eq.' + enc(l[0]) : 'in.(' + l.map(x => enc('"' + x + '"')).join(',') + ')') + '&select=col,id,data,updated_at') || [];
        q = read().d; got.forEach(r => { const p = r.col + '/' + r.id; if (q[p]) return; const w = snap(p); take(r); h.apply(r.col, r.id, clone(r.data), w); ch++; });
      }
      gone.forEach(p => { if (read().d[p]) return; const [c, i] = C.split(p); delete C.known[p]; h.del(p); h.apply(c, i, null); ch++; }); saveKnown();
      E.hasKnown = true; return ch;
    };
    E.status = () => { const n = K.pending(); return E.sending ? { state: 'sync', text: 'Synchronizuje sa…' } : !E.net ? { state: 'wait', text: Y.waitText(n) } : { state: 'ok', text: 'Uložené' }; };
    /* vráti údaje do Klima Office z iného miesta (odložená verzia, obnova zo zálohy) */
    E.put = (p, d) => { const [c, i] = C.split(p), w = E.set(p, d); h.apply(c, i, clone(d)); return w; };
    K.cur = E; return E;
  };

  /* zápis dokumentu Klima Office z ktorejkoľvek stránky */
  K.put = (p, d) => { if (/^doklady\/cak-/.test(p) || !d) return 0; if (Y.eq(jget(PRE + p, null), d)) return 0; if (K.cur) K.cur.put(p, d).catch(() => {}); else LS.setItem(PRE + p, JSON.stringify(d)); return 1; };
  Y.restorers.klimaoffice = c => K.put(c.col + '/' + c.id, c.data);
  Y.klimaRestore = K.put;

  /* hub, kalendár, rozpočet: údaje Klima Office sa sťahujú na pozadí, aj keď ju nikto neotvorí */
  K.auto = () => {
    const c = jget(KC, null), A = g.TMSAuth; if (!c || !c.ses || !c.role || (A && A.canUse && !A.canUse('klima'))) return null;
    let bad = null, ch = false, cur = null;
    const C = Object.assign({}, K.client, { cfg: c, role: c.role, on: true }), E = K.engine(C, { apply: () => { ch = true; }, link: () => Y.changed() }); E.open();
    const work = async () => {
      try { await E.flush(); await E.pull(); bad = null; }
      catch (e) { if (!K.soft(e)) bad = e.auth || e.status === 401 ? { state: 'auth', text: 'Prihlás sa v Klima Office' } : { state: 'err', text: 'Klima Office: chyba servera' }; }
      if (ch) { ch = false; g.dispatchEvent(new Event('klima-change')); } Y.changed();
    };
    const sync = () => cur || (cur = work().finally(() => { cur = null; })), auto = () => { if (document.visibilityState === 'visible') sync(); };
    Y.add({ ns: 'klimaoffice', status: () => bad || E.status(), pending: K.pending, last: () => E.last, sync });
    setTimeout(sync, 1200); setInterval(auto, 60000); g.addEventListener('online', auto); g.addEventListener('focus', auto);
    return E;
  };
  g.TMSKlima = K;
  if (g.TMSDocs) K.auto();
})(window);
