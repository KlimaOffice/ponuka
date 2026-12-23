/* Obrazovka „Dnes“ v hube: čo je dnes dôležité zo všetkých povolených modulov na jednom mieste.
 * TMSDnes.mount({ el, btn, color(n), plan() }) → { open, close, render, shown }. Čísla počíta tms-prehlad.js, farby berie z tokenov hubu. */
(function (g) {
  'use strict';
  const d = g.document, LS = g.localStorage;
  const CSS = '#dnes{position:fixed;z-index:4;inset:0;top:var(--hh,58px);background:var(--bg);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:22px max(24px,env(safe-area-inset-right,0px)) calc(env(safe-area-inset-bottom,0px) + 40px) max(24px,env(safe-area-inset-left,0px))}#dnes[hidden]{display:none}#dnes h2:focus{outline:0}'
    + '#dnes .in{max-width:1240px;margin:0 auto}#dnes h2{font-size:24px;letter-spacing:-.03em;outline:0;overflow-wrap:anywhere}#dnes .pod{color:var(--muted);margin:3px 0 16px}'
    + '#dnes .akc{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}#dnes .st{columns:300px;column-gap:14px}'
    + '#dnes section{break-inside:avoid;background:var(--surf);border:1px solid var(--line);border-radius:var(--r-l);padding:16px;margin-bottom:14px}'
    + '#dnes h3{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:650;margin-bottom:8px;min-height:24px}#dnes h3 a,#dnes h3 button{margin-left:auto;position:relative;border:0;background:none;padding:0;color:var(--muted);font:600 12.5px inherit;font-size:12.5px;text-decoration:none}#dnes h3 :is(a,button):hover{color:var(--ink)}#dnes h3 :is(a,button)::after{content:"";position:absolute;inset:-14px -10px}'
    + '#dnes ul{list-style:none;padding:0;display:grid;gap:4px}#dnes li{display:flex;align-items:center;gap:10px;min-height:44px;min-width:0}'
    + '#dnes li>a,#dnes li>.r{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:44px;color:inherit;text-decoration:none;border-radius:var(--r-s);padding:4px 6px;margin:0 -6px}#dnes li>a:hover{background:var(--surf2)}#dnes li>.ck+a{margin-left:-4px}'
    + '#dnes .x{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.35}#dnes .x small{display:block;color:var(--muted);font-size:12.5px}#dnes .v{flex:none;text-align:right;font-variant-numeric:tabular-nums;font-weight:600}#dnes .v small{display:block;font-weight:500;color:var(--muted);font-size:12px}'
    + '#dnes .b{flex:none;width:4px;height:26px;border-radius:4px;background:var(--m,var(--muted))}#dnes .cas{flex:none;width:52px;color:var(--muted);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums}'
    + '#dnes .ck{flex:none;width:44px;height:44px;margin-left:-10px;border:0;background:none;display:grid;place-items:center;padding:0}#dnes .ck i{width:24px;height:24px;border-radius:50%;border:2px solid var(--line2);display:grid;place-items:center;transition:background var(--t),border-color var(--t)}#dnes .ck:hover i{border-color:var(--m,var(--a))}#dnes .ck[aria-pressed=true] i{background:var(--m,var(--a));border-color:var(--m,var(--a))}#dnes .ck[aria-pressed=true] i::after{content:"";width:5px;height:10px;border:solid var(--on-a);border-width:0 2px 2px 0;transform:rotate(45deg) translate(-1px,-1px)}#dnes li.ho .x{color:var(--muted);text-decoration:line-through}'
    + '#dnes .bar{height:6px;border-radius:9px;background:var(--surf3);overflow:hidden;margin-top:6px}#dnes .bar i{display:block;height:100%;border-radius:9px;background:var(--m,var(--a))}#dnes .zle{color:var(--red)}#dnes .poz{color:color-mix(in srgb,var(--amb) 75%,var(--ink))}'
    + '#dnes .hod{font-size:34px;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1.1}#dnes .rad{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}#dnes .pr{color:var(--muted);line-height:1.5}#dnes .btn,#dnes .hb{min-height:44px}#dnes .hb.vz{min-height:40px}'
    + '#dnes .den{padding:8px 0 2px;min-height:0;color:var(--muted);font-size:12px;font-weight:650}#dnes .chk{color:var(--muted);margin:6px 0 0;min-height:44px}#dnes :focus-visible{outline:2px solid var(--a);outline-offset:2px}'
    + '@media (max-width:980px){#dnes{padding:16px 14px calc(env(safe-area-inset-bottom,0px) + 96px)}#dnes h2{font-size:21px}#dnes .akc{display:grid;grid-template-columns:1fr 1fr}#dnes .akc .hb{flex:none;padding:0 10px}#dnes .hb span{display:inline}}';

  function mount(o) {
    const el = o.el, V = g.TMSPrehlad, U = V.u, esc = U.esc, can = V.can, TMS = g.TMS;
    if (!d.getElementById('dnes-css')) { const s = d.createElement('style'); s.id = 'dnes-css'; s.textContent = CSS; d.head.appendChild(s); }
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Dnes');
    const sec = (k, title, link, body) => '<section data-k="' + k + '"><h3>' + title + (link || '') + '</h3>' + body + '</section>';
    const odk = (url, t) => '<a href="' + esc(url) + '">' + (t || 'Otvoriť') + '</a>', prazdne = t => '<p class="pr">' + t + '</p>';
    const ck = (kind, id, on, label, n) => '<button type="button" class="ck" data-do="' + kind + '" data-id="' + esc(id) + '"' + (n ? ' data-n="' + n + '"' : '') + ' aria-pressed="' + !!on + '" aria-label="' + esc(label) + '"><i></i></button>';
    const farba = n => ' style="--m:' + o.color(n) + '"', cut = (l, n) => l.slice(0, n);
    const zvysok = (l, n, url) => l.length > n ? '<li><a href="' + esc(url) + '"><span class="x"><small>a ďalšie: ' + (l.length - n) + '</small></span></a></li>' : '';
    const cas = e => { const s = new Date(e.starts_at); return e.all_day ? 'celý deň' : U.pad(s.getHours()) + ':' + U.pad(s.getMinutes()); };

    const udalosti = off => { const a = new Date(U.addDays(U.today(), off) + 'T00:00'), b = new Date(U.addDays(U.today(), off + 1) + 'T00:00'); return TMS.events.list(a, new Date(+b - 1)).concat(TMS.expand(a, b)).filter(e => +new Date(e.ends_at) > +a || +new Date(e.starts_at) >= +a).filter(e => e.source !== 'klima' || can('klima')).sort((x, y) => (y.all_day - x.all_day) || new Date(x.starts_at) - new Date(y.starts_at)); };
    const evUrl = e => e.source === 'klima' && /^k-mo-/.test(e.id) ? V.url(2, 'mo/' + e.id.slice(5)) : 'calendar.html?hub=1&date=' + U.ds(new Date(e.starts_at));
    const riadokUd = e => { const po = !e.all_day && +new Date(e.ends_at) < Date.now(); return '<li' + (e.done ? ' class="ho"' : '') + farba(e.module) + '><a href="' + esc(evUrl(e)) + '"><span class="cas">' + cas(e) + '</span><i class="b"></i><span class="x"' + (po && !e.done ? ' style="opacity:.6"' : '') + '>' + esc(e.title) + (e.place ? '<small>' + esc(e.place) + '</small>' : '') + '</span></a></li>'; };

    const KARTY = {
      upozornenia: () => { const l = V.alerts(); return l.length ? sec('upozornenia', 'Upozornenia', '', '<ul>' + cut(l, 8).map(a => '<li><a href="' + esc(a.url) + '"><i class="b" style="--m:var(--' + (a.lv === 'r' ? 'red' : 'amb') + ')"></i><span class="x">' + esc(a.t) + '<small>' + esc(a.s) + '</small></span></a></li>').join('') + '</ul>') : ''; },
      udalosti: () => {
        if (!can('kalendar')) return ''; const a = udalosti(0), b = udalosti(1);
        return sec('udalosti', 'Kalendár', odk('calendar.html?hub=1'), (a.length ? '<ul>' + a.map(riadokUd).join('') + '</ul>' : prazdne('Na dnes nemáš žiadnu udalosť.')) + (b.length ? '<p class="den">Zajtra</p><ul>' + cut(b, 5).map(riadokUd).join('') + zvysok(b, 5, 'calendar.html?hub=1&date=' + U.addDays(U.today(), 1)) + '</ul>' : ''));
      },
      plan: () => { const l = TMS.plan.get(U.today()).items || [], h = l.filter(x => x.done).length;
        return sec('plan', 'Plán dňa' + (l.length ? ' <small style="color:var(--muted);font-weight:500">' + h + ' z ' + l.length + '</small>' : ''), '<button type="button" data-do="plan">' + (l.length ? 'Upraviť' : 'Naplánovať') + '</button>', l.length ? '<ul>' + l.map(t => '<li' + (t.done ? ' class="ho"' : '') + farba(t.module) + '>' + ck('pl', t.id, t.done, t.title) + '<span class="x">' + esc(t.title) + '</span></li>').join('') + '</ul>' : prazdne('Napíš si, čo dnes chceš stihnúť.')); },
      casovac: () => {
        if (!can('elsys')) return ''; const t = TMS.timer.get(), now = U.today(), h = V.hours(now, now).total, w = V.hours(U.mondayOf(now), now).total, p = t && t.project ? (V.list('elsys', 'projects').find(x => x.id === t.project) || {}).name : '';
        return sec('casovac', 'Pracovný čas', odk(V.url(3, 'time')), (t ? '<div class="hod" data-hod>' + hod(t) + '</div><div class="pr">' + esc([t.note, p].filter(Boolean).join(' · ') || 'bez popisu') + '</div>' : '') + '<div class="rad">' + (t ? '<button type="button" class="btn" data-do="tstop">Zastaviť a zapísať</button>' : '<button type="button" class="btn" data-do="add" data-id="casovac">Spustiť časovač</button>') + '<span class="pr">Dnes ' + U.hm(h) + ' h · týždeň ' + U.hm(w) + ' h</span></div>');
      },
      ulohy: () => { const now = U.today(), l = V.openTasks().filter(x => x.due && x.due <= now).sort((a, b) => a.due < b.due ? -1 : 1); if (!l.length) return '';
        return sec('ulohy', 'Úlohy na dnes', '', '<ul>' + cut(l, 10).map(x => '<li' + farba(x.n) + '>' + ck('task', x.id, false, 'Hotovo: ' + x.title, x.n) + '<a href="' + esc(x.url) + '"><span class="x">' + esc(x.title) + '<small>' + esc(V.modName(x.n)) + (x.due < now ? ' · <span class="zle">termín bol ' + U.kedy(x.due) + '</span>' : '') + '</small></span></a></li>').join('') + zvysok(l, 10, V.url(l[10] ? l[10].n : 1, 'tasks')) + '</ul>'); },
      obalky: () => { if (!can('rozpocet')) return ''; const l = V.fin.envelopes();
        return sec('obalky', 'Obálky', odk(V.url(6, 'envelopes')), l.length ? '<ul>' + cut(l, 6).map(e => '<li><span class="r" style="--m:' + (e.p > 100 ? 'var(--red)' : e.p >= 80 ? 'var(--amb)' : o.color(6)) + '"><span class="x">' + esc(e.c) + '<div class="bar"><i style="width:' + Math.min(100, Math.round(e.p)) + '%"></i></div></span><span class="v">' + (e.left < 0 ? '<span class="zle">prekročené o ' + U.eur(-e.left) + '</span>' : 'zostáva ' + U.eur(e.left)) + '<small>z ' + U.eur(e.limit) + '</small></span></span></li>').join('') + zvysok(l, 6, V.url(6, 'envelopes')) + '</ul>' : prazdne('Obálka stráži, koľko v kategórii mesačne minieš. ') + '<div class="rad"><a class="hb vz" style="display:inline-flex;align-items:center;color:inherit;text-decoration:none" href="' + esc(V.url(6, 'envelopes/new')) + '">Vytvoriť obálku</a></div>'); },
      platby: () => { if (!can('rozpocet') && !can('stavba')) return ''; const l = V.fin.payments(14);
        return sec('platby', 'Platby do 14 dní', '', l.length ? '<ul>' + cut(l, 7).map(p => '<li' + farba(p.n) + '><a href="' + esc(p.url) + '"><i class="b"></i><span class="x">' + esc(p.name) + '<small' + (p.days < 0 ? ' class="zle"' : p.days < 3 ? ' class="poz"' : '') + '>' + (p.days < 0 ? 'po splatnosti, ' : '') + U.kedy(p.date) + '</small></span><span class="v">' + U.eur(p.amount) + '</span></a></li>').join('') + zvysok(l, 7, V.url(can('rozpocet') ? 6 : 4, can('rozpocet') ? 'recurring' : 'expenses')) + '</ul>' : prazdne('V najbližších 14 dňoch nie je žiadna platba.')); },
      navyky: () => { const l = V.list('sukromny', 'habits'); if (!l.length) return '';
        return sec('navyky', 'Návyky', odk(V.url(1, 'habits')), '<ul>' + l.map(h => { const i = V.habit(h); return '<li' + farba(1) + '>' + ck('habit', h.id, i.done, h.name) + '<span class="x">' + esc(h.name) + (i.streak ? '<small>séria ' + i.streak + ' ' + i.unit + '</small>' : '') + '</span></li>'; }).join('') + '</ul>'); },
      ciele: () => { const l = V.goals().filter(x => !x.done); if (!l.length) return '';
        return sec('ciele', 'Ciele', odk(V.url(7, 'goals')), '<ul>' + cut(l, 4).map(x => '<li' + farba(x.n) + '><a href="' + esc(x.url) + '"><span class="x">' + esc(x.title) + '<small>' + esc(x.s) + '</small><div class="bar"><i style="width:' + Math.round(x.p) + '%"></i></div></span><span class="v">' + Math.round(x.p) + ' %</span></a></li>').join('') + zvysok(l, 4, V.url(7, 'goals')) + '</ul>'); },
      zhrnutie: () => { const now = U.today(), l = [['Zhrnutie minulého týždňa', V.url(7, 'sum/week-1')]]; if (+now.slice(8) <= 7) l.unshift(['Zhrnutie minulého mesiaca', V.url(7, 'sum/month-1')]);
        return sec('zhrnutie', 'Zhrnutie', odk(V.url(7, 'sum/week0'), 'Tento týždeň'), '<ul>' + l.map(x => '<li><a href="' + esc(x[1]) + '"><span class="x">' + x[0] + '<small>hodiny, výdavky a splnené ciele</small></span></a></li>').join('') + '</ul>'); }
    };
    const hod = t => { const s = Math.max(0, Math.floor((Date.now() - t.at) / 1000)); return Math.floor(s / 3600) + ':' + U.pad(Math.floor(s % 3600 / 60)) + ':' + U.pad(s % 60); };
    const AKCIE = [['vydavok', 'Výdavok', () => can('rozpocet') || can('stavba') || can('elsys') || can('klima')], ['udalost', 'Udalosť', () => can('kalendar')], ['poznamka', 'Poznámka', () => can('sukromny')], ['casovac', 'Časovač', () => can('elsys')]];

    let tik = null, naposledy = '';
    const shown = () => !el.hidden;
    function render(force) {
      if (!shown()) return;
      const h = new Date().getHours(), meno = g.TMSAuth ? g.TMSAuth.meno() : '', ds = new Date().toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' });
      const html = '<div class="in"><h2 tabindex="-1">' + (h < 10 ? 'Dobré ráno' : h < 18 ? 'Dobrý deň' : 'Dobrý večer') + (meno ? ', ' + esc(meno) : '') + '</h2><p class="pod">' + ds.charAt(0).toUpperCase() + ds.slice(1) + '</p>'
        + '<div class="akc">' + AKCIE.filter(a => a[2]()).map(a => '<button type="button" class="hb" data-do="add" data-id="' + a[0] + '">+ ' + a[1] + '</button>').join('') + '</div>'
        + '<div class="st">' + Object.keys(KARTY).map(k => { try { return KARTY[k](); } catch (e) { console.warn('Dnes: ' + k, e); return ''; } }).join('') + '</div>'
        + '<label class="chk"><input type="checkbox" data-do="start"' + (LS.getItem('tms.dnes.start') ? ' checked' : '') + '>Ukázať Dnes hneď po otvorení aplikácie</label></div>';
      /* bežiace sekundy sa neporovnávajú, inak by sa stránka prekresľovala stále */
      const bez = html.replace(/data-hod>[^<]*/, ''); if (!force && bez === naposledy) return; naposledy = bez;
      const a = d.activeElement, f = a && el.contains(a) && a.dataset.do ? '[data-do="' + a.dataset.do + '"]' + (a.dataset.id ? '[data-id="' + g.CSS.escape(a.dataset.id) + '"]' : '') : '';
      el.innerHTML = html; if (f) { const n = el.querySelector(f) || el.querySelector('h2'); n.focus({ preventScroll: true }); }
    }
    const tikaj = () => { const e = el.querySelector('[data-hod]'), t = e && TMS.timer.get(); if (t) e.textContent = hod(t); };
    function open() { if (shown()) return; el.style.setProperty('--hh', d.querySelector('header').offsetHeight + 'px'); el.hidden = false; d.querySelector('main').inert = true; o.btn.setAttribute('aria-pressed', 'true'); render(true); el.scrollTop = 0; el.querySelector('h2').focus({ preventScroll: true }); clearInterval(tik); tik = setInterval(tikaj, 1000); }
    function close() { if (!shown()) return; el.hidden = true; d.querySelector('main').inert = false; clearInterval(tik); o.btn.setAttribute('aria-pressed', 'false'); o.btn.focus({ preventScroll: true }); }
    o.btn.setAttribute('aria-pressed', 'false'); o.btn.onclick = () => shown() ? close() : open();
    const NSN = { 1: 'sukromny', 3: 'elsys', 4: 'stavba' };
    const ROB = {
      plan: () => o.plan(), add: b => g.TMSRychlo.open(b.dataset.id), pl: b => TMS.toggleTask(U.today(), b.dataset.id), habit: b => V.habitToggle(b.dataset.id),
      tstop: () => { const x = TMS.timer.stop(); if (x && g.TMSShell) g.TMSShell.toast('Zapísané ' + U.hm(x.hours) + ' h'); },
      task: b => { const D = g.TMSDocs.create({ ns: NSN[b.dataset.n] }), t = D.get('tasks', b.dataset.id); if (t) V.taskToggle(D, t); },
      start: b => b.checked ? LS.setItem('tms.dnes.start', '1') : LS.removeItem('tms.dnes.start')
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; ROB[b.dataset.do](b); if (b.dataset.do !== 'start') render(); });
    d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'visible') render(); });
    g.addEventListener('resize', () => { if (shown()) el.style.setProperty('--hh', d.querySelector('header').offsetHeight + 'px'); });
    g.addEventListener('klima-change', () => render()); setInterval(render, 60000);
    return { open, close, render, shown };
  }
  g.TMSDnes = { mount };
})(window);
