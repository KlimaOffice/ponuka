/* Spoločné výpočty naprieč modulmi: financie, hodiny, návyky, ciele, upozornenia a zhrnutie obdobia.
 * Len číta dokumenty modulov. Používa ju Rozpočet (F = TMSPrehlad.fin), hub (Dnes), prehlad.html, moduly (dátumy, návyky) a pripomienky (tms-core.js).
 * Číslo má tak všade rovnakú hodnotu, lebo sa počíta na jednom mieste. */
(function (g) {
  'use strict';
  const LS = g.localStorage, V = {};

  /* ---------- dátumy, čísla, texty ---------- */
  const pad = n => String(n).padStart(2, '0');
  const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ds(new Date()), noon = s => new Date(s + 'T12:00');
  const addDays = (s, n) => { const d = noon(s); d.setDate(d.getDate() + n); return ds(d); };
  const mondayOf = s => addDays(s, -((noon(s).getDay() + 6) % 7));
  const diffDays = (a, b) => Math.round((noon(a) - noon(b)) / 864e5);
  const addM = (k, n) => { const d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const lastDay = k => k + '-' + pad(new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate());
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const r2 = n => Math.round(n * 100) / 100;
  const eur = n => (Number(n) || 0).toLocaleString('sk-SK', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
  const fdate = s => { if (!s) return ''; const d = noon(s); return d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear(); };
  const hm = h => { const m = Math.round(num(h) * 60); return Math.floor(m / 60) + ':' + pad(m % 60); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const pl = (n, a, b, c) => n + ' ' + (n === 1 ? a : n >= 2 && n <= 4 ? b : c);
  const MN = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];
  const inR = (from, to) => d => { d = (d || '').slice(0, 10); return d >= from && d <= to; };
  const kedy = d => { const n = diffDays(d, today()); return n === 0 ? 'dnes' : n === 1 ? 'zajtra' : n === -1 ? 'včera' : n > 0 ? 'o ' + pl(n, 'deň', 'dni', 'dní') : 'pred ' + pl(-n, 'dňom', 'dňami', 'dňami'); };
  V.u = { pad, ds, today, addDays, mondayOf, diffDays, addM, lastDay, num, r2, eur, fdate, hm, esc, pl, kedy, MN };

  /* ---------- čítanie dokumentov ---------- */
  /* úložisko stránky, inak miestna kópia (nespustí synchronizáciu ďalšieho modulu) */
  const raw = {};
  const L = (ns, col) => {
    const D = g.TMSDocs && g.TMSDocs.made[ns]; if (D) return D.list(col);
    const s = LS.getItem(ns + '.docs') || '[]'; if (!raw[ns] || raw[ns].s !== s) { let r = []; try { r = JSON.parse(s); } catch (e) {} raw[ns] = { s, r }; }
    return raw[ns].r.filter(x => x.col === col && !x.deleted && x.data).map(x => x.data);
  };
  const cfg = ns => L(ns, 'settings').find(x => x.id === 'main') || {};
  const can = k => !g.TMSAuth || !g.TMSAuth.canUse || g.TMSAuth.canUse(k);
  const A = (ns, col) => can(ns) ? L(ns, col) : [];
  V.list = A; V.cfg = cfg; V.can = can;
  V.MOD = { sukromny: 1, klima: 2, elsys: 3, stavba: 4, kalendar: 5, rozpocet: 6, tms: 7 };
  const FILE = { 1: 'sukromny.html', 3: 'elsys.html', 4: 'stavba.html', 5: 'calendar.html', 6: 'rozpocet.html', 7: 'prehlad.html' };
  const MNAME = { 1: 'Súkromný čas', 2: 'Klima Office', 3: 'ElsysPro', 4: 'Stavba', 5: 'Kalendár', 6: 'Rozpočet', 7: 'Prehľad' };
  V.modName = n => MNAME[n] || 'Iné';
  /* open: "zložka", "zložka/id" alebo "zložka/new" */
  V.url = (n, open) => (n === 2 ? (/Electron/i.test(navigator.userAgent) ? 'klima-office.html' : 'app.html') : FILE[n]) + '?hub=1' + (open ? '&open=' + encodeURIComponent(open) : '');

  /* ---------- financie ---------- */
  const F = V.fin = {};
  F.CATS = ['Bývanie', 'Jedlo', 'Doprava', 'Zdravie', 'Zábava', 'Cestovanie', 'Poistenie', 'Úvery', 'Predplatné', 'Stavba', 'Iné'];
  F.S = () => Object.assign({ salary: 0, payDay: 10, klimaOn: 1, klimaShare: 100, stavbaOn: 1, salaryFrom: '2026-01' }, cfg('rozpocet'));
  /* Klima Office: zisk z ukončených montáží a výdavky, rovnako ako v module Obrat a zisk */
  let kc = null;
  const klimaRows = () => {
    if (kc) return kc; setTimeout(() => { kc = null; }, 0);
    const q = {}, m = [], ex = [], rd = k => { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } };
    for (let i = 0; i < LS.length; i++) { const k = LS.key(i) || '', c = /^klimaoffice:(quotes|montaze|expenses)\//.exec(k); if (!c) continue; const d = rd(k); if (!d) continue; if (c[1] === 'quotes') q[d.id] = d; else (c[1] === 'montaze' ? m : ex).push(d); }
    return kc = { ex: ex.map(e => ({ date: e.date || '', amount: +e.amount || 0 })),
      mo: m.filter(x => x.status === 'hotova' && q[x.quoteId]).map(x => { const d = q[x.quoteId]; return { date: (x.startDate || x.completedAt || '').slice(0, 10) || d.date || '', profit: (d.totals && d.totals.profit) || 0, name: (x.customer && x.customer.name) || '' }; }) };
  };
  F.klima = (from, to) => { const r = klimaRows(), f = inR(from, to), mo = r.mo.filter(x => f(x.date)), profit = sum(mo, x => x.profit), exp = sum(r.ex.filter(x => f(x.date)), x => x.amount); return { profit, exp, net: profit - exp, n: mo.length, list: mo }; };
  const ovr = (src, k) => { const o = L('rozpocet', 'ovr').find(x => x.src === src && x.month === k); return o ? num(o.amount) : null; };
  const share = e => (e.share == null ? (cfg('stavba').share == null ? 50 : +cfg('stavba').share) : e.share) / 100;
  F.recFor = k => L('rozpocet', 'recurring').filter(r => { const st = (r.start || '0000-00').slice(0, 7), en = (r.end || '9999-99').slice(0, 7); if (k < st || k > en) return false; return r.freq === 'Ročne' ? k.slice(5, 7) === (r.start || '').slice(5, 7) : true; });
  const day28 = v => pad(Math.min(28, Math.max(1, +v || 1)));
  F.recDate = (r, k) => k + '-' + day28(r.day);
  /* príjmy a výdavky obdobia; k = celý kalendárny mesiac (vtedy platia aj ručne prepísané sumy) */
  F.flow = (from, to, k) => {
    const s = F.S(), f = inR(from, to), ks = []; for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = addM(m, 1)) ks.push(m);
    const salM = m => { const o = ovr('mzda', m); return o != null ? o : m >= (s.salaryFrom || '0000-00') ? num(s.salary) : 0; };
    const salary = sum(ks.filter(m => f(m + '-' + day28(s.payDay))), salM);
    const klimaRaw = F.klima(from, to), klo = k ? ovr('klima', k) : null, klima = s.klimaOn ? (klo != null ? klo : klimaRaw.net * (num(s.klimaShare) / 100)) : 0;
    const tx = L('rozpocet', 'tx').filter(t => f(t.date)), txe = tx.filter(t => t.type !== 'Príjem'), txi = sum(tx.filter(t => t.type === 'Príjem'), t => num(t.amount));
    const rec = [].concat(...ks.map(m => F.recFor(m).filter(r => f(F.recDate(r, m))))), out = rec.filter(r => r.type !== 'Príjem'), recSum = sum(out, r => num(r.amount)), recInc = sum(rec.filter(r => r.type === 'Príjem'), r => num(r.amount));
    const stv = s.stavbaOn ? sum(L('stavba', 'expenses').filter(e => e.paid && f(e.date)), e => num(e.amount) * share(e)) : 0;
    const cat = {}; txe.concat(out).forEach(t => { const c = t.category || 'Iné'; cat[c] = (cat[c] || 0) + num(t.amount); }); if (stv) cat['Stavba'] = (cat['Stavba'] || 0) + stv;
    const income = salary + klima + txi + recInc, exp = sum(Object.keys(cat), c => cat[c]);
    return { k, salary, salaryAuto: !k || ovr('mzda', k) == null, klima, klimaAuto: klo == null, klimaRaw, txi, recInc, income, exp, bal: income - exp, cat, rec, recSum, stv, fixed: recSum };
  };
  F.month = k => F.flow(k + '-01', k + '-31', k);
  F.envelopes = k => { const m = F.month(k || today().slice(0, 7)); return L('rozpocet', 'envelopes').map(e => { const limit = num(e.limit), spent = m.cat[e.category] || 0; return { id: e.id, c: e.category, limit, spent, left: r2(limit - spent), p: limit ? spent / limit * 100 : 0 }; }).filter(e => e.limit > 0).sort((a, b) => b.p - a.p); };
  /* pravidelné platby a nezaplatené faktúry stavby v najbližších dňoch (faktúry aj po splatnosti) */
  F.payments = days => {
    const t = today(), lim = addDays(t, days), out = [];
    if (can('rozpocet')) for (let k = t.slice(0, 7); k <= lim.slice(0, 7); k = addM(k, 1)) F.recFor(k).forEach(r => { const d = F.recDate(r, k); if (r.type !== 'Príjem' && d >= t && d <= lim) out.push({ id: 'r:' + r.id + ':' + d, name: r.name, amount: num(r.amount), date: d, n: 6, url: V.url(6, 'recurring/' + r.id) }); });
    A('stavba', 'expenses').forEach(e => { if (!e.paid && e.due && e.due <= lim) out.push({ id: 'e:' + e.id + ':' + e.due, name: e.title, amount: num(e.amount), date: e.due, n: 4, url: V.url(4, 'expenses/' + e.id) }); });
    return out.map(p => Object.assign(p, { days: diffDays(p.date, t) })).sort((a, b) => a.date < b.date ? -1 : 1);
  };

  /* ---------- hodiny ---------- */
  V.hours = (from, to) => {
    const f = inR(from, to), l = A('elsys', 'time').filter(x => f(x.date)), pr = {}, by = {}; A('elsys', 'projects').forEach(p => { pr[p.id] = p.name; });
    l.forEach(x => { const k = x.project ? pr[x.project] || '(zmazaný projekt)' : 'Bez projektu'; by[k] = (by[k] || 0) + num(x.hours); });
    return { total: r2(sum(l, x => num(x.hours))), by: Object.keys(by).map(k => [k, r2(by[k])]).sort((a, b) => b[1] - a[1]), list: l, days: new Set(l.map(x => x.date)).size };
  };

  /* ---------- návyky ---------- */
  V.HFREQ = ['Každý deň', 'Pracovné dni', 'Víkendy', '1× za týždeň', '2× za týždeň', '3× za týždeň', '4× za týždeň', '5× za týždeň'];
  V.habit = h => {
    const log = new Set(h.log || []), first = [...log].sort()[0], t = today(), wn = +(/^(\d)× za týždeň$/.exec(h.freq || '') || [])[1] || 0;
    const wd = d => noon(d).getDay(), due = d => h.freq === 'Pracovné dni' ? wd(d) > 0 && wd(d) < 6 : h.freq === 'Víkendy' ? wd(d) === 0 || wd(d) === 6 : true;
    const week = w => { let n = 0; for (let i = 0; i < 7; i++) if (log.has(addDays(w, i))) n++; return n; };
    let streak = 0, best = 0, run = 0;
    if (first) {
      if (wn) { const now = mondayOf(t); for (let w = mondayOf(first); w <= now; w = addDays(w, 7)) { if (week(w) >= wn) best = Math.max(best, ++run); else if (w < now) run = 0; } }
      else for (let d = first; d <= t; d = addDays(d, 1)) { if (log.has(d)) best = Math.max(best, ++run); else if (due(d) && d < t) run = 0; }
      streak = run;
    }
    /* úspešnosť v období: splnené z plánovaných dní, najskôr od prvého splnenia */
    const range = (from, to) => { if (to > t) to = t; if (first && from < first) from = first; if (!first || from > to) return { done: 0, of: 0 }; let done = 0, of = 0; for (let d = from; d <= to; d = addDays(d, 1)) { if (log.has(d)) done++; if (due(d)) of++; } if (wn) of = Math.max(1, Math.round((diffDays(to, from) + 1) / 7 * wn)); return { done: Math.min(done, of), of }; };
    const m = range(addDays(t, -29), t);
    return { streak, best, unit: wn ? (streak === 1 ? 'týždeň' : streak >= 2 && streak <= 4 ? 'týždne' : 'týždňov') : (streak === 1 ? 'deň' : streak >= 2 && streak <= 4 ? 'dni' : 'dní'), total: log.size, rate: m.of ? Math.round(m.done / m.of * 100) : 0, range, done: log.has(t), need: !log.has(t) && (wn ? week(mondayOf(t)) < wn : due(t)) };
  };
  V.habitToggle = (id, d) => { const D = g.TMSDocs.create({ ns: 'sukromny' }), h = D.get('habits', id); if (!h) return; const l = (h.log || []).slice(), i = l.indexOf(d || today()); if (i >= 0) l.splice(i, 1); else l.push(d || today()); D.put('habits', Object.assign({}, h, { log: l })); };

  /* ---------- úlohy ---------- */
  const TNS = ['sukromny', 'elsys', 'stavba'];
  V.openTasks = () => [].concat(...TNS.map(ns => A(ns, 'tasks').filter(t => (t.progress || 0) < 100).map(t => ({ n: V.MOD[ns], id: t.id, title: t.title, due: t.due || '', url: V.url(V.MOD[ns], 'tasks/' + t.id) }))));

  /* ---------- úlohy: opakovanie a označenie za hotové ---------- */
  V.REP = ['Neopakuje sa'].concat(g.TMSDocs.REP);
  const isRep = t => g.TMSDocs.REP.indexOf(t.rep) >= 0;
  V.taskInfo = t => isRep(t) ? t.rep.toLowerCase() + (t.ser ? ' · séria ' + t.ser + (t.best > t.ser ? ' (najlepšia ' + t.best + ')' : '') : '') : '';
  V.taskToggle = (D, t) => {
    const done = (t.progress || 0) >= 100, n = D.put('tasks', Object.assign({}, t, { progress: done ? 0 : 100 }));
    if (g.TMSShell) g.TMSShell.toast(done ? 'Úloha je znova otvorená' : isRep(n) ? 'Hotovo. Ďalší termín ' + fdate(n.due) : 'Hotovo', { ms: 5000, undo: () => D.put('tasks', t) });
  };

  /* ---------- ciele zo všetkých modulov ---------- */
  const PER = { 'Týždeň': t => [mondayOf(t), addDays(mondayOf(t), 6)], 'Mesiac': t => [t.slice(0, 7) + '-01', lastDay(t.slice(0, 7))], 'Rok': t => [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'] };
  V.PERIODS = Object.keys(PER).concat('Do termínu');
  V.goals = () => {
    const t = today(), out = [], add = o => { o.p = Math.max(0, Math.min(100, o.p || 0)); o.done = o.p >= 100; o.late = !o.done && !!o.due && o.due < t; out.push(o); };
    A('rozpocet', 'savings').forEach(s => { const tg = num(s.target), sv = num(s.saved), left = Math.max(0, tg - sv), mo = s.deadline ? Math.max(1, diffDays(s.deadline, t) / 30.4) : 0;
      add({ kind: 'Úspora', n: 6, id: s.id, title: s.name, p: tg ? sv / tg * 100 : 0, due: s.deadline || '', s: eur(sv) + ' z ' + eur(tg), tip: left && mo && s.deadline > t ? 'treba ' + eur(left / mo) + ' mesačne' : '', doneAt: s.doneAt, url: V.url(6, 'savings/' + s.id) }); });
    const hod = (id, title, per, target, project, from, due) => { const r = PER[per] ? PER[per](t) : [from || t, due || t], l = V.hours(r[0], r[1]).list, h = sum(l.filter(x => !project || x.project === project), x => num(x.hours)), of = diffDays(r[1], r[0]) + 1, el = Math.min(of, diffDays(t, r[0]) + 1), left = Math.max(0, target - h), rest = Math.max(1, of - el + 1);
      add({ kind: 'Hodiny', n: 3, id, title, p: target ? h / target * 100 : 0, due: PER[per] ? '' : due || '', s: hm(h) + ' z ' + hm(target) + ' h' + (PER[per] ? ' · ' + { 'Týždeň': 'tento týždeň', 'Mesiac': 'tento mesiac', 'Rok': 'tento rok' }[per] : ''), tip: left && t <= r[1] ? 'ešte ' + hm(left) + ' h, to je ' + hm(left / rest) + ' h denne' : '', risk: h < target * el / of * .8, own: id !== 'tyzden', url: V.url(id === 'tyzden' ? 3 : 7, id === 'tyzden' ? 'week' : 'goals/' + id) }); };
    if (can('elsys')) { if (L('elsys', 'time').length) hod('tyzden', 'Týždenné hodiny', 'Týždeň', num(cfg('elsys').weekTarget) || 40); L('tms', 'goals').forEach(x => hod(x.id, x.title, x.per, num(x.target), x.project, x.from, x.due)); }
    A('stavba', 'stages').forEach(s => { if (s.status === 'Prebieha' || (s.progress >= 100 && s.doneAt)) add({ kind: 'Stavba', n: 4, id: s.id, title: s.name, p: s.progress || 0, due: s.end || '', s: 'etapa' + (s.end ? ' do ' + fdate(s.end) : ''), doneAt: s.doneAt, url: V.url(4, 'stages/' + s.id) }); });
    A('stavba', 'milestones').forEach(m => add({ kind: 'Stavba', n: 4, id: m.id, title: m.title, p: m.done ? 100 : 0, due: m.date || '', s: 'míľnik' + (m.date ? ' · ' + fdate(m.date) : ''), doneAt: m.doneAt, url: V.url(4, 'milestones/' + m.id) }));
    ['sukromny', 'elsys'].forEach(ns => A(ns, 'goals').forEach(x => add({ kind: V.modName(V.MOD[ns]), n: V.MOD[ns], id: x.id, title: x.title, p: x.progress || 0, due: x.date || '', s: x.date ? 'do ' + fdate(x.date) : '', doneAt: x.doneAt, url: V.url(V.MOD[ns], 'goals/' + x.id) })));
    return out.sort((a, b) => (a.done - b.done) || ((a.due || '9') < (b.due || '9') ? -1 : 1));
  };

  /* ---------- upozornenia ---------- */
  V.alerts = () => {
    const out = [], t = today(), add = (k, lv, title, s, url) => out.push({ k, lv, t: title, s, url });
    if (can('rozpocet')) F.envelopes().forEach(e => { if (e.p > 100) add('env', 'r', 'Prekročená obálka ' + e.c, 'minuté ' + eur(e.spent) + ' z ' + eur(e.limit), V.url(6, 'envelopes')); else if (e.p >= 80) add('env', 'w', 'Obálka ' + e.c + ' je takmer minutá', 'zostáva ' + eur(e.left), V.url(6, 'envelopes')); });
    F.payments(3).forEach(p => add('pay', p.days < 0 ? 'r' : 'w', p.days < 0 ? 'Po splatnosti: ' + p.name : 'Platba: ' + p.name, eur(p.amount) + ' · ' + kedy(p.date), p.url));
    const tm = can('elsys') && g.TMS && g.TMS.timer.get(); if (tm && Date.now() - tm.at > 10 * 36e5) add('tm', 'w', 'Časovač beží už ' + Math.floor((Date.now() - tm.at) / 36e5) + ' hodín', 'nezabudol si ho vypnúť?', V.url(3, 'timer'));
    const over = {}; V.openTasks().forEach(x => { if (x.due && x.due < t) (over[x.n] = over[x.n] || []).push(x); });
    Object.keys(over).forEach(n => { const l = over[n]; add('task', 'r', pl(l.length, 'úloha', 'úlohy', 'úloh') + ' po termíne', V.modName(n) + ': ' + l.slice(0, 2).map(x => x.title).join(', ') + (l.length > 2 ? '…' : ''), l.length === 1 ? l[0].url : V.url(+n, 'tasks')); });
    V.goals().filter(x => x.late).forEach(x => add('goal', 'w', 'Termín cieľa uplynul: ' + x.title, kedy(x.due), x.url));
    return out.sort((a, b) => (a.lv === 'r' ? 0 : 1) - (b.lv === 'r' ? 0 : 1));
  };

  /* ---------- zhrnutie obdobia ---------- */
  V.period = (kind, off) => {
    const t = today();
    if (kind === 'month') { const k = addM(t.slice(0, 7), off || 0); return { kind, k, from: k + '-01', to: lastDay(k), label: MN[+k.slice(5) - 1] + ' ' + k.slice(0, 4), id: k }; }
    const from = addDays(mondayOf(t), 7 * (off || 0)), to = addDays(from, 6); return { kind, from, to, label: fdate(from) + ' – ' + fdate(to), id: from };
  };
  V.summary = p => {
    const f = inR(p.from, p.to), S = { p, hours: can('elsys') ? V.hours(p.from, p.to) : null, money: can('rozpocet') ? (p.k ? F.month(p.k) : F.flow(p.from, p.to)) : null };
    S.stavba = can('stavba') ? sum(A('stavba', 'expenses').filter(e => e.paid && f(e.date)), e => num(e.amount)) : null;
    S.klima = can('klima') ? F.klima(p.from, p.to) : null;
    S.tasks = [].concat(...TNS.map(ns => [].concat(...A(ns, 'tasks').map(t => (t.rep ? (t.log || []).filter(f) : f(t.doneAt) ? [t.doneAt] : []).map(d => ({ n: V.MOD[ns], title: t.title, date: d })))))).sort((a, b) => a.date < b.date ? -1 : 1);
    S.goals = V.goals().filter(x => x.done && f(x.doneAt));
    const pd = g.TMS ? g.TMS.plan.days().filter(f).map(d => g.TMS.plan.get(d).items || []) : []; S.plan = { done: sum(pd, l => l.filter(x => x.done).length), of: sum(pd, l => l.length) };
    S.habits = A('sukromny', 'habits').map(h => Object.assign({ name: h.name }, V.habit(h).range(p.from, p.to))).filter(h => h.of);
    S.events = g.TMS && can('kalendar') ? g.TMS.events.list(p.from + 'T00:00:00', addDays(p.to, 1) + 'T00:00:00').length : null;
    return S;
  };
  const dec = v => String(r2(v)).replace('.', ',');
  V.summaryRows = S => {
    const r = [['Oblasť', 'Položka', 'Hodnota', 'Jednotka']], add = (a, b, c, d) => r.push([a, b, c, d]);
    if (S.hours) { add('Práca', 'Odpracované hodiny', dec(S.hours.total), 'h'); S.hours.by.forEach(x => add('Práca', x[0], dec(x[1]), 'h')); }
    if (S.money) { add('Peniaze', 'Príjmy', dec(S.money.income), '€'); add('Peniaze', 'Výdavky', dec(S.money.exp), '€'); add('Peniaze', 'Bilancia', dec(S.money.bal), '€'); Object.keys(S.money.cat).sort((a, b) => S.money.cat[b] - S.money.cat[a]).forEach(c => add('Výdavky', c, dec(S.money.cat[c]), '€')); }
    if (S.stavba != null) add('Stavba', 'Zaplatené výdavky spolu', dec(S.stavba), '€');
    if (S.klima) { add('Klima Office', 'Ukončené montáže', S.klima.n, 'ks'); add('Klima Office', 'Zisk po výdavkoch', dec(S.klima.net), '€'); }
    if (S.plan.of) add('Plán', 'Splnené z denného plánu', S.plan.done + ' z ' + S.plan.of, 'úloh');
    S.tasks.forEach(t => add('Splnené úlohy', t.title, fdate(t.date), V.modName(t.n)));
    S.goals.forEach(x => add('Splnené ciele', x.title, fdate(x.doneAt), x.kind));
    S.habits.forEach(h => add('Návyky', h.name, h.done + ' z ' + h.of, Math.round(h.done / h.of * 100) + ' %'));
    return r;
  };

  /* ---------- export ---------- */
  V.save = (name, text, type) => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  V.csv = (name, rows) => V.save(name, '\ufeff' + rows.map(r => r.map(s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"').join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  const CSS = 'body{font:13px/1.5 "Segoe UI",Roboto,system-ui,sans-serif;color:#14161b;max-width:900px;margin:24px auto;padding:0 20px}h1{font-size:21px;margin:0}h2{font-size:15px;margin:22px 0 6px}table{width:100%;border-collapse:collapse}th,td{padding:5px 8px;border-bottom:1px solid #dfe3ea;text-align:left;vertical-align:top}th{font-size:11.5px;color:#5b6376}.n{text-align:right;white-space:nowrap}tr.t td{font-weight:700;border-top:2px solid #14161b;border-bottom:0}.s{color:#5b6376;margin:2px 0 14px}.sig{display:flex;gap:40px;margin-top:56px}.sig div{flex:1;border-top:1px solid #14161b;padding-top:4px;color:#5b6376}tr{break-inside:avoid}@page{margin:14mm}@media print{body{margin:0;padding:0}}';
  /* PDF: Windows uloží súbor, Android a web otvoria tlač s voľbou Uložiť ako PDF */
  V.pdf = async (name, title, sub, body) => {
    const html = '<!DOCTYPE html><html lang="sk"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + CSS + '</style></head><body><h1>' + esc(title) + '</h1><div class="s">' + esc(sub) + '</div>' + body + '</body></html>';
    if (g.klimaTMS && g.klimaTMS.savePdf) return g.klimaTMS.savePdf({ name, html });
    if (g.TMSNative && g.TMSNative.print) return g.TMSNative.print(name, html);
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; f.title = title;
    await new Promise(ok => { f.onload = ok; f.srcdoc = html; document.body.appendChild(f); }); f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); return { ok: true };
  };
  V.table = (head, rows, foot) => '<table><thead><tr>' + head.map(h => '<th' + (h[0] === '>' ? ' class="n"' : '') + '>' + esc(h.replace(/^>/, '')) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((c, i) => '<td' + ((head[i] || '')[0] === '>' ? ' class="n"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + (foot ? '<tr class="t">' + foot.map((c, i) => '<td' + ((head[i] || '')[0] === '>' ? ' class="n"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>' : '') + '</tbody></table>';
  V.summaryPdf = S => {
    const g1 = {}; V.summaryRows(S).slice(1).forEach(r => { (g1[r[0]] = g1[r[0]] || []).push(r.slice(1)); });
    return V.pdf('zhrnutie-' + S.p.id + '.pdf', (S.p.kind === 'month' ? 'Mesačné' : 'Týždenné') + ' zhrnutie', S.p.label + ' · vytvorené ' + fdate(today()), Object.keys(g1).map(k => '<h2>' + esc(k) + '</h2>' + V.table(['Položka', '>Hodnota', ''], g1[k])).join(''));
  };
  g.TMSPrehlad = V;
})(window);
