/* Nastavenie účtu: meno, e-mail a heslo. Jedno okno pre hub aj Klima Office, farby berie z témy stránky.
 * TMSUcet.open({ cloud: { email, change(stare, nove) }, logout, onChange }) – cloud je druhý účet (spoločná databáza Klima Office). */
(function (g) {
  'use strict';
  const d = g.document;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = '#ucet{--us:var(--surface,var(--surf,#fff));--ui:var(--ink,#14161b);--um:var(--muted,#5b6376);--ul:var(--line2,var(--line,#ccd));'
    + 'width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:auto;padding:22px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--ul);border-radius:18px;background:linear-gradient(var(--us),var(--us)),var(--bg,#fff);color:var(--ui);font:14px/1.45 Inter,"Segoe UI",system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.45);text-align:left}'
    + '#ucet::backdrop{background:rgba(4,8,18,.62)}#ucet *{box-sizing:border-box}#ucet h2{margin:0;font-size:20px;letter-spacing:-.02em}#ucet .m{margin:2px 0 16px;color:var(--um);overflow-wrap:anywhere}'
    + '#ucet form{display:grid;gap:12px;margin:0}#ucet .dva{display:grid;grid-template-columns:1fr 1fr;gap:12px}#ucet label{display:grid;gap:5px;font-size:13px;font-weight:600;color:var(--um);min-width:0}'
    + '#ucet input{width:100%;min-width:0;min-height:44px;padding:0 12px;border:1px solid var(--ul);border-radius:10px;background:var(--bg,transparent);color:var(--ui);font:16px Inter,"Segoe UI",system-ui,sans-serif}'
    + '#ucet .btn{min-height:44px;justify-self:start}#ucet p[role=status]{margin:0;min-height:20px;font-size:13px;color:var(--um)}#ucet p.ok{color:color-mix(in srgb,#16a34a 70%,var(--ui))}#ucet p.err{color:color-mix(in srgb,#ef4444 72%,var(--ui))}'
    + '#ucet details{border-top:1px solid var(--ul)}#ucet details:first-of-type{margin-top:8px}#ucet summary{min-height:48px;display:flex;align-items:center;font-weight:650;cursor:pointer;list-style:none}#ucet summary::-webkit-details-marker{display:none}#ucet summary::after{content:"";margin-left:auto;width:8px;height:8px;border:solid var(--um);border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .15s}#ucet details[open] summary::after{transform:rotate(225deg)}#ucet details form{padding-bottom:14px}'
    + '#ucet .pata{display:flex;gap:8px;justify-content:flex-end;border-top:1px solid var(--ul);padding-top:16px}#ucet [hidden]{display:none!important}@media (max-width:480px){#ucet{padding:18px}#ucet .btn{justify-self:stretch}}';
  const pole = (name, label, type, ac, value) => '<label>' + label + '<input name="' + name + '" type="' + type + '" autocomplete="' + ac + '" value="' + esc(value) + '"' + (type === 'text' ? ' maxlength="60"' : ' required') + '></label>';
  const form = (kluc, obsah, btn) => '<form data-f="' + kluc + '" novalidate>' + obsah + '<button class="btn primary">' + btn + '</button><p role="status"></p></form>';
  const cast = (nazov, f) => '<details name="ucet"><summary>' + nazov + '</summary>' + f + '</details>';
  /* skryté prihlasovacie meno: správca hesiel vie, ktorému účtu heslo patrí */
  const heslo = (kluc, mail) => form(kluc, '<input type="email" name="ucet" autocomplete="username" value="' + esc(mail) + '" hidden>' + pole('stare', 'Súčasné heslo', 'password', 'current-password')
    + pole('nove', 'Nové heslo (aspoň 8 znakov)', 'password', 'new-password') + pole('znova', 'Nové heslo ešte raz', 'password', 'new-password'), 'Zmeniť heslo');

  function open(o) {
    o = o || {}; if (d.getElementById('ucet')) return;
    const A = g.TMSAuth, tms = !!(A && A.ok());
    if (!d.getElementById('ucet-css')) { const s = d.createElement('style'); s.id = 'ucet-css'; s.textContent = CSS; d.head.appendChild(s); }
    const w = d.createElement('dialog'); w.id = 'ucet'; w.setAttribute('aria-labelledby', 'ucet-t');
    w.innerHTML = '<h2 id="ucet-t">Nastavenie účtu</h2><p class="m">' + esc(tms ? A.email() : o.cloud ? o.cloud.email : '') + '</p>'
      + (tms ? form('meno', '<div class="dva">' + pole('meno', 'Meno', 'text', 'given-name', A.meno()) + pole('priezvisko', 'Priezvisko', 'text', 'family-name', A.priezvisko()) + '</div>', 'Uložiť')
        + cast('Zmeniť e-mail', form('mail', pole('mail', 'Nový e-mail', 'email', 'email') + pole('stare', 'Súčasné heslo', 'password', 'current-password'), 'Zmeniť e-mail'))
        + cast('Zmeniť heslo', heslo('heslo', A.email())) : '')
      + (o.cloud ? cast('Zmeniť heslo do spoločnej databázy', heslo('db', o.cloud.email)) : '')
      + '<div class="pata">' + (o.logout ? '<button type="button" class="btn ghost" data-x="von">Odhlásiť sa</button>' : '') + '<button type="button" class="btn ghost" data-x="zavri">Zavrieť</button></div>';
    d.body.appendChild(w);

    const noveHeslo = v => {
      if (!v.stare) throw new Error('Zadaj súčasné heslo.');
      if (v.nove.length < 8) throw new Error('Nové heslo musí mať aspoň 8 znakov.');
      if (v.nove !== v.znova) throw new Error('Nové heslá sa nezhodujú.');
      return v.nove;
    };
    const akcie = {
      meno: async v => { await A.setName(v.meno, v.priezvisko); if (o.onChange) o.onChange(); return 'Uložené.'; },
      mail: async v => {
        if (!/^\S+@\S+\.\S+$/.test(v.mail.trim())) throw new Error('Zadaj platný e-mail.');
        if (!v.stare) throw new Error('Zadaj súčasné heslo.');
        await A.changeEmail(v.mail, v.stare);
        return 'Poslali sme ti e-mail, potvrď ho kliknutím na odkaz. Ak príde aj na starú adresu, potvrď oba. Dovtedy sa prihlasuješ pôvodným e-mailom.';
      },
      heslo: async v => { await A.changePassword(v.stare, noveHeslo(v)); return 'Heslo je zmenené.'; },
      db: async v => { await o.cloud.change(v.stare, noveHeslo(v)); return 'Heslo je zmenené.'; }
    };
    w.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, st = f.querySelector('[role=status]'), b = f.querySelector('button'), say = (t, c) => { st.textContent = t; st.className = c || ''; };
      if (b.disabled) return;
      b.disabled = true; say('Ukladám…');
      try { say(await akcie[f.dataset.f](Object.fromEntries(new FormData(f))), 'ok'); f.querySelectorAll('[type=password]').forEach(i => { i.value = ''; }); }
      catch (x) {
        const m = x.offline || x instanceof TypeError ? 'Bez internetu sa to zmeniť nedá. Skús to znova, keď budeš online.' : A ? A.msg({ msg: x.message }, x.status) : x.message;
        say(m === 'Nesprávny e-mail alebo heslo.' ? 'Súčasné heslo nie je správne.' : m, 'err');
      }
      b.disabled = false;
    });
    w.addEventListener('click', e => { const x = e.target.dataset && e.target.dataset.x; if (x) w.close(); if (x === 'von') o.logout(); });
    /* skratky a posúvanie stránky pod oknom (karusel, Ctrl+K) sa nesmú spustiť */
    ['keydown', 'wheel'].forEach(t => w.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    w.addEventListener('close', () => w.remove());
    w.showModal();
  }
  g.TMSUcet = { open };
})(window);
