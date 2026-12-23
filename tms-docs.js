/* TMS dokumentová databáza – spoločná vrstva pre moduly.
 *   const D = TMSDocs.create({ns:'stavba', bucket:'stavba-photos'});   (rovnaké ns = tá istá inštancia)
 *   D.list('tasks') · D.get(col,id) · D.put(col,obj) · D.del(col,id) · D.sync() · D.signIn(e,p) · D.photoBlobUrl(path)
 * Offline-first: lokálna cache v localStorage. Synchronizácia najprv stiahne zmeny, zlúči ich s miestnymi (tms-sync.js) a až potom odošle svoje.
 * Bez nastavenia v module sa použije projekt prihlasovania; kolekcie tam majú predponu modulu („elsys:tasks“), aby sa údaje modulov nepomiešali.
 * Modul s vlastným projektom (⚙) synchronizuje bez predpony ako doteraz. */
(function (g) {
  'use strict';
  const Y = g.TMSSync, NUL = '1970-01-01T00:00:00Z', BUCKET = { stavba: 'stavba-photos' };
  const LS = g.localStorage, jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) { g.alert && g.alert('Úložisko zariadenia je plné. Prihlás sa a pripoj na internet, aby sa fotky presunuli na server.'); } };
  const uuid = () => (g.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const made = {};
  function create(o) {
    if (made[o.ns]) return made[o.ns];
    const ns = o.ns, bucket = o.bucket || BUCKET[ns] || (ns + '-files'), K = { rows: ns + '.docs', cfg: ns + '.cfg', sess: ns + '.sess', last: ns + '.last', target: ns + '.target' };
    const D = made[ns] = { ns, uuid, status: { state: 'local', text: 'Len v tomto zariadení' } }, ls = [];
    const emit = t => { ls.forEach(f => { try { f(t || 'change'); } catch (e) {} }); if (t === 'status') Y.changed(); };
    D.on = f => ls.push(f);
    let rows = jget(K.rows, []), ver = rows.reduce((m, r) => Math.max(m, r._dirty || 0), 0);
    const save = () => jset(K.rows, rows), now = () => new Date().toISOString();
    const find = (c, i) => rows.find(r => r.col === c && r.id === i);
    /* pred prvou úpravou si riadok zapamätá poslednú zosynchronizovanú verziu (_b), aby sa dal zlúčiť po poliach */
    const touch = r => { if (!r._dirty) r._b = { d: r.data, x: !!r.deleted, u: r.updated_at }; r.updated_at = now(); r._dirty = ++ver; };
    D.list = c => rows.filter(r => r.col === c && !r.deleted).map(r => r.data);
    D.get = (c, i) => { const r = find(c, i); return r && !r.deleted ? r.data : null; };
    D.put = (c, d) => { d = Object.assign({}, d); if (!d.id) d.id = uuid(); let r = find(c, d.id); if (r) touch(r); else { r = { col: c, id: d.id, updated_at: now(), _dirty: ++ver }; rows.push(r); } r.data = d; r.deleted = false; save(); emit(); sched(); return d; };
    D.del = (c, i) => { const r = find(c, i); if (!r) return; touch(r); r.deleted = true; save(); emit(); sched(); };
    D.restoreAll = l => { let n = 0; l.forEach(x => { if (!x || !x.col || !x.id || x.deleted || !x.data) return; let r = find(x.col, x.id); if (r && !r.deleted && Y.eq(r.data, x.data)) return; if (r) touch(r); else { r = { col: x.col, id: x.id, updated_at: now(), _dirty: ++ver }; rows.push(r); } r.data = x.data; r.deleted = false; n++; }); if (n) { save(); emit(); sched(); } return n; };
    D.known = i => rows.some(r => r.id === i);
    D.pulled = 0;            /* kedy sa naposledy stiahli zmeny */
    D.pending = () => rows.reduce((n, r) => n + (r._dirty ? 1 : 0), 0);
    /* ---------- pripojenie ---------- */
    const auth = () => { const a = g.TMSAuth, c = a && a.cfg && a.cfg(); return c && a.ok() ? { a, c } : null; };
    D.own = () => jget(K.cfg, null);
    D.cfg = () => { const c = D.own(); if (c) return c; const x = auth(); return x ? { url: x.c.url, key: x.c.key, auto: true } : null; };
    /* spoločný projekt = projekt prihlasovania (automaticky, alebo aj zadaný ručne) */
    const shared = () => { const x = auth(), c = D.own(); return !!x && (!c || c.url === x.c.url); };
    D.shared = shared;
    D.setCfg = c => { if (!c) { [K.cfg, K.sess].forEach(k => LS.removeItem(k)); } else { c.url = String(c.url || '').trim().replace(/\/+$/, ''); c.key = String(c.key || '').trim(); if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(c.url)) throw new Error('Adresa projektu má vyzerať ako https://xxxx.supabase.co'); if (!c.key) throw new Error('Chýba anon (publishable) kľúč.'); jset(K.cfg, { url: c.url, key: c.key }); } stat(); };
    const gAuth = () => shared() && !jget(K.sess, null) ? g.TMSAuth : null;
    D.session = () => jget(K.sess, null) || (gAuth() ? { email: gAuth().email(), shared: true } : null);
    function stat(state, text) {
      if (!state) { const c = D.cfg(), s = D.session(); if (!c) { state = 'local'; text = 'Len v tomto zariadení'; } else if (!s) { state = 'auth'; text = 'Treba sa prihlásiť'; } else { state = 'ok'; text = 'Pripojené'; } }
      D.status = { state, text, last: D.status && D.status.last }; emit('status');
    }
    async function authReq(grant, body) {
      const c = D.cfg(); const r = await fetch(c.url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error_description || j.msg || j.message || ('HTTP ' + r.status)), { status: r.status });
      jset(K.sess, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (D.session() || {}).email || '' }); return j;
    }
    D.signIn = async (e, p) => { await authReq('password', { email: e, password: p }); stat(); await D.sync(); };
    D.signOut = () => { LS.removeItem(K.sess); stat(); };
    async function token() {
      const ga = gAuth(); if (ga) return await ga.token();
      let s = D.session(); if (!s) throw Object.assign(new Error('Treba sa prihlásiť.'), { auth: true });
      if (s.exp - Date.now() < 60000) { try { await authReq('refresh_token', { refresh_token: s.refresh }); s = D.session(); } catch (e) { if (!e.status || e.status >= 500) throw e; /* výpadok siete neodhlasuje */ LS.removeItem(K.sess); throw Object.assign(new Error('Prihlásenie vypršalo, prihlás sa znova.'), { auth: true }); } }
      return s.access;
    }
    async function raw(method, path, body, headers) { const c = D.cfg(), t = await token(); return fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + t }, headers || {}), body }); }
    async function http(method, path, body, extra) {
      const r = await raw(method, path, body ? JSON.stringify(body) : undefined, Object.assign({ 'Content-Type': 'application/json' }, extra || {}));
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
      if (!r.ok) throw Object.assign(new Error((j && (j.message || j.hint)) || txt || ('HTTP ' + r.status)), { status: r.status });
      return j;
    }
    /* súbory (Supabase Storage) */
    D.canUpload = () => !!(D.cfg() && D.session());
    D.upload = async (path, blob) => { const r = await raw('POST', '/storage/v1/object/' + bucket + '/' + path, blob, { 'Content-Type': blob.type || 'application/octet-stream', 'x-upsert': 'true' }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || j.error || ('Nahratie zlyhalo (HTTP ' + r.status + ')')); } };
    const urlCache = {};
    D.fileUrl = async path => { if (urlCache[path]) return urlCache[path]; const r = await raw('GET', '/storage/v1/object/authenticated/' + bucket + '/' + path); if (!r.ok) throw new Error('Súbor sa nepodarilo načítať.'); return (urlCache[path] = URL.createObjectURL(await r.blob())); };
    D.removeFile = path => raw('DELETE', '/storage/v1/object/' + bucket + '/' + path).catch(() => {});
    /* ---------- synchronizácia ---------- */
    let cur = null, next = null, timer = null, ocKey = 'user_id,col,id';
    function sched() { if (!D.cfg() || !D.session()) return; clearTimeout(timer); timer = setTimeout(() => D.sync(), 1500); }
    D.beforeSync = null; /* hook: async funkcia, napr. nahratie čakajúcich fotiek */
    /* volanie počas bežiacej synchronizácie počká a spustí ešte jednu (nová zmena sa nestratí) */
    D.sync = () => { if (!cur) return cur = work().finally(() => { cur = null; }); return next || (next = cur.then(() => { next = null; return D.sync(); })); };
    const strip = d => { if (!d || d._at === undefined) return d; d = Object.assign({}, d); delete d._at; return d; };
    function applyRemote(r, pre) {
      const col = pre ? r.col.slice(pre.length) : r.col, at = (r.data && r.data._at) || r.updated_at, data = strip(r.data), l = find(col, r.id), srv = { d: data, x: !!r.deleted, u: r.updated_at };
      if (!l) { rows.push({ col, id: r.id, data, deleted: srv.x, updated_at: r.updated_at }); return true; }
      const clean = () => { const ch = !!l.deleted !== srv.x || !Y.eq(l.data, data); l.data = data; l.deleted = srv.x; l.updated_at = r.updated_at; delete l._dirty; delete l._b; return ch; };
      if (!l._dirty) return clean();
      if (!!l.deleted === srv.x && (srv.x || Y.eq(l.data, data))) return clean();            /* rovnaký výsledok na oboch stranách */
      const b = l._b;
      if (b && (b.u === r.updated_at || (b.x === srv.x && Y.eq(b.d, data)))) { b.u = r.updated_at; return false; }   /* na serveri sa nič nezmenilo, platí moja úprava */
      const mineNewer = Date.parse(l.updated_at) >= Date.parse(at);
      if (l.deleted || srv.x) {
        const lost = mineNewer ? (srv.x ? null : data) : (l.deleted ? null : l.data);
        if (lost) Y.conflict({ ns, col, id: r.id, data: lost, title: Y.titleOf(lost), why: 'zmazané' });
        if (!mineNewer) return clean();
        l._b = srv; return false;
      }
      const m = Y.merge(b && !b.x ? b.d : undefined, l.data, data, mineNewer);
      if (m.lost) { const lost = mineNewer ? data : l.data; Y.conflict({ ns, col, id: r.id, data: lost, title: Y.titleOf(lost), why: 'upravené' }); }
      if (Y.eq(m.data, data)) return clean();
      l.data = m.data; l._b = srv; if (!mineNewer) l.updated_at = at; l._dirty = ++ver; return true;
    }
    async function work() {
      if (!D.cfg()) return; if (!D.session()) { stat(); return; }
      stat('sync', 'Synchronizuje sa…');
      try {
        const sh = shared(), pre = sh ? ns + ':' : '', target = D.cfg().url + '|' + (sh ? g.TMSAuth.uid() + '|' + pre : '');
        /* iný cieľ než naposledy: všetko miestne sa znova porovná a doplní na server */
        if (LS.getItem(K.target) !== target) {
          const legacy = !LS.getItem(K.target) && !sh && LS.getItem(K.last);      /* vlastný projekt modulu zo starej verzie: pokračuje */
          if (!legacy) { await Y.firstBackup(); LS.removeItem(K.last); rows.forEach(r => { if (!r._dirty) r._dirty = ++ver; delete r._b; }); save(); }
          LS.setItem(K.target, target);
        }
        if (D.beforeSync) { try { await D.beforeSync(); } catch (e) {} }
        /* 1) stiahnuť: stránkuje sa posunom, lebo hromadne nahraté riadky majú rovnaký čas; 5 s prekrytie kvôli súbežným zápisom */
        const last = LS.getItem(K.last) ? jget(K.last, NUL) : NUL, from = last === NUL ? NUL : new Date(Date.parse(last) - 5000).toISOString(), t0 = Date.now(); let max = last, any = false;
        for (let off = 0; ; off += 1000) {
          const got = await http('GET', '/rest/v1/docs?select=col,id,data,deleted,updated_at' + (sh ? '&col=like.' + encodeURIComponent(pre + '*') : '') + '&updated_at=gte.' + encodeURIComponent(from) + '&order=updated_at.asc,col.asc,id.asc&limit=1000&offset=' + off) || [];
          got.forEach(r => { any = applyRemote(r, pre) || any; if (r.updated_at > max) max = r.updated_at; });
          if (got.length < 1000) break;
        }
        save(); D.pulled = t0; if (any) emit();
        /* 2) odoslať vlastné zmeny; čas úpravy ide v data._at, lebo updated_at si píše server */
        const dirty = rows.filter(r => r._dirty), sent = new Map(dirty.map(r => [r, r._dirty]));
        const cl = r => ({ col: pre + r.col, id: r.id, data: Object.assign({}, r.data, { _at: r.updated_at }), deleted: !!r.deleted, updated_at: r.updated_at });
        const push = async (b, oc) => http('POST', '/rest/v1/docs?on_conflict=' + oc, b, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        for (let i = 0; i < dirty.length; i += 100) {
          const b = dirty.slice(i, i + 100), body = b.map(cl);
          try { await push(body, ocKey); } catch (e) { if (ocKey === 'user_id,col,id' && /no unique or exclusion constraint/i.test(e.message)) { ocKey = 'col,id'; await push(body, ocKey); } else throw e; }
          b.forEach(r => { if (r._dirty === sent.get(r)) { delete r._dirty; delete r._b; } }); save();
        }
        jset(K.last, max);
        D.status = { state: 'ok', text: 'Uložené', last: Date.now() }; emit('status');
      } catch (e) {
        save();
        if (e.auth) stat('auth', e.message); else if (Y.netErr(e)) { stat('wait', Y.waitText(D.pending())); if (navigator.onLine) { clearTimeout(timer); timer = setTimeout(() => D.sync(), 6000); } }
        else if (Y.missing(e)) stat('err', 'Server ešte nie je pripravený, údaje sú v zariadení'); else stat('err', 'Chyba: ' + (e.message || 'synchronizácia zlyhala'));
      }
    }
    const auto = () => { if (D.cfg() && D.session()) D.sync(); };
    setInterval(() => { if (document.visibilityState === 'visible') auto(); }, 45000);
    g.addEventListener('online', auto); g.addEventListener('focus', auto);
    g.addEventListener('offline', () => { if (D.cfg() && D.session()) stat('wait', Y.waitText(D.pending())); });
    g.addEventListener('storage', e => { if (e.key === K.rows) { rows = jget(K.rows, []); emit(); } });
    Y.add({ ns, status: () => D.status, pending: D.pending, last: () => D.status.last || 0, sync: () => D.sync() });
    stat(); setTimeout(auto, 800);
    return D;
  }
  g.TMSDocs = { create, uuid, made };
})(window);
