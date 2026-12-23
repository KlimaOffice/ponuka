/* Android: spojenie stránok TMS so systémom (pripomienky, ukladanie súborov, tlač, tlačidlo Späť, farba lišty).
 * Do stránok ho vkladá build-android.js, web a Windows ho nenačítavajú. Natívna časť: TmsPlugin.java. */
(function (g) {
  'use strict';
  const C = g.Capacitor, P = C && C.Plugins; if (!P || !P.Tms) return;
  const d = document, LS = g.localStorage, page = (g.location.pathname.split('/').pop() || 'hub.html').toLowerCase(), klima = /^(app|klima-office)\.html$/.test(page);
  const jget = (k, v) => { try { return JSON.parse(LS.getItem(k)) || v; } catch (e) { return v; } };

  /* ---------- oznam dole na obrazovke ---------- */
  function info(text, akcie) {
    const o = d.getElementById('tmsn'); if (o) o.remove();
    const t = d.createElement('div'); t.id = 'tmsn'; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:2147483000;display:flex;flex-wrap:wrap;gap:2px 14px;align-items:center;width:max-content;max-width:calc(100vw - 28px);padding:8px 16px;border-radius:14px;background:#14161b;color:#fff;font:600 14px Inter,system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.45)';
    const s = d.createElement('span'); s.textContent = text; s.style.padding = '8px 0'; t.appendChild(s);
    (akcie || []).filter(Boolean).forEach(([n, f]) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = n; b.style.cssText = 'min-height:44px;padding:0 4px;border:0;background:none;color:#5ee7f7;font:inherit'; b.onclick = () => { t.remove(); Promise.resolve(f()).catch(e => info(e.message || 'Nepodarilo sa to.')); }; t.appendChild(b); });
    d.body.appendChild(t); setTimeout(() => t.remove(), akcie ? 9000 : 5000);
  }

  /* ---------- súbory a tlač ---------- */
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  async function save(url, name) {
    try {
      const b = await (await fetch(url)).blob(), mime = (b.type || 'application/octet-stream').split(';')[0], r = await P.Tms.save({ name: name || 'subor', mime, data: await b64(b) });
      info('Uložené: Stiahnuté / TMS', [mime === 'text/html' && ['PDF', async () => P.Tms.print({ name: r.name.replace(/\.html?$/i, ''), html: await b.text() })], ['Otvoriť', () => P.Tms.open({ uri: r.uri, mime })], ['Zdieľať', () => P.Tms.share({ uri: r.uri, mime })]]);
    } catch (e) { info('Súbor sa nepodarilo uložiť. ' + (e.message || '')); }
  }
  const lokalny = a => a.hasAttribute('download') && /^(blob|data):/.test(a.href), klik = g.HTMLAnchorElement.prototype.click;
  g.HTMLAnchorElement.prototype.click = function () { if (lokalny(this)) save(this.href, this.download); else klik.call(this); };
  d.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[download]'); if (a && lokalny(a)) { e.preventDefault(); save(a.href, a.download); } }, true);
  g.print = () => { P.Tms.print({ name: d.title }); };
  /* prázdne okno na tlač (objednávka v Klima Office): obsah ide rovno do tlače */
  const open = g.open.bind(g);
  g.open = (u, ...x) => { if (u) return open(u, ...x); let h = ''; return { document: { write: s => { h += s; }, close() {} }, focus() {}, close() {}, print: () => P.Tms.print({ name: d.title, html: h }) }; };

  /* ---------- pripomienky ---------- */
  const N = P.LocalNotifications, KR = 'tms.native.rem';
  const cislo = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h || 1; };
  let rad = Promise.resolve();
  async function nastav(list) {
    const t = Date.now(), M = jget(KR, {}), done = M.done || {}, plan = [];
    list.slice().sort((a, b) => a.at - b.at).forEach(r => { if (r.at > t + 1000) plan.push(r); else if (t - r.at < 10 * 60000 && !(done[r.id] <= t)) plan.push(Object.assign({}, r, { at: t + 1500 })); });
    const l = plan.slice(0, 200), sig = JSON.stringify(l.filter(r => r.at > t + 2000).map(r => [r.id, r.at, r.title, r.body]));
    if (sig === M.sig && !l.some(r => r.at <= t + 2000)) return;
    let p = (await N.checkPermissions()).display;
    if (/^prompt/.test(p) && l.length && !M.asked) { M.asked = t; LS.setItem(KR, JSON.stringify(M)); p = (await N.requestPermissions()).display; }
    if (p !== 'granted') return p;
    await N.createChannel({ id: 'pripomienky', name: 'Pripomienky', description: 'Udalosti, platby, rozpočet a zhrnutia', importance: 4 });
    const exact = (await N.checkExactNotificationSetting()).exact_alarm === 'granted', old = (await N.getPending()).notifications;
    if (old.length) await N.cancel({ notifications: old.map(x => ({ id: x.id })) });
    if (l.length) await N.schedule({ notifications: l.map(r => ({ id: cislo(r.id), title: r.title, body: r.body || '', channelId: 'pripomienky', isExactNotification: exact, schedule: { at: new Date(r.at), allowWhileIdle: true }, extra: { url: /^(pay|late|env|sum):/.test(r.id) ? 'hub.html#dnes' : 'calendar.html?hub=1' } })) });
    for (const k in done) if (t - done[k] > 40 * 864e5 || (done[k] > t && !l.some(r => r.id === k))) delete done[k];
    l.forEach(r => { done[r.id] = r.at; }); LS.setItem(KR, JSON.stringify({ asked: M.asked, sig, done }));
    return p;
  }
  N.addListener('localNotificationActionPerformed', e => { const u = e.notification && e.notification.extra && e.notification.extra.url; if (u && page !== 'login.html') g.location.href = u; });

  /* ---------- tlačidlo Späť: najprv zavrie to, čo je otvorené, potom modul, v hube odloží appku ---------- */
  const esc = el => (el || d.activeElement || d.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const kryje = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return e.id !== 'lock' && s.position === 'fixed' && s.pointerEvents !== 'none' && s.visibility !== 'hidden' && r.width >= innerWidth - 1 && r.height >= innerHeight - 1; };
  let hlb = 0, spat = false; if (klima) g.addEventListener('hashchange', () => { if (spat) spat = false; else hlb++; });
  function naspat() {
    const dl = [...d.querySelectorAll('dialog[open]')].pop(); if (dl) return dl.close();
    if (d.body.classList.contains('navopen')) return d.body.classList.remove('navopen');
    if (klima) {
      const o = [...d.body.children].filter(kryje).pop();
      if (o) { esc(o.querySelector('input,button') || o); if (o.isConnected) o.click(); if (o.isConnected) { const b = [...o.querySelectorAll('button')].find(x => /^(Zavrieť|Zrušiť|Nie|×|✕)/.test(x.textContent.trim())); if (b) b.click(); } return; }
      if (d.getElementById('lock')) return P.App.minimizeApp();
      if (hlb > 0) { hlb--; spat = true; return g.history.back(); }
      return void (g.location.href = 'hub.html');
    }
    if (page === 'hub.html') return d.querySelector('#modal.show,#mod.show,#gs.show,#dnes:not([hidden])') ? esc(d.body) : P.App.minimizeApp();
    if (page === 'login.html') return P.App.minimizeApp();
    if (page === 'sprava.html') return void (g.location.href = 'hub.html');
    esc();
  }
  P.App.addListener('backButton', naspat);

  /* ---------- ikony v stavovom riadku podľa toho, či je stránka tmavá alebo svetlá ---------- */
  /* ikony stavového riadka a spodnej lišty podľa toho, čo je pod nimi; starší WebView stránku pod lišty nepustí, tam je tmavé okno appky */
  const styl = {}, podListami = () => { const t = d.createElement('i'); t.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)'; d.body.appendChild(t); const v = t.offsetHeight; t.remove(); return v > 0; };
  const lista = () => {
    const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(getComputedStyle(d.body).backgroundColor) || [0, 0, 0, 0], tma = page === 'login.html' || !podListami() || (+m[1] + +m[2] + +m[3]) / 3 < 128;
    [['StatusBar', tma || klima], ['NavigationBar', tma]].forEach(([bar, t]) => { const style = t ? 'DARK' : 'LIGHT'; if (styl[bar] !== style) { styl[bar] = style; P.SystemBars.setStyle({ style, bar }); } });
  };
  d.addEventListener('DOMContentLoaded', () => { lista(); setTimeout(lista, 600); new MutationObserver(() => setTimeout(lista, 50)).observe(d.documentElement, { attributes: true }); new MutationObserver(() => setTimeout(lista, 50)).observe(d.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] }); });

  g.TMSNative = {
    setReminders: list => { rad = rad.then(() => nastav(list)).then(p => { if (p && p !== 'granted' && list.some(r => /^test:/.test(r.id))) info('Upozornenia sú pre TMS vypnuté. Zapni ich v nastaveniach Androidu.', [['Nastavenia', () => P.Tms.settings()]]); }).catch(e => console.warn('Upozornenia:', e.message || e)); return rad; },
    saveBackup: async (name, json) => { await P.Tms.save({ name, mime: 'application/json', text: json, backup: true }); return { ok: true }; },
    print: async (name, html) => { await P.Tms.print({ name: String(name || 'TMS').replace(/\.pdf$/i, ''), html }); return { ok: true }; },
    back: naspat
  };
})(window);
