/* Time Management System – spoločná dátová vrstva kalendára.
 *
 * Každý modul zapisuje udalosti do kalendára cez TMS.events:
 *   TMS.events.add({module:3, title:'Odovzdať report', starts_at:'2026-12-12T09:00:00', ends_at:'2026-12-12T10:00:00', remind_min:15})
 *   TMS.events.update(id,{done:true})  ·  TMS.events.remove(id)  ·  TMS.events.list(fromISO,toISO)
 * Údaje sa uložia hneď lokálne (funguje aj offline) a na pozadí sa synchronizujú do Supabase kalendára.
 * Udalosti z Klima Office (montáže, obhliadky) sa načítajú automaticky ako len na čítanie.
 */
(function (g) {
  'use strict';
  const LS = g.localStorage;
  const K = { rows: 'tms.events', cfg: 'tms.cal.cfg', sess: 'tms.cal.sess', last: 'tms.cal.last', set: 'tms.cal.set' };
  const jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const uuid = () => (g.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const MODS = [
    { n: 0, name: 'Iné', a: '#94a3b8', b: '#64748b' },
    { n: 1, name: 'Súkromný čas', a: '#c084fc', b: '#7c3aed' },
    { n: 2, name: 'Klima Office', a: '#22d3ee', b: '#3b82f6' },
    { n: 3, name: 'Práca ElsysPro', a: '#fbbf24', b: '#f97316' },
    { n: 4, name: 'Stavba novodomu', a: '#34d399', b: '#16a34a' },
    { n: 5, name: 'Kalendár', a: '#fb7185', b: '#e11d48' },
    { n: 6, name: 'Rozpočet', a: '#a3e635', b: '#65a30d' }
  ];
  const pad = n => String(n).padStart(2, '0');
  const dstr = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const listeners = [];
  const emit = t => listeners.forEach(f => { try { f(t); } catch (e) {} });
  const TMS = { MODS, dstr, uuid, status: { state: 'local', text: 'Len v tomto zariadení' } };
  TMS.on = f => listeners.push(f);

  /* ---------- nastavenia ---------- */
  TMS.settings = () => Object.assign({ remindDefault: 15, klimaRemind: 60, klima: true, tasks: true, mods: {} }, jget(K.set, {}));
  TMS.saveSettings = s => { jset(K.set, s); emit('change'); TMS.pushReminders(); };

  /* ---------- lokálna cache ---------- */
  let rows = jget(K.rows, []);
  const save = () => jset(K.rows, rows);
  const now = () => new Date().toISOString();
  const FIELDS = ['id', 'module', 'title', 'notes', 'place', 'starts_at', 'ends_at', 'all_day', 'remind_min', 'done', 'source', 'source_id', 'deleted', 'updated_at'];
  function clean(r) { const o = {}; FIELDS.forEach(f => { if (r[f] !== undefined) o[f] = r[f]; }); return o; }
  let ver = 0;
  function touch(r) { r.updated_at = now(); r._dirty = ++ver; }

  TMS.events = {
    get: id => rows.find(r => r.id === id && !r.deleted) || null,
    add(ev) {
      const r = Object.assign({ id: uuid(), module: 0, title: '', notes: '', place: '', all_day: false, remind_min: null, done: false, source: 'manual', source_id: null, deleted: false }, ev);
      if (!r.title || !r.starts_at) throw new Error('Udalosť potrebuje názov a začiatok.');
      if (!r.ends_at) r.ends_at = r.all_day ? r.starts_at : new Date(new Date(r.starts_at).getTime() + 3600000).toISOString();
      r.starts_at = new Date(r.starts_at).toISOString(); r.ends_at = new Date(r.ends_at).toISOString();
      touch(r); rows.push(r); save(); emit('change'); TMS.pushReminders(); schedule(); return r;
    },
    update(id, patch) {
      const r = rows.find(x => x.id === id); if (!r) return null;
      Object.assign(r, patch);
      if (patch.starts_at) r.starts_at = new Date(patch.starts_at).toISOString();
      if (patch.ends_at) r.ends_at = new Date(patch.ends_at).toISOString();
      touch(r); save(); emit('change'); TMS.pushReminders(); schedule(); return r;
    },
    remove(id) { const r = rows.find(x => x.id === id); if (!r) return; r.deleted = true; touch(r); save(); emit('change'); TMS.pushReminders(); schedule(); },
    bySource: src => rows.filter(r => !r.deleted && r.source === src),
    /* všetky udalosti prekrývajúce interval [from,to) vrátane Klima Office; zoradené podľa začiatku */
    list(from, to, opt) {
      opt = opt || {}; const f = +new Date(from), t = +new Date(to), s = TMS.settings();
      const own = rows.filter(r => !r.deleted && +new Date(r.starts_at) < t && Math.max(+new Date(r.ends_at), +new Date(r.starts_at)) >= f);
      const kl = (s.klima && opt.klima !== false) ? TMS.klimaEvents().filter(r => +new Date(r.starts_at) < t && +new Date(r.ends_at) >= f) : [];
      return own.concat(kl).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
    }
  };

  /* ---------- opakujúce sa udalosti (uložené v source_id ako rep:<druh>:<do>) ---------- */
  TMS.repOf = e => { const m = /^rep:(daily|weekly|monthly|yearly):?(\d{4}-\d{2}-\d{2})?$/.exec(e.source_id || ''); return m ? { k: m[1], until: m[2] || '' } : null; };
  /* n-tý výskyt; 31. v kratšom mesiaci padne na posledný deň */
  function occurrence(s0, kind, n) {
    const d = new Date(s0);
    if (kind === 'daily') d.setDate(d.getDate() + n);
    else if (kind === 'weekly') d.setDate(d.getDate() + 7 * n);
    else { d.setDate(1); if (kind === 'monthly') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n); d.setDate(Math.min(s0.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    return d;
  }
  /* ďalšie výskyty v intervale [a,b); prvý (uložený) vracia events.list */
  TMS.expand = function (a, b) {
    const out = [], STEP = { daily: 1, weekly: 7, monthly: 31, yearly: 366 };
    rows.forEach(e => {
      const r = !e.deleted && TMS.repOf(e); if (!r) return;
      const s0 = new Date(e.starts_at), dur = +new Date(e.ends_at) - +s0, until = r.until ? new Date(r.until + 'T23:59:59') : null;
      /* preskočí výskyty dávno pred intervalom, aby nezmizli ani roky staré série */
      let n = Math.max(1, Math.floor((+a - +s0 - dur) / (STEP[r.k] * 864e5)) - 1);
      for (let guard = 0; guard < 2000; guard++, n++) {
        const d = occurrence(s0, r.k, n);
        if (d >= b || (until && d > until)) break;
        if (+d + dur <= +a) continue;
        out.push(Object.assign({}, e, { id: e.id + '@' + dstr(d), starts_at: d.toISOString(), ends_at: new Date(+d + dur).toISOString(), virt: e.id }));
      }
    });
    return out;
  };

  /* ---------- import z Klima Office (číta jeho lokálnu cache) ---------- */
  function lsList(col) {
    const out = [], pre = 'klimaoffice:' + col + '/';
    try { for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k.startsWith(pre)) { try { out.push(JSON.parse(LS.getItem(k))); } catch (e) {} } } } catch (e) {}
    return out;
  }
  const hrs = v => parseFloat(String(v || '').replace(',', '.')) || 2;
  function mk(date, time, dur) {
    const allDay = !time; const start = new Date(date + 'T' + (time || '00:00') + ':00');
    if (isNaN(+start)) return null;
    const end = allDay ? new Date(start.getTime() + 86400000 - 1) : new Date(start.getTime() + hrs(dur) * 3600000);
    return { starts_at: start.toISOString(), ends_at: end.toISOString(), all_day: allDay };
  }
  TMS.klimaEvents = function () {
    const out = [];
    lsList('montaze').forEach(m => {
      if (!m || !m.plannedDate) return; const t = mk(m.plannedDate, m.plannedTime, m.plannedDur); if (!t) return;
      const c = m.customer || {};
      out.push(Object.assign({ id: 'k-mo-' + m.id, module: 2, title: 'Montáž – ' + (c.name || 'bez mena'), place: c.address || '', notes: [c.phone ? 'Tel.: ' + c.phone : '', m.number ? 'Zákazka č. ' + m.number : ''].filter(Boolean).join('\n'), done: m.status === 'hotova', source: 'klima', remind_min: null, readonly: true }, t));
    });
    const TY = { obhliadka: 'Obhliadka', montaz: 'Montáž', ine: 'Udalosť' };
    lsList('events').forEach(e => {
      if (!e || !e.date) return; const t = mk(e.date, e.time, e.dur); if (!t) return;
      out.push(Object.assign({ id: 'k-ev-' + e.id, module: 2, title: [TY[e.type] || 'Udalosť', e.title, e.customer].filter(Boolean).join(' – '), place: e.place || '', notes: e.note || '', done: false, source: 'klima', remind_min: null, readonly: true }, t));
    });
    return out;
  };

  /* ---------- úlohy z rannom pláne ---------- */
  TMS.tasks = day => { const p = jget('tms.plan.' + day, { items: [] }); return (p.items || []).map(t => Object.assign({ day }, t)); };
  TMS.toggleTask = (day, id) => { const p = jget('tms.plan.' + day, { items: [] }); const t = (p.items || []).find(x => x.id === id); if (t) { t.done = !t.done; jset('tms.plan.' + day, p); emit('change'); } };

  /* ---------- pripomienky pre Windows ---------- */
  TMS.pushReminders = function () {
    if (!g.klimaTMS || !g.klimaTMS.setReminders) return;
    const s = TMS.settings(), t0 = Date.now(), list = [];
    const a = new Date(t0 - 86400000), b = new Date(t0 + 36 * 3600000);
    TMS.events.list(a, b).concat(TMS.expand(a, b)).forEach(e => {
      if (e.done || e.all_day) return;
      let rm = e.remind_min; if (rm === null || rm === undefined) rm = e.source === 'klima' ? s.klimaRemind : s.remindDefault;
      if (rm === null || rm < 0) return;
      const at = +new Date(e.starts_at) - rm * 60000; if (at < t0 - 120000 || +new Date(e.starts_at) < t0) return;
      const st = new Date(e.starts_at);
      list.push({ id: e.id + '@' + at, at, title: e.title, body: (rm ? 'Začína o ' + rm + ' min' : 'Začína teraz') + ' (' + pad(st.getHours()) + ':' + pad(st.getMinutes()) + ')' + (e.place ? ' · ' + e.place : '') });
    });
    try { g.klimaTMS.setReminders(list); } catch (e) {}
  };

  /* ---------- Supabase ---------- */
  TMS.cfg = () => jget(K.cfg, null);
  TMS.setCfg = c => { if (!c) { LS.removeItem(K.cfg); LS.removeItem(K.sess); LS.removeItem(K.last); } else { c.url = String(c.url || '').trim().replace(/\/+$/, ''); c.key = String(c.key || '').trim(); if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(c.url)) throw new Error('Adresa projektu má vyzerať ako https://xxxx.supabase.co'); if (!c.key) throw new Error('Chýba anon (publishable) kľúč.'); jset(K.cfg, c); } setStatus(); };
  /* jedno prihlásenie: ak má modul rovnaký Supabase projekt ako prihlasovanie (tms-auth.js), použije sa jeho relácia */
  const gAuth = () => { const a = g.TMSAuth, c = TMS.cfg(), ac = a && a.cfg && a.cfg(); return a && c && ac && ac.url === c.url && ac.key === c.key && a.ok() && !jget(K.sess, null) ? a : null; };
  TMS.session = () => jget(K.sess, null) || (gAuth() ? { email: gAuth().email(), shared: true } : null);
  function setStatus(state, text) {
    if (!state) { const c = TMS.cfg(), s = TMS.session(); if (!c) { state = 'local'; text = 'Len v tomto zariadení'; } else if (!s) { state = 'auth'; text = 'Treba sa prihlásiť'; } else { state = 'ok'; text = 'Pripojené'; } }
    TMS.status = { state, text, last: TMS.status && TMS.status.last }; emit('status');
  }
  async function authReq(grant, body) {
    const c = TMS.cfg(); const r = await fetch(c.url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.msg || j.message || ('HTTP ' + r.status));
    jset(K.sess, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (TMS.session() || {}).email || '' });
    return j;
  }
  TMS.signIn = async (email, pw) => { await authReq('password', { email, password: pw }); setStatus(); await TMS.sync(); };
  TMS.signOut = () => { LS.removeItem(K.sess); setStatus(); };
  async function token() {
    const ga = gAuth(); if (ga) return await ga.token();
    let s = TMS.session(); if (!s) throw Object.assign(new Error('Treba sa prihlásiť.'), { auth: true });
    if (s.exp - Date.now() < 60000) { try { await authReq('refresh_token', { refresh_token: s.refresh }); s = TMS.session(); } catch (e) { LS.removeItem(K.sess); throw Object.assign(new Error('Prihlásenie vypršalo, prihlás sa znova.'), { auth: true }); } }
    return s.access;
  }
  async function http(method, path, body, extra) {
    const c = TMS.cfg(), tok = await token();
    const r = await fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, extra || {}), body: body ? JSON.stringify(body) : undefined });
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) { const m = (j && (j.message || j.hint)) || txt || ('HTTP ' + r.status); throw Object.assign(new Error(/relation .*events|schema cache/i.test(m) ? 'V Supabase ešte nebeží súbor kalendar-supabase.sql.' : m), { status: r.status }); }
    return j;
  }
  let busy = false, timer = null;
  function schedule() { if (!TMS.cfg() || !TMS.session()) return; clearTimeout(timer); timer = setTimeout(() => TMS.sync(), 1500); }
  TMS.sync = async function () {
    if (busy || !TMS.cfg()) return; if (!TMS.session()) { setStatus(); return; }
    busy = true; setStatus('sync', 'Synchronizujem…');
    try {
      const dirty = rows.filter(r => r._dirty); const sent = new Map(dirty.map(r => [r.id, r._dirty]));
      for (let i = 0; i < dirty.length; i += 100) await http('POST', '/rest/v1/events?on_conflict=id', dirty.slice(i, i + 100).map(clean), { Prefer: 'resolution=merge-duplicates,return=minimal' });
      rows.forEach(r => { if (sent.has(r.id) && r._dirty === sent.get(r.id)) delete r._dirty; });
      let last = jget(K.last, '1970-01-01T00:00:00Z'), more = true, guard = 0;
      while (more && guard++ < 50) {
        const got = await http('GET', '/rest/v1/events?select=*&updated_at=gt.' + encodeURIComponent(last) + '&order=updated_at.asc&limit=1000');
        (got || []).forEach(r => { const l = rows.find(x => x.id === r.id); const rr = clean(r); if (!l) rows.push(rr); else if (!l._dirty) Object.assign(l, rr); if (r.updated_at > last) last = r.updated_at; });
        more = got && got.length === 1000;
      }
      jset(K.last, last); save();
      TMS.status = { state: 'ok', text: 'Synchronizované', last: Date.now() }; emit('status'); emit('change'); TMS.pushReminders();
    } catch (e) { setStatus(e.auth ? 'auth' : 'err', e.message || 'Chyba synchronizácie'); }
    busy = false;
  };
  setInterval(() => { if (TMS.cfg() && TMS.session()) TMS.sync(); }, 90000);
  g.addEventListener('online', () => TMS.sync()); g.addEventListener('focus', () => { if (TMS.cfg() && TMS.session()) TMS.sync(); });
  g.addEventListener('storage', e => { if (e.key === K.rows) { rows = jget(K.rows, []); emit('change'); } });
  setStatus();
  setTimeout(() => { TMS.pushReminders(); TMS.sync(); }, 800);
  g.TMS = TMS;
})(window);
