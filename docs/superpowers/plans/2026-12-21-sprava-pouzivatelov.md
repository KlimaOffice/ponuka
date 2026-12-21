# Správa používateľov Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrácia je otvorená, nový účet nič nevidí, kým ho admin (martin.kovac01@gmail.com) neschváli a nepovolí mu moduly cez nový modul `sprava.html`.

**Architecture:** Tabuľka `pristup` v Supabase projekte prihlasovania (RLS, admin v DB). `tms-auth.js` načíta vlastný riadok, cachuje ho offline a v guarde presmeruje neschválených/nepovolené moduly. Ak tabuľka neexistuje, appka beží ako doteraz.

**Tech Stack:** Supabase REST + RLS (SQL), vanilla JS, Playwright s mockom Supabase.

**Spec:** `docs/superpowers/specs/2026-12-21-sprava-pouzivatelov-design.md`

## Global Constraints
- Odpovede a texty UI po slovensky; modul 2 (`klima-office.html`) nemeniť.
- Do appky len anon kľúč, nikdy `service_role`; žiadne reálne heslá, v testoch vymyslené údaje.
- Verzia len v `electron/package.json` → `6.2.0`; záloha `E:\TMS-zaloha6` pred zmenou.
- Nové štýly cez tokeny tms-ui.css; mobil 390 px, dotykové prvky min. 44 px.
- Kľúče modulov: `sukromny`, `klima`, `elsys`, `stavba`, `kalendar`, `rozpocet`.

## Review Focus
- Tabuľka `pristup` neexistuje (404/PGRST205) → nikto sa nezamkne.
- Sieť nedostupná → použije sa cache práv, nie zamknutie.
- Admin si nemôže odobrať admina ani schválenie.
- Existujúci účet pred SQL dostane plný prístup (nezamkne sa Martin).
- Admin-only stránka `sprava.html` pre bežného používateľa presmeruje na hub.

---

### Task 1: SQL `sql/pristup-supabase.sql`

**Files:** Create `sql/pristup-supabase.sql`

**Interfaces:** Produces tabuľku `public.pristup(user_id uuid pk, email text, schvaleny bool, admin bool, moduly text[], vytvorene timestamptz)` a funkciu `public.je_admin() returns bool`.

- [ ] **Step 1:** Napísať idempotentný skript: tabuľka, `je_admin()` (security definer, `search_path=public`), RLS (select vlastný riadok alebo admin; update/insert/delete len admin), `grant select,update on pristup to authenticated`, `revoke all from anon`.
- [ ] **Step 2:** Trigger `on_auth_user_created` na `auth.users` (security definer) vkladá riadok `schvaleny=false`; prvý riadok pre `martin.kovac01@gmail.com` ak sa už zaregistruje, tiež `schvaleny=true, admin=true`.
- [ ] **Step 3:** Spätné doplnenie: `insert ... select` pre všetky existujúce `auth.users` so `schvaleny=true`, všetkými modulmi, `on conflict do nothing`; potom `update` admin=true pre e-mail Martina.
- [ ] **Step 4:** Pre `docs`/`events` (ak existujú) pridať do politík `docs_own`/`events_own` podmienku `exists(select 1 from pristup p where p.user_id=auth.uid() and p.schvaleny)`; kolekcie nemapovať na moduly (len `schvaleny`).
- [ ] **Step 5:** Záloha, commit `sql: pristup`.

### Task 2: Klient `tms-auth.js` (prístup + guard)

**Files:** Modify `tms-auth.js`; Test `tests/pristup.spec.js` (nový, mock REST `/rest/v1/pristup`)

**Interfaces:** Produces `TMSAuth.access(): {schvaleny,admin,moduly}|null` (z cache `tms.auth.access.<uid>`), `TMSAuth.loadAccess(): Promise<obj|null>` (GET `/rest/v1/pristup?user_id=eq.<uid>&select=*` s tokenom; 404/PGRST205 → uloží `{open:true}`), `TMSAuth.canUse(key): bool`, `TMSAuth.isAdmin(): bool`.

