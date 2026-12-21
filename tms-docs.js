/* TMS dokumentová databáza – spoločná vrstva pre moduly (každý modul má vlastný Supabase projekt).
 *   const D = TMSDocs.create({ns:'stavba', bucket:'stavba-photos'});
 *   D.list('tasks') · D.get(col,id) · D.put(col,obj) · D.del(col,id) · D.sync() · D.signIn(e,p) · D.photoBlobUrl(path)
 * Offline-first: lokálna cache v localStorage, push zmenených riadkov a pull podľa updated_at (last-write-wins). */
(function (g) {
  'use strict';
  const LS = g.localStorage, jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) { g.alert && g.alert('Úložisko zariadenia je plné. Pripoj Supabase, aby sa fotky ukladali na server.'); } };
  const uuid = () => (g.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  function create(o) {
    const ns = o.ns, bucket = o.bucket || (ns + '-files'), K = { rows: ns + '.docs', cfg: ns + '.cfg', sess: ns + '.sess', last: ns + '.last' };
    const D = { uuid, status: { state: 'local', text: 'Len v tomto zariadení' } }, ls = [];
    const emit = t => ls.forEach(f => { try { f(t || 'change'); } catch (e) {} });
    D.on = f => ls.push(f);
    let rows = jget(K.rows, []), ver = 0;
    const save = () => jset(K.rows, rows), now = () => new Date().toISOString();
    const find = (c, i) => rows.find(r => r.col === c && r.id === i);
    D.list = c => rows.filter(r => r.col === c && !r.deleted).map(r => r.data);
    D.get = (c, i) => { const r = find(c, i); return r && !r.deleted ? r.data : null; };
    D.put = (c, d) => { d = Object.assign({}, d); if (!d.id) d.id = uuid(); let r = find(c, d.id); if (!r) { r = { col: c, id: d.id }; rows.push(r); } r.data = d; r.deleted = false; r.updated_at = now(); r._dirty = ++ver; save(); emit(); sched(); return d; };
    D.del = (c, i) => { const r = find(c, i); if (!r) return; r.deleted = true; r.updated_at = now(); r._dirty = ++ver; save(); emit(); sched(); };
    D.cfg = () => jget(K.cfg, null);
    D.setCfg = c => { if (!c) { [K.cfg, K.sess, K.last].forEach(k => LS.removeItem(k)); } else { c.url = String(c.url || '').trim().replace(/\/+$/, ''); c.key = String(c.key || '').trim(); if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(c.url)) throw new Error('Adresa projektu má vyzerať ako https://xxxx.supabase.co'); if (!c.key) throw new Error('Chýba anon (publishable) kľúč.'); jset(K.cfg, c); } stat(); };
    /* jedno prihlásenie: ak má modul rovnaký Supabase projekt ako prihlasovanie (tms-auth.js), použije sa jeho relácia */
    const gAuth = () => { const a = g.TMSAuth, c = D.cfg(), ac = a && a.cfg && a.cfg(); return a && c && ac && ac.url === c.url && ac.key === c.key && a.ok() && !jget(K.sess, null) ? a : null; };
    D.session = () => jget(K.sess, null) || (gAuth() ? { email: gAuth().email(), shared: true } : null);
    function stat(state, text) {
      if (!state) { const c = D.cfg(), s = D.session(); if (!c) { state = 'local'; text = 'Len v tomto zariadení'; } else if (!s) { state = 'auth'; text = 'Treba sa prihlásiť'; } else { state = 'ok'; text = 'Pripojené'; } }
      D.status = { state, text, last: D.status && D.status.last }; emit('status');
    }
    async function authReq(grant, body) {
      const c = D.cfg(); const r = await fetch(c.url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.msg || j.message || ('HTTP ' + r.status));
      jset(K.sess, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (D.session() || {}).email || '' }); return j;
    }
    D.signIn = async (e, p) => { await authReq('password', { email: e, password: p }); stat(); await D.sync(); };
    D.signOut = () => { LS.removeItem(K.sess); stat(); };
    async function token() {
      const ga = gAuth(); if (ga) return await ga.token();
      let s = D.session(); if (!s) throw Object.assign(new Error('Treba sa prihlásiť.'), { auth: true });
      if (s.exp - Date.now() < 60000) { try { await authReq('refresh_token', { refresh_token: s.refresh }); s = D.session(); } catch (e) { LS.removeItem(K.sess); throw Object.assign(new Error('Prihlásenie vypršalo, prihlás sa znova.'), { auth: true }); } }
      return s.access;
    }
    async function raw(method, path, body, headers) { const c = D.cfg(), t = await token(); return fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + t }, headers || {}), body }); }
    async function http(method, path, body, extra) {
      const r = await raw(method, path, body ? JSON.stringify(body) : undefined, Object.assign({ 'Content-Type': 'application/json' }, extra || {}));
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
      if (!r.ok) { const m = (j && (j.message || j.hint)) || txt || ('HTTP ' + r.status); throw Object.assign(new Error(/relation .*docs|schema cache/i.test(m) ? 'V Supabase ešte nebeží SQL súbor modulu.' : m), { status: r.status }); }
      return j;
    }
    /* súbory (Supabase Storage) */
    D.canUpload = () => !!(D.cfg() && D.session());
    D.upload = async (path, blob) => { const r = await raw('POST', '/storage/v1/object/' + bucket + '/' + path, blob, { 'Content-Type': blob.type || 'application/octet-stream', 'x-upsert': 'true' }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || j.error || ('Nahratie zlyhalo (HTTP ' + r.status + ')')); } };
    const urlCache = {};
    D.fileUrl = async path => { if (urlCache[path]) return urlCache[path]; const r = await raw('GET', '/storage/v1/object/authenticated/' + bucket + '/' + path); if (!r.ok) throw new Error('Súbor sa nepodarilo načítať.'); return (urlCache[path] = URL.createObjectURL(await r.blob())); };
    D.removeFile = path => raw('DELETE', '/storage/v1/object/' + bucket + '/' + path).catch(() => {});
    let busy = false, timer = null, ocKey = 'user_id,col,id';
    function sched() { if (!D.cfg() || !D.session()) return; clearTimeout(timer); timer = setTimeout(() => D.sync(), 1500); }
    D.beforeSync = null; /* hook: async funkcia, napr. nahratie čakajúcich fotiek */
    D.sync = async function () {
      if (busy || !D.cfg()) return; if (!D.session()) { stat(); return; }
      busy = true; stat('sync', 'Synchronizujem…');
      try {
        if (D.beforeSync) { try { await D.beforeSync(); } catch (e) {} }
        const dirty = rows.filter(r => r._dirty), sent = new Map(dirty.map(r => [r.col + '/' + r.id, r._dirty]));
        const cl = r => ({ col: r.col, id: r.id, data: r.data, deleted: !!r.deleted, updated_at: r.updated_at });
        /* spoločný projekt: kľúč (user_id,col,id), aby si používatelia nekolidovali; starý projekt: (col,id) */
        const push = async (b, oc) => http('POST', '/rest/v1/docs?on_conflict=' + oc, b, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        for (let i = 0; i < dirty.length; i += 100) {
          const b = dirty.slice(i, i + 100).map(cl);
          try { await push(b, ocKey); } catch (e) { if (ocKey === 'user_id,col,id' && /no unique or exclusion constraint/i.test(e.message)) { ocKey = 'col,id'; await push(b, ocKey); } else throw e; }
        }
        rows.forEach(r => { const k = r.col + '/' + r.id; if (sent.has(k) && r._dirty === sent.get(k)) delete r._dirty; });
        let last = jget(K.last, '1970-01-01T00:00:00Z'), more = true, guard = 0;
        while (more && guard++ < 100) {
          const got = await http('GET', '/rest/v1/docs?select=col,id,data,deleted,updated_at&updated_at=gt.' + encodeURIComponent(last) + '&order=updated_at.asc&limit=1000');
          (got || []).forEach(r => { const l = find(r.col, r.id); if (!l) rows.push({ col: r.col, id: r.id, data: r.data, deleted: r.deleted, updated_at: r.updated_at }); else if (!l._dirty) { l.data = r.data; l.deleted = r.deleted; l.updated_at = r.updated_at; } if (r.updated_at > last) last = r.updated_at; });
          more = got && got.length === 1000;
        }
        jset(K.last, last); save();
        D.status = { state: 'ok', text: 'Synchronizované', last: Date.now() }; emit('status'); emit();
      } catch (e) { stat(e.auth ? 'auth' : 'err', e.message || 'Chyba synchronizácie'); }
      busy = false;
    };
    setInterval(() => { if (D.cfg() && D.session()) D.sync(); }, 90000);
    g.addEventListener('online', () => D.sync()); g.addEventListener('focus', () => { if (D.cfg() && D.session()) D.sync(); });
    g.addEventListener('storage', e => { if (e.key === K.rows) { rows = jget(K.rows, []); emit(); } });
    stat(); setTimeout(() => D.sync(), 800);
    return D;
  }
  g.TMSDocs = { create, uuid };
})(window);
