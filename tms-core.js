/* Time Management System – spoločná dátová vrstva kalendára.
 *
 * Každý modul zapisuje udalosti do kalendára cez TMS.events:
 *   TMS.events.add({module:3, title:'Odovzdať report', starts_at:'2026-12-12T09:00:00', ends_at:'2026-12-12T10:00:00', remind_min:15})
 *   TMS.events.update(id,{done:true})  ·  TMS.events.remove(id)  ·  TMS.events.list(fromISO,toISO)
 * Údaje sa uložia hneď lokálne (funguje aj offline) a na pozadí sa synchronizujú do Supabase kalendára.
 * Potrebuje tms-sync.js a tms-docs.js (ranný plán, časovač a nastavenia kalendára sú dokumenty, takže sa synchronizujú rovnako).
 * Udalosti z Klima Office (montáže, obhliadky) sa načítajú automaticky ako len na čítanie.
 */
(function (g) {
  'use strict';
  const LS = g.localStorage, Y = g.TMSSync, P = g.TMSDocs.create({ ns: 'tms' });
  const K = { rows: 'tms.events', cfg: 'tms.cal.cfg', sess: 'tms.cal.sess', last: 'tms.cal.last', target: 'tms.cal.target', set: 'tms.cal.set' };
  const jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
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
  const emit = t => { listeners.forEach(f => { try { f(t); } catch (e) {} }); if (t === 'status') Y.changed(); };
  const TMS = { MODS, dstr, uuid, status: { state: 'local', text: 'Len v tomto zariadení' } };
  TMS.on = f => listeners.push(f);

  /* ---------- nastavenia ---------- */
  TMS.settings = () => { const s = Object.assign({ remindDefault: 15, klimaRemind: 60, klima: true, tasks: true, pays: true, envs: true, sum: true, mods: {} }, jget(K.set, {}), P.get('settings', 'cal')); delete s.id; return s; };
  TMS.saveSettings = s => { P.put('settings', Object.assign({}, s, { id: 'cal' })); emit('change'); TMS.pushReminders(); };

  /* ---------- lokálna cache ---------- */
  let rows = jget(K.rows, []);
  let full = false;        /* posledný zápis sa nezmestil do úložiska; na pozadí sa to hlási len raz */
  const save = bg => { const was = full; full = !jset(K.rows, rows); if (full && !(bg && was) && g.alert) g.alert('Úložisko zariadenia je plné, zmena v kalendári sa neuložila. Stiahni si zálohu a uvoľni miesto.'); };
  const now = () => new Date().toISOString();
  const FIELDS = ['id', 'module', 'title', 'notes', 'place', 'starts_at', 'ends_at', 'all_day', 'remind_min', 'done', 'source', 'source_id', 'deleted', 'updated_at'];
  function clean(r) { const o = {}; FIELDS.forEach(f => { if (r[f] !== undefined) o[f] = r[f]; }); return o; }
  let ver = rows.reduce((m, r) => Math.max(m, r._dirty || 0), 0);
  /* volá sa PRED zmenou: zapamätá poslednú zosynchronizovanú verziu, aby sa dala zlúčiť po poliach */
  function touch(r) { if (!r._dirty && r.updated_at) r._b = clean(r); r.updated_at = now(); r._dirty = ++ver; return r; }

  /* po zmene: uložiť, prekresliť, pripomienky, synchronizácia. many() spojí viac zmien do jedného zápisu */
  let hold = 0, dirtyHold = false;
  const changed = () => { if (hold) { dirtyHold = true; return; } save(); emit('change'); TMS.pushReminders(); schedule(); };
  const many = f => { hold++; try { return f(); } finally { if (!--hold && dirtyHold) { dirtyHold = false; changed(); } } };

  TMS.events = {
    get: id => rows.find(r => r.id === id && !r.deleted) || null,
    add(ev) {
      const r = Object.assign({ id: uuid(), module: 0, title: '', notes: '', place: '', all_day: false, remind_min: null, done: false, source: 'manual', source_id: null, deleted: false }, ev);
      if (!r.title || !r.starts_at) throw new Error('Udalosť potrebuje názov a začiatok.');
      if (!r.ends_at) r.ends_at = r.all_day ? r.starts_at : new Date(new Date(r.starts_at).getTime() + 3600000).toISOString();
      r.starts_at = new Date(r.starts_at).toISOString(); r.ends_at = new Date(r.ends_at).toISOString();
      touch(r); rows.push(r); changed(); return r;
    },
    update(id, patch) {
      const r = rows.find(x => x.id === id); if (!r) return null;
      Object.assign(touch(r), patch);
      if (patch.starts_at) r.starts_at = new Date(patch.starts_at).toISOString();
      if (patch.ends_at) r.ends_at = new Date(patch.ends_at).toISOString();
      changed(); return r;
    },
    /* odložená verzia z konfliktu späť do kalendára */
    restore(d) { let r = rows.find(x => x.id === d.id); if (r) touch(r); else { r = { id: d.id }; touch(r); rows.push(r); } FIELDS.forEach(f => { if (f !== 'updated_at' && d[f] !== undefined) r[f] = d[f]; }); r.deleted = false; changed(); },
    restoreAll(l) { let n = 0; many(() => l.forEach(d => { if (!d || !d.id || d.deleted || !d.starts_at) return; const r = rows.find(x => x.id === d.id); if (r && !r.deleted && Y.eq(content(r), content(d))) return; TMS.events.restore(d); n++; })); return n; },
    remove(id) { const r = rows.find(x => x.id === id); if (!r) return; touch(r).deleted = true; changed(); },
    bySource: src => rows.filter(r => !r.deleted && r.source === src),
    /* modul zapíše svoje termíny: want = Map(source_id -> {title, starts_at, ends_at, all_day, remind_min}) */
    fromModule(D, module, want) { many(() => {
      const ex = new Map(TMS.events.bySource(D.ns).map(r => [r.source_id, r]));
      want.forEach((o, sid) => { const r = ex.get(sid);
        if (!r) TMS.events.add(Object.assign({ module, source: D.ns, source_id: sid }, o));
        else if (['title', 'starts_at', 'ends_at', 'all_day'].some(k => r[k] !== o[k])) TMS.events.update(r.id, { title: o.title, starts_at: o.starts_at, ends_at: o.ends_at, all_day: o.all_day }); });
      /* udalosť z iného zariadenia, ku ktorej sem ešte neprišiel jej dokument, sa nemaže */
      ex.forEach((r, sid) => { if (!want.has(sid) && (!D.cfg() || sid.split(':').some(D.known) || Date.parse(r.updated_at) < D.pulled - 120000)) TMS.events.remove(r.id); });
    }); },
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

  /* ---------- ranný plán a bežiaci časovač (spoločné pre všetky zariadenia) ---------- */
  Object.keys(LS).filter(k => /^tms\.plan\.\d{4}-\d\d-\d\d$/.test(k)).forEach(k => { const d = k.slice(9), p = jget(k, null); if (p && !P.known(d)) P.put('plan', Object.assign({}, p, { id: d })); if (P.known(d)) LS.removeItem(k); });
  TMS.plan = { get: d => { const p = P.get('plan', d); return p ? JSON.parse(JSON.stringify(p)) : { items: [] }; }, set: (d, p) => { P.put('plan', Object.assign({}, p, { id: d })); emit('change'); }, days: () => P.list('plan').map(p => p.id).sort() };
  TMS.tasks = day => (TMS.plan.get(day).items || []).map(t => Object.assign({ day }, t));
  TMS.toggleTask = (day, id) => { const p = TMS.plan.get(day), t = (p.items || []).find(x => x.id === id); if (t) { t.done = !t.done; TMS.plan.set(day, p); } };
  P.on(t => { if (t !== 'status') emit('change'); });

  const E = () => g.TMSDocs.create({ ns: 'elsys' });
  if (+LS.getItem('elsys.timer')) { const m = jget('elsys.timer.meta', {}); if (!E().get('timer', 'run')) E().put('timer', { id: 'run', at: +LS.getItem('elsys.timer'), note: m.note || '', project: m.project || '' }); LS.removeItem('elsys.timer'); LS.removeItem('elsys.timer.meta'); }
  TMS.timer = {
    get: () => E().get('timer', 'run'),
    start(note, project) { if (TMS.timer.get()) TMS.timer.stop(); E().put('timer', { id: 'run', at: Date.now(), note: note || '', project: project || '' }); },
    /* záznam má id podľa začiatku, takže zastavenie na dvoch zariadeniach nezapíše hodiny dvakrát */
    stop() { const t = TMS.timer.get(); if (!t) return null; const x = E().put('time', { id: 'tm-' + t.at, date: dstr(), hours: Math.max(0.01, Math.round((Date.now() - t.at) / 36000) / 100), project: t.project || '', note: t.note || 'Stopky' }); E().del('timer', 'run'); return x; },
    drop() { E().del('timer', 'run'); }
  };

  /* ---------- upozornenia: udalosti, platby, prekročené obálky a zhrnutia ---------- */
  const KN = 'tms.notif';   /* { seen: { id: čas prvého zistenia }, done: { id: čas ukázania na webe } } */
  TMS.reminders = function (hours) {
    const s = TMS.settings(), t0 = Date.now(), end = t0 + hours * 36e5, list = [], V = g.TMSPrehlad, N = jget(KN, {}), seen = N.seen || {}; let ch = false;
    TMS.events.list(new Date(t0 - 86400000), new Date(end)).concat(TMS.expand(new Date(t0 - 86400000), new Date(end))).forEach(e => {
      if (e.done || (e.all_day && e.source !== 'manual')) return;
      let rm = e.remind_min; if (rm === null || rm === undefined) rm = e.source === 'klima' ? s.klimaRemind : s.remindDefault;
      if (rm === null || rm < 0) return;
      const st = new Date(e.starts_at), miesto = e.place ? ' · ' + e.place : '';
      if (e.all_day) { const at = new Date(st).setHours(8, 0, 0, 0); if (at >= t0) list.push({ id: e.id + '@' + at, at, title: e.title, body: 'Dnes, celý deň' + miesto }); return; }
      const at = +st - rm * 60000; if (at < t0 - 120000 || +st < t0) return;
      list.push({ id: e.id + '@' + at, at, title: e.title, body: (rm ? 'Začína o ' + rm + ' min' : 'Začína teraz') + ' (' + pad(st.getHours()) + ':' + pad(st.getMinutes()) + ')' + miesto });
    });
    /* čo malo prísť, keď aplikácia nebežala, sa ohlási raz pri prvom zistení */
    const add = (id, at, title, body) => { if (at <= t0) { if (!seen[id]) { seen[id] = t0; ch = true; } at = seen[id]; if (t0 - at > 10 * 60000) return; } else if (at > end) return; list.push({ id, at, title, body }); };
    if (V) {
      const U = V.u, now = U.today(), o8 = d => +new Date(d + 'T08:00:00'), dni = Math.ceil(hours / 24);
      if (s.pays) V.fin.payments(dni).forEach(p => {
        if (p.days >= 0) add('pay:' + p.id, o8(p.date), 'Dnes sa platí: ' + p.name, U.eur(p.amount) + ' · ' + V.modName(p.n));
        if (p.id.slice(0, 2) === 'e:') add('late:' + p.id, o8(U.addDays(p.date, 1)), 'Po splatnosti: ' + p.name, U.eur(p.amount) + ' · splatné ' + U.fdate(p.date));
      });
      if (s.envs && V.can('rozpocet')) V.fin.envelopes().forEach(e => { if (e.p > 100) add('env:' + now.slice(0, 7) + ':' + e.id, 0, 'Prekročená obálka ' + e.c, 'Minuté ' + U.eur(e.spent) + ' z ' + U.eur(e.limit)); });
      if (s.sum) for (let i = 0; i <= dni; i++) { const d = U.addDays(now, i); if (U.mondayOf(d) === d) add('sum:w:' + d, o8(d), 'Zhrnutie minulého týždňa', 'Hodiny, výdavky a splnené ciele nájdeš v časti Dnes.'); if (d.slice(8) === '01') add('sum:m:' + d, o8(d), 'Zhrnutie minulého mesiaca', 'Hodiny, výdavky a splnené ciele nájdeš v časti Dnes.'); }
    }
    if (ch) { for (const k in seen) if (t0 - seen[k] > 70 * 864e5) delete seen[k]; jset(KN, Object.assign(jget(KN, {}), { seen })); }
    return list.sort((a, b) => a.at - b.at);
  };
  const isWin = () => !!(g.klimaTMS && g.klimaTMS.setReminders), isNat = () => !!(g.TMSNative && g.TMSNative.setReminders), webOk = () => 'Notification' in g && Notification.permission === 'granted';
  let web = [];
  async function show(r) {
    try { const sw = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (sw && sw.active) return await sw.showNotification(r.title, { body: r.body, tag: r.id }); } catch (e) {}
    try { const n = new Notification(r.title, { body: r.body, tag: r.id }); n.onclick = () => { g.focus(); n.close(); g.location.href = /^(pay|late|env|sum):/.test(r.id) ? 'hub.html#dnes' : 'calendar.html?hub=1'; }; } catch (e) {}
  }
  /* web: ukáže sa len pri otvorenej stránke, každé upozornenie raz aj pri viacerých kartách */
  function webTick() { const t = Date.now(); web.forEach(r => { if (r.at > t || t - r.at > 10 * 60000) return; const N = jget(KN, {}), done = N.done || (N.done = {}); if (done[r.id]) return; for (const k in done) if (t - done[k] > 40 * 864e5) delete done[k]; done[r.id] = t; jset(KN, N); show(r); }); }
  TMS.pushReminders = function () {
    try { if (isWin()) g.klimaTMS.setReminders(TMS.reminders(36)); else if (isNat()) g.TMSNative.setReminders(TMS.reminders(14 * 24)); else if (webOk()) { web = TMS.reminders(24); webTick(); } } catch (e) { console.warn('Upozornenia:', e); }
  };
  TMS.notify = {
    state: () => isWin() ? 'win' : isNat() ? 'native' : !('Notification' in g) ? 'none' : Notification.permission,
    async enable() { await Notification.requestPermission(); TMS.pushReminders(); },
    test() { const r = { id: 'test:' + Date.now(), at: Date.now(), title: 'Upozornenia fungujú', body: 'Takto ti dá TMS vedieť o udalostiach a platbách.' }; if (isWin()) g.klimaTMS.setReminders([r].concat(TMS.reminders(36))); else if (isNat()) g.TMSNative.setReminders([r].concat(TMS.reminders(14 * 24))); else show(r); }
  };
  /* nová platba alebo výdavok sa prejaví hneď, časový výhľad sa obnovuje aj v appke otvorenej celé dni */
  let pt = null; const pushSoon = () => { clearTimeout(pt); pt = setTimeout(TMS.pushReminders, 1000); };
  setTimeout(() => ['rozpocet', 'stavba'].forEach(ns => { const D = g.TMSDocs.made[ns]; if (D) D.on(t => { if (t !== 'status') pushSoon(); }); }), 800);
  setInterval(TMS.pushReminders, 5 * 60000); setInterval(webTick, 30000);

  /* ---------- Supabase ---------- */
  const auth = () => { const a = g.TMSAuth, c = a && a.cfg && a.cfg(); return c && a.ok() ? { a, c } : null; };
  /* bez vlastného nastavenia sa použije projekt prihlasovania */
  TMS.own = () => jget(K.cfg, null);
  TMS.cfg = () => { const c = TMS.own(); if (c) return c; const x = auth(); return x ? { url: x.c.url, key: x.c.key, auto: true } : null; };
  TMS.setCfg = c => { if (!c) { LS.removeItem(K.cfg); LS.removeItem(K.sess); } else { c.url = String(c.url || '').trim().replace(/\/+$/, ''); c.key = String(c.key || '').trim(); if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(c.url)) throw new Error('Adresa projektu má vyzerať ako https://xxxx.supabase.co'); if (!c.key) throw new Error('Chýba anon (publishable) kľúč.'); jset(K.cfg, { url: c.url, key: c.key }); } setStatus(); };
  /* jedno prihlásenie: ak má kalendár rovnaký Supabase projekt ako prihlasovanie (tms-auth.js), použije sa jeho relácia */
  const gAuth = () => { const x = auth(), c = TMS.own(); return x && (!c || c.url === x.c.url) && !jget(K.sess, null) ? x.a : null; };
  TMS.session = () => jget(K.sess, null) || (gAuth() ? { email: gAuth().email(), shared: true } : null);
  function setStatus(state, text) {
    if (!state) { const c = TMS.cfg(), s = TMS.session(); if (!c) { state = 'local'; text = 'Len v tomto zariadení'; } else if (!s) { state = 'auth'; text = 'Treba sa prihlásiť'; } else { state = 'ok'; text = 'Pripojené'; } }
    TMS.status = { state, text, last: TMS.status && TMS.status.last }; emit('status');
  }
  async function authReq(grant, body) {
    const c = TMS.cfg(); const r = await fetch(c.url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error_description || j.msg || j.message || ('HTTP ' + r.status)), { status: r.status });
    jset(K.sess, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (TMS.session() || {}).email || '' });
    return j;
  }
  TMS.signIn = async (email, pw) => { await authReq('password', { email, password: pw }); setStatus(); await TMS.sync(); };
  TMS.signOut = () => { LS.removeItem(K.sess); setStatus(); };
  async function token() {
    const ga = gAuth(); if (ga) return await ga.token();
    let s = TMS.session(); if (!s) throw Object.assign(new Error('Treba sa prihlásiť.'), { auth: true });
    if (s.exp - Date.now() < 60000) { try { await authReq('refresh_token', { refresh_token: s.refresh }); s = TMS.session(); } catch (e) { if (!e.status || e.status >= 500) throw e; /* výpadok siete neodhlasuje */ LS.removeItem(K.sess); throw Object.assign(new Error('Prihlásenie vypršalo, prihlás sa znova.'), { auth: true }); } }
    return s.access;
  }
  async function http(method, path, body, extra) {
    const c = TMS.cfg(), tok = await token();
    const r = await fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, extra || {}), body: body ? JSON.stringify(body) : undefined });
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((j && (j.message || j.hint)) || txt || ('HTTP ' + r.status)), { status: r.status });
    return j;
  }
  let cur = null, next = null, timer = null;
  function schedule() { if (!TMS.cfg() || !TMS.session()) return; clearTimeout(timer); timer = setTimeout(() => TMS.sync(), 1500); }
  TMS.pending = () => rows.reduce((n, r) => n + (r._dirty ? 1 : 0), 0);
  /* volanie počas bežiacej synchronizácie počká a spustí ešte jednu */
  TMS.sync = () => { if (!cur) return cur = work().finally(() => { cur = null; }); return next || (next = cur.then(() => { next = null; return TMS.sync(); })); };
  const content = r => { const o = clean(r); delete o.updated_at; return o; };
  function applyRemote(x) {
    const r = clean(x); r.starts_at = new Date(r.starts_at).toISOString(); r.ends_at = new Date(r.ends_at || r.starts_at).toISOString();
    const l = rows.find(y => y.id === r.id); if (!l) { rows.push(r); return true; }
    const take = () => { const ch = !Y.eq(content(l), content(r)); Object.assign(l, r); delete l._dirty; delete l._b; return ch; };
    if (!l._dirty || Y.eq(content(l), content(r))) return take();
    const b = l._b; if (b && (b.updated_at === r.updated_at || Y.eq(content(b), content(r)))) { b.updated_at = r.updated_at; return false; }
    const mineNewer = Date.parse(l.updated_at) >= Date.parse(r.updated_at), keep = d => Y.conflict({ ns: 'tms.events', col: 'events', id: r.id, data: content(d), title: d.title, why: l.deleted || r.deleted ? 'zmazané' : 'upravené' });
    if (!!l.deleted !== !!r.deleted) { if (mineNewer) { if (!r.deleted) keep(r); l._b = r; return false; } if (!l.deleted) keep(l); return take(); }
    const m = Y.merge(b ? content(b) : undefined, content(l), content(r), mineNewer); if (m.lost) keep(mineNewer ? r : l);
    if (Y.eq(m.data, content(r))) return take();
    Object.assign(l, m.data); l._b = r; l._dirty = ++ver; return true;
  }
  /* rovnaký termín zapísaný z dvoch zariadení ostane raz (všade vyhrá menšie id) */
  function dedupe() {
    const m = new Map(); let ch = false;
    rows.forEach(r => { if (r.deleted || !r.source_id || r.source === 'manual') return; const k = r.source + '|' + r.source_id, o = m.get(k); if (!o) return m.set(k, r); const lose = o.id < r.id ? r : o; if (lose === o) m.set(k, r); touch(lose).deleted = true; ch = true; });
    return ch;
  }
  async function work() {
    if (!TMS.cfg()) return; if (!TMS.session()) { setStatus(); return; }
    setStatus('sync', 'Synchronizuje sa…');
    try {
      const target = TMS.cfg().url + '|' + (gAuth() ? gAuth().uid() : '');
      if (LS.getItem(K.target) !== target) {
        if (LS.getItem(K.target) || gAuth() || !LS.getItem(K.last)) { await Y.firstBackup(); LS.removeItem(K.last); rows.forEach(r => { if (!r._dirty) r._dirty = ++ver; delete r._b; }); save(true); }
        LS.setItem(K.target, target);
      }
      const NUL = '1970-01-01T00:00:00Z', last = LS.getItem(K.last) ? jget(K.last, NUL) : NUL, from = last === NUL ? NUL : new Date(Date.parse(last) - 5000).toISOString(); const all = []; let max = last, ch = false;
      for (let off = 0; ; off += 950) {   /* stránky sa prekrývajú a zapíšu sa naraz, dôvod je v tms-docs.js */
        const got = await http('GET', '/rest/v1/events?select=*&updated_at=gte.' + encodeURIComponent(from) + '&order=updated_at.asc,id.asc&limit=1000&offset=' + off) || [];
        all.push(...got); if (got.length < 1000) break;
      }
      all.forEach(r => { ch = applyRemote(r) || ch; if (r.updated_at > max) max = r.updated_at; });
      ch = dedupe() || ch; save(true); if (ch) emit('change');
      const dirty = rows.filter(r => r._dirty), sent = new Map(dirty.map(r => [r, r._dirty]));
      for (let i = 0; i < dirty.length; i += 100) {
        const b = dirty.slice(i, i + 100);
        await http('POST', '/rest/v1/events?on_conflict=id', b.map(clean), { Prefer: 'resolution=merge-duplicates,return=minimal' });
        b.forEach(r => { if (r._dirty === sent.get(r)) { delete r._dirty; delete r._b; } }); save(true);
      }
      if (full) return setStatus('err', 'Úložisko zariadenia je plné, nové udalosti sa v ňom neuložili');
      jset(K.last, max);
      TMS.status = { state: 'ok', text: 'Uložené', last: Date.now() }; emit('status'); TMS.pushReminders();
    } catch (e) {
      save(true);
      if (e.auth) setStatus('auth', e.message); else if (Y.netErr(e)) { setStatus('wait', Y.waitText(TMS.pending())); if (navigator.onLine) { clearTimeout(timer); timer = setTimeout(() => TMS.sync(), 6000); } }
      else if (Y.missing(e)) setStatus('err', 'Server ešte nie je pripravený, údaje sú v zariadení'); else setStatus('err', 'Chyba: ' + (e.message || 'synchronizácia zlyhala'));
    }
  }
  const auto = () => { if (TMS.cfg() && TMS.session()) TMS.sync(); };
  setInterval(() => { if (document.visibilityState === 'visible') auto(); }, 45000);
  g.addEventListener('online', auto); g.addEventListener('focus', auto);
  g.addEventListener('offline', () => { if (TMS.cfg() && TMS.session()) setStatus('wait', Y.waitText(TMS.pending())); });
  g.addEventListener('storage', e => { if (e.key === K.rows) { rows = jget(K.rows, []); emit('change'); } });
  Y.add({ ns: 'kalendar', status: () => TMS.status, pending: TMS.pending, last: () => TMS.status.last || 0, sync: () => TMS.sync() });
  setStatus();
  setTimeout(() => { TMS.pushReminders(); auto(); }, 800);
  /* montáže z Klima Office sa na tejto stránke sťahujú na pozadí (tms-klima.js) */
  g.addEventListener('klima-change', () => { emit('change'); TMS.pushReminders(); });
  g.TMS = TMS;
})(window);
