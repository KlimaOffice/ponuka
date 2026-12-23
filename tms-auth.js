/* TMS prihlasovanie: jedno prihlásenie pre hub a moduly (Supabase Auth, e-mail + heslo).
 * Načítava sa v <head> ako prvý skript, aby sa nechránená stránka vôbec nezobrazila.
 *  - session sa drží v localStorage ("Zostať prihlásený") alebo sessionStorage (len do zatvorenia okna)
 *  - offline-first: platnosť session sa pri chýbajúcom internete NEKONTROLUJE, appka beží s lokálnymi dátami
 *  - lokálne dáta patria prihlásenému používateľovi: pri prihlásení iného účtu sa dáta predchádzajúceho odložia (stash) a vrátia po jeho návrate
 *  - používa sa len anon/publishable kľúč */
(function (g) {
  'use strict';
  const LS = g.localStorage, SS = g.sessionStorage, KC = 'tms.auth.cfg', KS = 'tms.auth.sess', KO = 'tms.auth.owner', KST = 'tms.stash.';
  const jget = (st, k) => { try { const v = st.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const page = (g.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const isLogin = page === 'login.html';
  /* data-soft (Klima Office): bez prihlásenia do hubu stránku neblokuj, s prihlásením platí zákaz modulu ako všade */
  const soft = !!(g.document.currentScript && g.document.currentScript.hasAttribute('data-soft'));
  /* kľúče, ktoré sú nastavením vzhľadu a patria zariadeniu, nie používateľovi */
  const KEEP = /^(tms\.(theme|accent|fx|nav|density|scale|lastBackup|nudged|last|arrive|dismiss|auth\.|stash\.|hubview)|test\.)/;
  const DATA = /^(tms\.|stavba\.|sukromny\.|elsys\.|rozpocet\.|klimaoffice[:\-])/;   /* aj Klima Office: dáta a prihlásenie do spoločnej databázy (klimaoffice:*, klimaoffice-cloud) */
  const A = { isLogin };

  /* ---------- pripojenie ---------- */
  A.cfg = () => { const c = jget(LS, KC) || g.TMS_AUTH_DEFAULT || {}; return c.url && c.key ? c : null; };
  A.redirectUrl = () => { const c = jget(LS, KC) || g.TMS_AUTH_DEFAULT || {}; if (c.redirect) return c.redirect; return /^https?:/.test(g.location.protocol) && !g.Capacitor ? g.location.origin + g.location.pathname.replace(/[^/]*$/, 'login.html') : ''; };
  A.setCfg = c => {
    if (!c) { LS.removeItem(KC); return; }
    const url = String(c.url || '').trim().replace(/\/+$/, ''), key = String(c.key || '').trim();
    if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(url)) throw new Error('Adresa projektu musí začínať https:// (napr. https://abcd.supabase.co).');
    if (key.length < 20) throw new Error('Kľúč vyzerá príliš krátky. Vlož anon (publishable) kľúč.');
    if (/service_role/i.test(key) || A.roleOf(key) === 'service_role') throw new Error('Toto je kľúč service_role. Ten sem nikdy nevkladaj, použi anon (publishable) kľúč.');
    LS.setItem(KC, JSON.stringify({ url, key, redirect: String(c.redirect || '').trim() }));
  };
  A.roleOf = k => { try { return JSON.parse(atob(String(k).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return ''; } };

  /* ---------- session ---------- */
  A.session = () => jget(LS, KS) || jget(SS, KS);
  A.ok = () => !!(A.session() && A.session().access);
  A.email = () => (A.session() || {}).email || '';
  A.uid = () => (A.session() || {}).uid || '';
  A.meno = () => (A.session() || {}).meno || '';
  A.priezvisko = () => (A.session() || {}).priezvisko || '';
  const store = (s, remember) => { (remember ? LS : SS).setItem(KS, JSON.stringify(s)); (remember ? SS : LS).removeItem(KS); };   /* najprv zapísať: iná karta by medzi zmazaním a zápisom videla odhlásenie */
  const names = (u, old) => { const m = (u && u.user_metadata) || old || {}; return { meno: String(m.meno || '').trim(), priezvisko: String(m.priezvisko || '').trim() }; };
  const mk = (j, remember, old) => Object.assign(names(j.user, old), { access: j.access_token, refresh: j.refresh_token || (old && old.refresh) || '', exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (old && old.email) || '', uid: (j.user && j.user.id) || (old && old.uid) || '', remember: remember !== undefined ? !!remember : !!(old && old.remember) });

  async function req(method, path, body, tok) {
    const c = A.cfg(); if (!c) throw Object.assign(new Error('Pripojenie k Supabase nie je nastavené.'), { setup: true });
    let r;
    try { r = await fetch(c.url + path, { method, headers: Object.assign({ apikey: c.key, 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { throw Object.assign(new Error('Bez internetu sa prihlásiť nedá. Skús to znova, keď budeš online.'), { offline: true }); }
    const txt = await r.text(); let j = {}; try { j = txt ? JSON.parse(txt) : {}; } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(A.msg(j, r.status)), { status: r.status, code: j.error_code || j.error || '' });
    return j;
  }
  /* zrozumiteľné slovenské hlášky */
  A.msg = (j, st) => {
    const m = String(j.error_description || j.msg || j.message || j.error || '').toLowerCase(), c = String(j.error_code || '').toLowerCase();
    if (/invalid login|invalid_credentials/.test(m + c)) return 'Nesprávny e-mail alebo heslo.';
    if (/email not confirmed|email_not_confirmed/.test(m + c)) return 'E-mail ešte nie je potvrdený. Klikni na odkaz v e-maile, ktorý sme ti poslali.';
    if (/already registered|user_already_exists|already been registered/.test(m + c)) return 'Tento e-mail už je zaregistrovaný. Skús sa prihlásiť alebo obnov heslo.';
    if (/signup.*disabled|signups not allowed|signup_disabled/.test(m + c)) return 'Registrácia je vypnutá. Účet ti musí vytvoriť správca.';
    if (/password.*(short|least|weak)|weak_password/.test(m + c)) return 'Heslo je príliš slabé. Použi aspoň 8 znakov.';
    if (/rate limit|over_email_send_rate_limit|too many/.test(m + c) || st === 429) return 'Príliš veľa pokusov. Počkaj chvíľu a skús to znova.';
    if (/valid email|email_address_invalid/.test(m + c)) return 'Zadaj platný e-mail.';
    if (/same password|same_password/.test(m + c)) return 'Nové heslo musí byť iné ako staré.';
    if (/jwt|expired|session_not_found|refresh_token/.test(m + c)) return 'Odkaz alebo prihlásenie vypršalo. Požiadaj o nový.';
    return j.error_description || j.msg || j.message || ('Chyba servera (' + st + ').');
  };

  /* ---------- dáta patria používateľovi ---------- */
  const dataKeys = () => { const o = []; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (DATA.test(k) && !KEEP.test(k)) o.push(k); } return o; };
  A.adopt = uid => {
    if (!uid) return;
    const owner = LS.getItem(KO);
    if (!owner) { LS.setItem(KO, uid); return; }               /* prvé prihlásenie: existujúce dáta v zariadení patria tomuto používateľovi */
    if (owner === uid) return;
    const st = {}; dataKeys().forEach(k => { st[k] = LS.getItem(k); LS.removeItem(k); });
    try { LS.setItem(KST + owner, JSON.stringify(st)); } catch (e) { Object.keys(st).forEach(k => LS.setItem(k, st[k])); throw new Error('Nepodarilo sa bezpečne odložiť dáta predchádzajúceho používateľa (plné úložisko).'); }
    const back = jget(LS, KST + uid); if (back) { Object.keys(back).forEach(k => LS.setItem(k, back[k])); LS.removeItem(KST + uid); }
    LS.setItem(KO, uid);
  };

  /* ---------- prihlásenie, registrácia, obnova hesla ---------- */
  A.login = async (email, pw, remember) => {
    const j = await req('POST', '/auth/v1/token?grant_type=password', { email: String(email).trim(), password: pw });
    if (!j.access_token) throw new Error('Prihlásenie sa nepodarilo.');
    const s = mk(j, remember); A.adopt(s.uid); store(s, remember);
    try { await A.loadAccess(); } catch (e) {}        /* čerstvé oprávnenie, nie staré z cache */
    return s;
  };
  A.signup = async (email, pw, remember) => {
    const j = await req('POST', '/auth/v1/signup', { email: String(email).trim(), password: pw });
    if (j.access_token) { const s = mk(j, remember); A.adopt(s.uid); store(s, remember); return { session: s }; }
    return { confirm: true };
  };
  A.recover = async email => { const r = A.redirectUrl(); await req('POST', '/auth/v1/recover' + (r ? '?redirect_to=' + encodeURIComponent(r) : ''), { email: String(email).trim() }); };
  A.setPassword = async (pw, token) => { await req('PUT', '/auth/v1/user', { password: pw }, token); };
  /* ---------- nastavenie účtu (tms-ucet.js) ---------- */
  const putUser = async (patch, tok, qs) => { const u = await req('PUT', '/auth/v1/user' + (qs || ''), patch, tok), s = A.session(); store(Object.assign({}, s, names(u, s), { email: u.email || s.email }), s.remember); };
  /* pred citlivou zmenou over súčasné heslo; nová session ostane prihlásená aj po zmene hesla */
  const relog = async pw => { const s = A.session(), n = mk(await req('POST', '/auth/v1/token?grant_type=password', { email: s.email, password: pw }), undefined, s); store(n, s.remember); return n.access; };
  A.setName = async (meno, priezvisko) => putUser({ data: { meno: String(meno).trim(), priezvisko: String(priezvisko).trim() } }, await A.token());
  A.changePassword = async (old, pw) => putUser({ password: pw }, await relog(old));
  A.changeEmail = async (email, pw) => { const t = await relog(pw), r = A.redirectUrl(); await putUser({ email: String(email).trim() }, t, r ? '?redirect_to=' + encodeURIComponent(r) : ''); };
  A.logout = async (goLogin) => {
    const s = A.session();
    if (s && s.access && A.cfg() && navigator.onLine) { try { await Promise.race([req('POST', '/auth/v1/logout', null, s.access), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} }
    LS.removeItem(KS); SS.removeItem(KS);
    if (goLogin !== false) g.location.replace('login.html');
  };

  /* token pre ďalšie služby; offline vráti uloženú hodnotu a session ostáva platná */
  let refreshing = null;
  A.refresh = async () => {
    const s = A.session(); if (!s || !s.refresh || !A.cfg()) return s;
    if (refreshing) return refreshing;
    const same = () => { const c = A.session(); return !!c && c.refresh === s.refresh; };   /* medzitým sa mohol odhlásiť alebo prihlásiť iný účet */
    refreshing = (async () => {
      try { const j = await req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }); if (!same()) return A.session(); const n = mk(j, undefined, s); store(n, s.remember); return n; }
      catch (e) { if (!same()) return A.session(); if (e.offline || !e.status || e.status >= 500) return s; if (e.status === 400 || e.status === 401 || e.status === 403) { await A.logout(true); } return s; }
      finally { refreshing = null; }
    })();
    return refreshing;
  };
  A.token = async () => { let s = A.session(); if (!s) return ''; if (s.exp - Date.now() < 60000) s = await A.refresh(); return (s && s.access) || ''; };

  /* ---------- prístup k modulom (tabuľka pristup, sql/pristup-supabase.sql) ----------
   * cache v tms.auth.access.<uid>: {schvaleny,admin,moduly} alebo {open:true}, ak tabuľka v projekte ešte neexistuje (nikto sa nezamkne) */
  const MODFILE = { 'sukromny.html': 'sukromny', 'klima-office.html': 'klima', 'app.html': 'klima', 'elsys.html': 'elsys', 'stavba.html': 'stavba', 'calendar.html': 'kalendar', 'rozpocet.html': 'rozpocet' };
  A.MODULES = ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'];
  const KA = () => 'tms.auth.access.' + A.uid();
  /* zmena oprávnenia oproti tomu, s čím sa stránka načítala (aj keď ju zapísala iná karta) -> udalosť tms-access */
  let seen = LS.getItem(KA());
  const notify = () => { const n = LS.getItem(KA()); if (n !== seen) { seen = n; g.dispatchEvent(new Event('tms-access')); } };
  A.access = () => A.uid() ? jget(LS, KA()) : null;
  A.canUse = key => { const a = A.access(); if (!a || a.open) return true; return !!(a.schvaleny && (a.admin || (a.moduly || []).includes(key))); };
  A.isAdmin = () => { const a = A.access(); return !!(a && a.admin && a.schvaleny); };
  A.loadAccess = async () => {
    const s = A.session(); if (!s || !A.cfg()) return A.access();
    try {
      const t = await A.token();
      const r = await req('GET', '/rest/v1/pristup?select=*&user_id=eq.' + encodeURIComponent(s.uid), null, t);
      if (!Array.isArray(r)) return A.access();      /* neočakávaná odpoveď: nič nemeň */
      const row = r[0];
      const a = row ? { schvaleny: !!row.schvaleny, admin: !!row.admin, moduly: Array.isArray(row.moduly) ? row.moduly : [] } : { schvaleny: false, admin: false, moduly: [] };
      LS.setItem('tms.auth.access.' + s.uid, JSON.stringify(a)); notify(); return a;
    } catch (e) {
      if (e.status === 404 || /PGRST205|PGRST200|42P01/.test(e.code || '') || /pristup/.test(e.message || '') && e.status === 404) { LS.setItem('tms.auth.access.' + s.uid, JSON.stringify({ open: true })); notify(); return { open: true }; }
      return A.access();   /* sieť padla, 401, 5xx: ostáva posledné známe oprávnenie */
    }
  };
  A.guardAccess = () => {
    if (isLogin || !A.ok()) return;
    const a = A.access(); if (!a || a.open) return;
    if (!a.schvaleny) { g.location.replace('login.html?cakam=1'); return; }
    if ((page in MODFILE && !A.canUse(MODFILE[page])) || (page === 'sprava.html' && !A.isAdmin())) g.location.replace('hub.html');
  };

  /* ---------- ochrana stránky ---------- */
  const safeNext =n => /^[\w.-]+\.html(\?[\w=&%.\-]*)?(#[\w\-=&.%]*)?$/i.test(n || '') && !/^login\.html/i.test(n) ? n : 'hub.html';
  A.safeNext = safeNext;
  if (!isLogin && !soft && !A.ok()) {
    try { g.document.documentElement.style.visibility = 'hidden'; } catch (e) {}
    g.location.replace('login.html?next=' + encodeURIComponent((g.location.pathname.split('/').pop() || 'hub.html') + g.location.search));
    A.blocked = true;
  }
  if (!isLogin && A.ok()) {
    /* tichá obnova tokenu, keď je internet; neprihlási nás von kvôli výpadku siete */
    const recheck = () => A.loadAccess().then(A.guardAccess);
    A.guardAccess();                                   /* hneď z uloženého oprávnenia */
    if (!A.access() && A.cfg() && navigator.onLine) { g.document.documentElement.style.visibility = 'hidden'; const show = () => { g.document.documentElement.style.visibility = ''; }; Promise.race([recheck(), new Promise(r => setTimeout(r, 3000))]).then(show, show); }
    else if (navigator.onLine) recheck();
    setTimeout(() => { if (navigator.onLine) A.refresh(); }, 4000);
    g.addEventListener('online', () => { A.refresh(); recheck(); });
    setInterval(() => { if (navigator.onLine) A.refresh(); }, 600000);
    /* zmena prístupu od správcu sa prejaví do 15 sekúnd, na skrytej stránke hneď po návrate */
    const live = () => { if (navigator.onLine && g.document.visibilityState === 'visible') recheck(); };
    setInterval(live, 15000); g.document.addEventListener('visibilitychange', live);
    g.addEventListener('storage', e => { if (e.key === KS && !A.ok()) g.location.replace('login.html'); else if (e.key === KA()) { notify(); A.guardAccess(); } });
  }
  /* web: stránky sa otvoria aj bez internetu (sw.js); v aplikácii pre Windows a Android sú súbory priamo v nej */
  if (g.navigator.serviceWorker && /^https?:$/.test(g.location.protocol) && !g.Capacitor && !/Electron/i.test(g.navigator.userAgent)) g.addEventListener('load', () => g.navigator.serviceWorker.register('sw.js').catch(() => {}));
  g.TMSAuth = A;
})(window);