- [ ] **Step 1:** Testy: neschválený → `login.html?cakam=1`; schválený s `moduly:['elsys']` otvorí elsys, `sukromny` presmeruje na hub; `{open:true}` (404) pustí všade; offline s cache pustí; admin → `isAdmin()` true.
- [ ] **Step 2:** Spustiť, overiť že padajú.
- [ ] **Step 3:** Implementovať funkcie; guard (po kontrole relácie) z cache okamžite, potom `loadAccess()` na pozadí a pri zmene stavu presmerovať; opakovať každých 10 min spolu s refresh. Modul stránky určiť z názvu súboru (mapa súbor → kľúč); `hub.html`, `login.html` bez kontroly modulu, `sprava.html` vyžaduje admina.
- [ ] **Step 4:** Spustiť testy → prechádzajú. Commit.

### Task 3: Login: registrácia + „Čaká na schválenie"

**Files:** Modify `login.html`, `tests/prihlasenie.spec.js`

**Interfaces:** Consumes `TMSAuth.signup`, `TMSAuth.loadAccess`.

- [ ] **Step 1:** Test: vráti sa odkaz „Zaregistrovať sa" a formulár (z zálohy `E:\TMS-zaloha5\login.html`); po registrácii zobrazí pohľad `vWait` „Čaká na schválenie" (tlačidlá Skontrolovať znova, Odhlásiť sa); `login.html?cakam=1` ho ukáže tiež; po schválení (mock) „Skontrolovať znova" presmeruje na hub. Pôvodný test „registracia nie je dostupna" nahradiť.
- [ ] **Step 2:** Obnoviť formulár a `A.signup` volanie z `E:\TMS-zaloha5`/gitu (6.1.0), pridať `vWait`.
- [ ] **Step 3:** Testy prejsť, commit.

### Task 4: Hub, menu a paleta len povolené moduly

**Files:** Modify `hub.html`, `tms-shell.js`; Test `tests/pristup.spec.js`

- [ ] **Step 1:** Test: schválený s `['elsys']` vidí v hube a v Ctrl+K len Práca ElsysPro (+ Kalendár len ak povolený); admin v palete vidí „Správa používateľov".
- [ ] **Step 2:** `MODS` filtrovať podľa `TMSAuth.canUse(key)` (hub: mapa `key`→kľúč prístupu `private→sukromny, klima, elsys, stavba, cal→kalendar, budget→rozpocet`); STEP/N počítať z filtrovaného poľa; menu a paleta v `tms-shell.js` rovnako; admin príkaz + odkaz v `userBlock()`.
- [ ] **Step 3:** Testy prejsť; desktop sada (`v6.spec.js`) musí stále prejsť (bez tabuľky = `open`, všetko viditeľné). Commit.

### Task 5: Modul `sprava.html`

**Files:** Create `sprava.html`; Modify `tests/helpers.js` (voliteľne), `tests/pristup.spec.js`

**Interfaces:** Consumes `TMSAuth.token()`, `TMSAuth.cfg()`, `TMSAuth.isAdmin()`. REST: GET `/rest/v1/pristup?select=*&order=vytvorene.desc`, PATCH `/rest/v1/pristup?user_id=eq.<id>` s `{schvaleny,moduly}`.

- [ ] **Step 1:** Testy: admin vidí tabuľku, „Schváliť" pošle PATCH `schvaleny:true`, zaškrtnutie modulu pošle PATCH s `moduly`; bežný používateľ → hub; vlastný riadok admina nemá „Odobrať"; mobil 390 bez horizontálneho posunu.
- [ ] **Step 2:** Implementovať stránku v dizajne 6.0 (tms-ui.css, tms-shell.js, `tms-config.js`, `tms-auth.js`), vyhľadávanie, filtre Čakajúci/Schválení, toasty cez `TMSShell.toast`.
- [ ] **Step 3:** Testy prejsť, commit.

### Task 6: Zabalenie, dokumentácia, verzia

**Files:** Modify `build.js`/`tests/app.spec.js` (počet súborov ak je pevný), `electron/package.json` (6.2.0), `PRACA.md`, `CLAUDE.md` (zmienka o sprava.html)

- [ ] **Step 1:** Zahrnúť `sprava.html` do buildu; opraviť počet súborov v `app.spec.js` (16→17).
- [ ] **Step 2:** `PRACA.md` sekcia 6.2.0: spustiť `sql/pristup-supabase.sql`, registráciu v Supabase nechať zapnutú (odporúčanie z 6.1.1 neplatí), prípadné potvrdenie e-mailu.
- [ ] **Step 3:** `node build.js`, potom `npx playwright test` celá sada → všetko zelené; screenshot `screenshots/sprava.png`. Commit (push len na požiadanie).
