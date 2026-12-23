/* Rýchle pridanie z ktoréhokoľvek miesta (Ctrl+medzerník alebo tlačidlo +): výdavok, udalosť, poznámka, časovač.
 * TMSRychlo.open('vydavok' | 'udalost' | 'poznamka' | 'casovac'). Čo stránka nemá (Klima Office), sa donačíta až pri otvorení. */
(function (g) {
  'use strict';
  const d = g.document, LS = g.localStorage, tu = d.currentScript;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = '#rychlo{--us:var(--surface,var(--surf,#fff));--ui:var(--ink,#14161b);--um:var(--muted,#5b6376);--ul:var(--line2,var(--line,#ccd));--ua:var(--a,var(--accent,#0ea5e9));'
    + 'width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:8vh auto auto;padding:20px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--ul);border-radius:18px;background:linear-gradient(var(--us),var(--us)),var(--bg,#fff);color:var(--ui);font:14px/1.45 Inter,"Segoe UI",system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.45);text-align:left}'
    + '#rychlo::backdrop{background:rgba(4,8,18,.62)}#rychlo *{box-sizing:border-box}#rychlo h2{margin:0 0 12px;font-size:18px;letter-spacing:-.02em}'
    + '#rychlo .dr{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;margin-bottom:14px}#rychlo .dr button{min-height:56px;min-width:0;padding:6px 2px;display:grid;justify-items:center;align-content:center;gap:4px;border:1px solid var(--ul);border-radius:12px;background:transparent;color:var(--um);font:600 12px Inter,"Segoe UI",system-ui,sans-serif;cursor:pointer}'
    + '#rychlo .dr svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#rychlo .dr button[aria-pressed=true]{border-color:var(--ua);color:var(--ui);background:color-mix(in srgb,var(--ua) 14%,transparent)}'
    + '#rychlo form{display:grid;gap:11px;margin:0}#rychlo .dva{display:grid;grid-template-columns:1fr 1fr;gap:11px}#rychlo label{display:grid;gap:5px;font-size:13px;font-weight:600;color:var(--um);min-width:0}'
    + '#rychlo :is(input,select,textarea){width:100%;min-width:0;min-height:44px;padding:0 12px;border:1px solid var(--ul);border-radius:10px;background:var(--bg,transparent);color:var(--ui);font:16px Inter,"Segoe UI",system-ui,sans-serif;color-scheme:inherit}#rychlo textarea{padding:10px 12px;resize:vertical;min-height:120px}#rychlo select option{background:var(--us);color:var(--ui)}'
    + '#rychlo [name=amount]{font-size:26px;font-weight:700;min-height:56px;font-variant-numeric:tabular-nums}#rychlo label{position:relative}#rychlo input[type=file]{position:absolute;inset:auto 0 0;opacity:0;cursor:pointer}#rychlo .sub{display:flex;align-items:center;min-height:44px;padding:0 12px;border:1px dashed var(--ul);border-radius:10px;color:var(--ui);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rychlo input[type=file]:focus-visible+.sub{outline:2px solid var(--ua);outline-offset:1px}#rychlo .bezi{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em}#rychlo .bezi small{display:block;font-size:14px;font-weight:500;letter-spacing:0;color:var(--um);overflow-wrap:anywhere}'
    + '#rychlo .pata{display:flex;gap:8px;align-items:center;margin-top:3px}#rychlo .pata button{min-height:46px;padding:0 18px;border-radius:11px;border:1px solid var(--ul);background:transparent;color:var(--ui);font:650 14px Inter,"Segoe UI",system-ui,sans-serif;cursor:pointer}#rychlo .pata [type=submit]{flex:1;border-color:transparent;background:var(--ua);color:var(--on-a,#0b0c10)}#rychlo .pata [disabled]{opacity:.6}'
    + '#rychlo [role=status]{margin:0;font-size:13px;color:color-mix(in srgb,#ef4444 72%,var(--ui))}#rychlo [role=status]:empty{display:none}#rychlo :focus-visible{outline:2px solid var(--ua);outline-offset:1px}#rychlo .nap{font-size:12.5px;color:var(--um);margin:0}'
    + '#rychlo-t{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);z-index:9999;display:flex;gap:12px;align-items:center;max-width:calc(100vw - 28px);padding:11px 16px;border-radius:12px;background:#14161b;color:#fff;font:600 14px Inter,"Segoe UI",system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.4)}#rychlo-t a{color:#7dd3fc;white-space:nowrap;padding:8px 0}'
    + '@media (max-width:480px){#rychlo{margin:auto auto 0;width:100vw;max-width:100vw;border-radius:20px 20px 0 0;padding:18px 16px calc(env(safe-area-inset-bottom,0px) + 16px)}}@media print{#rychlo,#rychlo-t{display:none}}';
  const ICO = { vydavok: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>', udalost: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', poznamka: '<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6"/>', casovac: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>' };
  const NAZOV = { vydavok: 'Výdavok', udalost: 'Udalosť', poznamka: 'Poznámka', casovac: 'Časovač' };
  const KAT = { stavba: ['Materiál', 'Práca', 'Projekt', 'Poplatky', 'Iné'], elsys: ['Materiál', 'Cestovné', 'Služby', 'Nástroje', 'Iné'], klima: ['Palivo a doprava', 'Mzdy a odmeny', 'Poistenie', 'Náradie a vybavenie', 'Marketing', 'Kancelária a služby', 'Odvody a poplatky', 'Iné'] };
  const KAM = { rozpocet: 'Rozpočet', stavba: 'Stavba', elsys: 'ElsysPro', klima: 'Klima Office' };

  const nacitane = {};
  const skript = f => nacitane[f] || (nacitane[f] = new Promise((ok, no) => { const s = d.createElement('script'); s.src = (tu && tu.src ? tu.src.replace(/[^/]*$/, '') : '') + f; s.onload = ok; s.onerror = () => { delete nacitane[f]; no(new Error('Nepodarilo sa načítať ' + f)); }; d.head.appendChild(s); }));
  const treba = async () => { for (const [k, f] of [['TMSSync', 'tms-sync.js'], ['TMSDocs', 'tms-docs.js'], ['TMS', 'tms-core.js'], ['TMSPrehlad', 'tms-prehlad.js']]) if (!g[k]) await skript(f); };

  const oznam = (text, url) => { const o = d.getElementById('rychlo-t'); if (o) o.remove(); const t = d.createElement('div'); t.id = 'rychlo-t'; t.setAttribute('role', 'status'); t.innerHTML = '<span>' + esc(text) + '</span>' + (url ? '<a href="' + esc(url) + '">Otvoriť</a>' : ''); d.body.appendChild(t); setTimeout(() => t.remove(), 5000); };
  const pole = (l, inner) => '<label>' + l + inner + '</label>';
  const vyber = (name, opts, sel) => '<select name="' + name + '">' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';

  /* zavreté okno sa z dokumentu odstráni až po udalosti close; dovtedy nesmie brániť ďalšiemu otvoreniu */
  const otvorene = () => { const w = d.getElementById('rychlo'); if (w && !w.open) w.remove(); return !!w && w.open; };
  async function open(druh) {
    if (otvorene()) return;
    if (g.TMSAuth && g.TMSAuth.cfg && g.TMSAuth.cfg() && !g.TMSAuth.ok()) return;
    try { await treba(); } catch (e) { return oznam('Rýchle pridanie sa nepodarilo načítať. Skontroluj pripojenie.'); }
    if (otvorene()) return;
    const V = g.TMSPrehlad, U = V.u, can = V.can, D = ns => g.TMSDocs.create({ ns });
    const cloud = () => { try { return JSON.parse(LS.getItem('klimaoffice-cloud')); } catch (e) { return null; } };
    const kam = Object.keys(KAM).filter(k => can(k) && (k !== 'klima' || !cloud() || cloud().role === 'majitel'));
    const druhy = [kam.length && 'vydavok', can('kalendar') && 'udalost', can('sukromny') && 'poznamka', can('elsys') && 'casovac'].filter(Boolean);
    if (!druhy.length) return;
    if (druhy.indexOf(druh) < 0) druh = druhy[0];
    if (!d.getElementById('rychlo-css')) { const s = d.createElement('style'); s.id = 'rychlo-css'; s.textContent = CSS; d.head.appendChild(s); }
    const w = d.createElement('dialog'); w.id = 'rychlo'; w.setAttribute('aria-labelledby', 'rychlo-h');
    w.innerHTML = '<h2 id="rychlo-h">Rýchle pridanie</h2>' + (druhy.length > 1 ? '<div class="dr">' + druhy.map(k => '<button type="button" data-kind="' + k + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[k] + '</svg>' + NAZOV[k] + '</button>').join('') + '</div>' : '') + '<form autocomplete="off" novalidate></form>';
    d.body.appendChild(w);
    const f = w.querySelector('form'), today = U.today(); let tik = null;

    const cats = k => (k === 'rozpocet' ? V.fin.CATS : KAT[k]).map(c => [c, c]);
    const lastCat = k => LS.getItem('tms.rychlo.kat.' + k) || (k === 'rozpocet' ? LS.getItem('rozpocet.lastCat') || 'Jedlo' : KAT[k][0]);
    const FORM = {
      vydavok: () => { const k = kam.indexOf(LS.getItem('tms.rychlo.kam')) >= 0 ? LS.getItem('tms.rychlo.kam') : kam[0];
        return pole('Suma (€)', '<input name="amount" inputmode="decimal" placeholder="0,00">') + pole('Za čo', '<input name="title" maxlength="120" placeholder="napr. obed, skrutky, nafta">')
          + '<div class="dva">' + pole('Kam patrí', vyber('kam', kam.map(x => [x, KAM[x]]), k)) + pole('Kategória', vyber('category', cats(k), lastCat(k))) + '</div>'
          + '<div class="dva">' + pole('Dátum', '<input type="date" name="date" value="' + today + '">') + '<div data-doklad>' + pole('Fotka dokladu', '<input type="file" name="files" accept="image/*,application/pdf" multiple><span class="sub" data-sub>Pridať súbor</span>') + '</div></div>'; },
      udalost: () => pole('Čo', '<input name="title" maxlength="160" placeholder="napr. zubár, stretnutie">') + '<div class="dva">' + pole('Dátum', '<input type="date" name="date" value="' + today + '">') + pole('Čas (prázdne = celý deň)', '<input type="time" name="time">') + '</div>' + pole('Miesto (nepovinné)', '<input name="place" maxlength="160">'),
      poznamka: () => pole('Poznámka', '<textarea name="note" rows="5" placeholder="Prvý riadok bude názov. Štítok pridáš cez #slovo."></textarea>'),
      casovac: () => { const t = g.TMS.timer.get(), pr = V.list('elsys', 'projects'), meno = id => (pr.find(p => p.id === id) || {}).name || '';
        if (t) return '<div class="bezi"><span data-hod>0:00:00</span><small>' + esc([t.note || 'bez popisu', meno(t.project)].filter(Boolean).join(' · ')) + '</small></div>';
        return pole('Na čom pracuješ', '<input name="note" maxlength="160" placeholder="napr. zapojenie rozvádzača">') + pole('Projekt', vyber('project', [['', 'Bez projektu']].concat(pr.filter(p => p.status !== 'Hotový').sort((a, b) => a.name < b.name ? -1 : 1).map(p => [p.id, p.name])), LS.getItem('elsys.lastProject') || '')); }
    };
    const kresli = k => {
      druh = k; clearInterval(tik); const bezi = k === 'casovac' && g.TMS.timer.get();
      w.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === k)));
      f.innerHTML = FORM[k]() + '<p role="status"></p><div class="pata"><button type="submit">' + (k === 'casovac' ? (bezi ? 'Zastaviť a zapísať' : 'Spustiť') : 'Uložiť') + '</button><button type="button" data-x>Zavrieť</button></div>';
      if (bezi) { const h = f.querySelector('[data-hod]'), p = () => { const s = Math.max(0, Math.floor((Date.now() - bezi.at) / 1000)); h.textContent = Math.floor(s / 3600) + ':' + U.pad(Math.floor(s % 3600 / 60)) + ':' + U.pad(s % 60); }; p(); tik = setInterval(p, 1000); }
      const dok = () => { const x = f.querySelector('[data-doklad]'); if (x) x.hidden = f.elements.kam.value === 'klima'; }; dok();   /* výdavky Klima Office prílohy nemajú */
      if (f.elements.kam) f.elements.kam.onchange = () => { const v = f.elements.kam.value; f.elements.category.innerHTML = cats(v).map(c => '<option' + (c[0] === lastCat(v) ? ' selected' : '') + '>' + esc(c[0]) + '</option>').join(''); dok(); };
      if (f.elements.files) f.elements.files.onchange = () => { const n = f.elements.files.files.length; f.querySelector('[data-sub]').textContent = !n ? 'Pridať súbor' : n === 1 ? f.elements.files.files[0].name : 'Súbory: ' + n; };
      const i = f.querySelector('input,textarea') || f.querySelector('button'); if (i) i.focus();
    };
    const chyba = (name, text) => { f.elements[name].focus(); throw new Error(text); };
    const ULOZ = {
      vydavok: async v => {
        const amount = U.r2(U.num(String(v.amount).replace(/\s/g, ''))), k = v.kam, files = [], date = v.date || today; if (!(amount > 0)) chyba('amount', 'Zadaj sumu väčšiu ako 0.');
        const title = v.title.trim() || v.category; LS.setItem('tms.rychlo.kam', k); LS.setItem('tms.rychlo.kat.' + k, v.category);
        if (k === 'klima') {
          const e = { id: 'ex-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), date, category: v.category, desc: v.title.trim(), amount };
          /* otvorená Klima Office si výdavok uloží sama (má ho aj v pamäti), inak sa zapíše cez jej synchronizačnú vrstvu */
          if (g.dispatchEvent(new CustomEvent('klima-vydavok', { detail: e, cancelable: true }))) { if (!g.TMSKlima) await skript('tms-klima.js'); g.TMSKlima.put('expenses/' + e.id, e); g.dispatchEvent(new Event('klima-change')); }
          return ['Výdavok ' + U.eur(amount) + ' je v Klima Office', ''];
        }
        for (const s of Array.from(f.elements.files.files)) files.push(await D(k).entry(s));
        const o = Object.assign({ title, amount, date, category: v.category, note: '' }, files.length ? { files } : {});
        if (k === 'rozpocet') { o.type = 'Výdavok'; const r = D(k).put('tx', o); return ['Výdavok ' + U.eur(amount) + ' je v Rozpočte', V.url(6, 'tx/' + r.id)]; }
        if (k === 'stavba') { const s = V.cfg('stavba').share; Object.assign(o, { paid: true, paidBy: 'me', share: s == null ? 50 : s }); const r = D(k).put('expenses', o); return ['Výdavok ' + U.eur(amount) + ' je v Stavbe', V.url(4, 'expenses/' + r.id)]; }
        const r = D(k).put('expenses', o); return ['Výdavok ' + U.eur(amount) + ' je v ElsysPro', V.url(3, 'expenses/' + r.id)];
      },
      udalost: async v => {
        const title = v.title.trim(); if (!title) chyba('title', 'Napíš, čo sa bude diať.'); if (!v.date) chyba('date', 'Vyber dátum.');
        const st = new Date(v.date + 'T' + (v.time || '00:00') + ':00');
        g.TMS.events.add({ module: can('sukromny') ? 1 : 0, title, place: v.place.trim(), starts_at: st.toISOString(), ends_at: v.time ? undefined : new Date(+st + 864e5 - 1).toISOString(), all_day: !v.time });
        return ['Udalosť „' + title.slice(0, 40) + '“ je v kalendári', 'calendar.html?hub=1&date=' + v.date];
      },
      poznamka: async v => {
        const text = v.note.trim(); if (!text) chyba('note', 'Napíš poznámku.');
        const r = text.split('\n'), tags = Array.from(new Set((text.match(/#[\p{L}\d_-]+/gu) || []).map(x => x.slice(1).toLowerCase()))).join(', ');
        const n = D('sukromny').put('notes', { title: r[0].trim().slice(0, 120), date: today, tags, note: r.slice(1).join('\n').trim() });
        return ['Poznámka je uložená', V.url(1, 'notes/' + n.id)];
      },
      casovac: async v => {
        if (g.TMS.timer.get()) { const x = g.TMS.timer.stop(); return ['Zapísané ' + U.hm(x.hours) + ' h', V.url(3, 'time/' + x.id)]; }
        if (v.project) LS.setItem('elsys.lastProject', v.project); g.TMS.timer.start(v.note.trim(), v.project); return ['Časovač beží', V.url(3, 'timer')];
      }
    };
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('[type=submit]'), st = f.querySelector('[role=status]'); if (b.disabled) return; b.disabled = true; st.textContent = '';
      try { const r = await ULOZ[druh](Object.fromEntries(new FormData(f))); w.close(); oznam(r[0], r[1]); g.dispatchEvent(new Event('tms-rychlo')); } catch (x) { st.textContent = x.message; b.disabled = false; }
    });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.tagName === 'TEXTAREA') { e.preventDefault(); f.requestSubmit(); } });
    w.addEventListener('click', e => { const k = e.target.closest('[data-kind]'); if (k) kresli(k.dataset.kind); else if (e.target.closest('[data-x]') || e.target === w) w.close(); });
    /* skratky stránky pod oknom (karusel, prepínanie záložiek, Escape späť) sa nesmú spustiť */
    ['keydown', 'wheel'].forEach(t => w.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    w.addEventListener('close', () => { clearInterval(tik); w.remove(); });
    w.showModal(); kresli(druh);
    const c = (getComputedStyle(w).color.match(/\d+/g) || [0, 0, 0]).map(Number); w.style.colorScheme = c[0] + c[1] + c[2] > 382 ? 'dark' : 'light';
  }
  d.addEventListener('keydown', e => { if (e.code !== 'Space' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) open(); }, true);
  g.TMSRychlo = { open };
})(window);
