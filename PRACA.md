# Fázy 1 až 5 (verzia 7.0) – práve prebieha

**ŠTART: 2026-12-23 14:13:50** (koniec najskôr 18:13:50)

- Záloha pred prácou: `E:\TMS-zaloha7` (3 347 súborov). Pracujem vo vetve `faza7` v oddelenej kópii `E:\TMS\TMS-praca`, do `main` ide až otestovaná vec.
- **Upozornenie, veľké sťahovanie:** na zostavenie Android aplikácie sťahujem do `E:\Android` JDK 21, Android SDK a Gradle a emulátor na vyskúšanie (spolu asi 5 až 7 GB). Nič sa neinštaluje do systému, priečinok môžeš neskôr zmazať.

## Čo sa synchronizovalo pred touto prácou
| Údaje | Kde boli | Problém |
|---|---|---|
| Moduly 1, 3, 4, 6 (`<modul>.docs`) | localStorage, Supabase len po ručnom pripojení v ⚙ každého modulu | v spoločnom projekte by sa údaje modulov pomiešali (tabuľka `docs` nerozlišuje modul), staršia zmena mohla prepísať novšiu |
| Kalendár (`tms.events`) | localStorage, Supabase po ručnom pripojení | pri konflikte sa jedna verzia stratila, na dvoch zariadeniach vznikali duplicitné udalosti z modulov |
| Ranný plán (`tms.plan.*`), bežiaci časovač (`elsys.timer`) | len localStorage | nesynchronizovalo sa vôbec |
| Klima Office (`klimaoffice:quotes, montaze, customers, events, expenses, cases, doklady, cenyzmeny, ulohy, app/*`) | spoločná databáza Klima Office | bez internetu len na čítanie, zmeny sa neuložili |

---
# Verzia 6.3.0 – nastavenie účtu, okamžitý prístup k modulom, ponuka s jednou klímou (22. 12. 2026)

- **Prístup k modulom naživo:** zmena v Správe používateľov sa prejaví do 15 sekúnd. Zakázaný modul zmizne z hubu a kto ho má otvorený, presunie sa do hubu. Platí to aj pre Klima Office (`tms-auth.js data-soft`: bez prihlásenia do hubu funguje ako doteraz).
- **Nastavenie účtu** (`tms-ucet.js`): meno, priezvisko, e-mail, heslo. V hube tlačidlo Účet, v Klima Office karta Môj účet v Zálohe, kde sa dá zmeniť aj heslo do spoločnej databázy. Meno je v `user_metadata` a ide do pozdravov.
- **Klima Office, Záloha a nastavenia:** dva stĺpce bez dier, zálohovanie v jednej karte, čitateľné roly.
- **Klima Office, ponuka:** na spoločné položky a varianty sa delí až od dvoch zariadení. Staršia ponuka s jedným zariadením a percentuálnou zľavou si nechá pôvodnú cenu (`oldDisc`).
- **SQL:** `sql/ucet-supabase.sql` (nepovinné, zmenený e-mail sa ukáže aj v Správe používateľov).
- Test: `tests/ucet.spec.js`.

# Verzia 6.2.10 – Klima Office: zoznam používateľov (22. 12. 2026)

- **Používatelia a role:** zoznam sa načítal len raz po otvorení Klima Office, preto v ňom nový účet chýbal. Teraz sa načíta pri každom otvorení karty Záloha a nastavenia. Pri výpadku siete ostane posledný načítaný zoznam.
- Registrácia v Supabase projekte Klima Office má byť zapnutá len na čas, keď sa niekto registruje.
- Web (GitHub Pages) sa zostavuje z vetvy `redizajn`, nie z `main`. Nová verzia treba poslať do oboch.
- Test: `tests/pristup.spec.js`.

# Verzia 6.2.9 – Opravy mobilného zobrazenia (22. 12. 2026)

- **Správa používateľov:** zoznam sa nedal posúvať (ani na počítači) a okno bolo v ľavom hornom rohu. Opravené oboje.
- **Hub:** na malých telefónoch a naležato boli odhlásenie, „Otvoriť“ alebo bodky mimo obrazovky. V okne „Vzhľad a záloha“ sa prekrývali tlačidlá a farby mali biele bodky.
- **Menu:** naležato zmizli záložky; po otvorení nastavení alebo výbere dňa ostávalo menu otvorené; v zásuvke bolo zbytočné „Zbaliť menu“.
- **Moduly 1, 3, 4, 6:** nová záložka začína hore; dlhé názvy neroztiahnu stránku; polia majú 16 px (iPhone stránku nepribližuje); väčšie tlačidlá; v návykoch je hneď vidieť dnešok; vo výkaze sedia súčty pod stĺpcami; prvý stĺpec tabuliek ostáva pri posúvaní na mieste.
- **Kalendár:** nepreteká na 320 px, čitateľnejšie udalosti v mesiaci a týždni, v kompaktnej hustote bez dvojitého okraja.
- **Prihlásenie:** tlačidlá vpravo hore pri posúvaní neprekrývajú formulár.
- Okraje rátajú s výrezom displeja (safe-area). Na skutočnom iPhone to nie je overené.
- **Klima Office** (`klima-office.html`, výnimka z pravidla NEMENIŤ na žiadosť): stránka sa už nerozťahuje do strany; záložky Skladu, Servisu a Obratu sa dajú posúvať prstom a otvorená je vždy vidieť; tabuľky (sklad, doklady, inventúra, objednávka, servis, výdavky, cenník, protokol, detail zákazníka) sú na telefóne kartičky; väčšie tlačidlá.
- `app.html` (web a telefón) je znova presná kópia `klima-office.html`, pribudla v nej registrácia, odobratie prístupu a zmazanie účtu. **Po každej zmene `klima-office.html` ju skopíruj do `app.html`**, stráži to test.
- Verejná ponuka (`index.html` a šablóna `SHARE_SITE`): dlhá pripomienka neroztiahne stránku, pole má 16 px.
- Testy: `tests/mobil.spec.js`, `tests/klima-mobil.spec.js` (vymyslené údaje v `tests/klima-udaje.js`).

# Verzia 6.2.8 – Klima Office: registrácia, odobratie prístupu, zmazanie účtu (22. 12. 2026)

- **Registrácia:** na karte Spoločná databáza (Záloha a nastavenia) je tlačidlo **Zaregistrovať sa**. Vytvorí účet bez prihlásenia. V Supabase projekte Klima Office musí byť zapnuté Authentication → Sign In / Providers → *Allow new users to sign up*.
- **Odobrať prístup:** v karte Používatelia a role (len majiteľ). Zavolá `set_role(user, '')`, ktorá zruší rolu a stráži posledného majiteľa. Žiadne nové SQL.
- **Zmazať účet:** dialóg, v ktorom treba napísať e-mail. Volá `zmaz_ucet(p_user)`. **Spusti `sql/zmaz-ucet-klima.sql` v projekte Klima Office**, inak skončí chybou. Funkciu smie volať len majiteľ, nezmaže seba ani iného majiteľa.
- Testy: `tests/pristup.spec.js` (registrácia, odobratie, zmazanie s vymyslenými účtami).

# Verzia 6.2.5 – Zmazanie účtu zo Správy používateľov (21. 12. 2026)

- V Správe používateľov pribudlo tlačidlo **Zmazať účet** (nie pri vlastnom účte ani pri správcovi). Otvorí potvrdenie, v ktorom musíš napísať e-mail používateľa. Zmazanie sa nedá vrátiť.
- Zmaže sa účet z Supabase (auth.users) aj jeho riadok v `pristup` a dáta v `docs` a `events`. Súbory v úložisku môžu ostať.
- **Ručne v Supabase (nie je urobené):** v projekte prihlasovania (Calendar) spusti `sql/zmaz-ucet-supabase.sql` (SQL Editor → New query → vlož → Run). Vytvorí funkciu `zmaz_ucet`, ktorú môže volať len admin. Bez tohto skriptu tlačidlo ukáže „Účet sa nepodarilo zmazať“.
- Testy: `tests/pristup.spec.js` (mazanie s potvrdením, zlyhanie, skryté tlačidlo pri správcovi).

# Cloudová záloha osobných modulov: projekt „TMS“ (návod, 21. 12. 2026)

Cieľ: moduly 1, 3, 4, 5 a 6 majú dáta v cloude, každý používateľ len svoje. Klima Office (modul 2) ostáva vo vlastnom projekte s rolami a spoločnými dátami, nemení sa.

**Ako to funguje:** jeden spoločný Supabase projekt. Každý riadok má `user_id` a databáza (RLS) vráti len riadky prihláseného používateľa, a to len ak ho admin schválil. Jakub neuvidí tvoje dáta a ty jeho.

**Postup (robíš ty v Supabase a v appke):**
1. supabase.com → **New project**, názov napr. „TMS“, región EU. Heslo databázy si zvoľ a ulož, nikomu ho nedávaj.
2. **SQL Editor** → New query → vlož celý `sql/tms-projekt-supabase.sql` → Run. Skript je bezpečný na opakované spustenie.
3. **Authentication → Sign In / Providers**: registrácia musí byť zapnutá (Allow new users to sign up).
4. **Authentication → URL Configuration**: Site URL a Redirect URLs nastav na adresu webu s `login.html` (kvôli obnove hesla).
5. **Project Settings → API**: skopíruj Project URL a Publishable (anon) kľúč. Nikdy nie service_role.
6. V appke na prihlasovacej stránke klikni na ozubené koliesko (Pripojenie), vlož URL a kľúč a ulož. Alternatíva: vyplň `tms-config.js` a zbuilduj appku.
7. Zaregistruj sa v appke e-mailom `martin.kovac01@gmail.com`, potvrď e-mail a vráť sa do SQL Editora. Spusti skript znova (nastaví ťa ako admina) alebo len jeho časť „5) Admin“.
8. Odhlás sa a prihlás. V Správe používateľov (Ctrl+K) schvaľuj ďalších ľudí.
9. V každom module (⚙) zadaj **ten istý** Project URL a kľúč ako v prihlasovaní. Modul potom použije tvoje prihlásenie. Ak je v module niečo lokálne, pri prvom pripojení sa to nahrá do cloudu, **pred tým si spravte zálohu** (Ctrl+K → záloha).

**Dôležité:**
- Účty z projektu Klima Office sa sem **neprenášajú**. Ľudia sa v novom projekte zaregistrujú znova.
- Prihlasovací projekt sa tým zmení z Klima Office na TMS. Klima Office si cloud pripojenie drží osobitne (karta Spoločná databáza), nezmení sa.
- V appke je zmena: zápis do `docs` používa kľúč `user_id,col,id` (pevné id ako settings/main sa tak medzi používateľmi nezrazí). V starých projektoch s kľúčom `col,id` appka sama prejde na starý spôsob.
- Neskúšané proti reálnej databáze Supabase, over po prvom pripojení: zmeň položku v module a skontroluj ju v Table Editore (tabuľka `docs`).

# Verzia 6.2.0 – Správa používateľov a prístup k modulom (21. 12. 2026)

**Čo sa zmenilo**
- Vrátila sa **registrácia** na `login.html`. Nový účet nemá prístup, vidí len „Čaká na schválenie“ a môže sa odhlásiť.
- Nová tabuľka `pristup` (e-mail, schválený, admin, zoznam modulov) a RLS v `sql/pristup-supabase.sql`.
- Nový modul **Správa používateľov** (`sprava.html`): vidí ho len admin. Otvoríš ho z palety Ctrl+K („Správa používateľov“) alebo ikonou v bloku používateľa v menu. Filter Čakajúci/Schválení/Všetci, vyhľadávanie, tlačidlá Schváliť / Odobrať prístup a zaškrtávanie modulov.
- Hub, menu modulov a paleta ukazujú len moduly, ktoré má používateľ povolené. Stránka nepovoleného modulu presmeruje na hub.
- `TMSAuth`: `access()`, `canUse(kľúč)`, `isAdmin()`, `loadAccess()`; oprávnenie sa ukladá lokálne, takže offline appka funguje podľa posledného známeho stavu.
- Záloha pred prácou: `E:\TMS-zaloha6`. Testy: `tests/pristup.spec.js`.

**Čo musíš spraviť ty (ručne v Supabase)**
1. Registráciu v Supabase nechaj **zapnutú** (odporúčanie z 6.1.1 vypnúť ju neplatí).
2. SQL Editor → vlož a spusti `sql/pristup-supabase.sql` v projekte, ktorý je v pripojení prihlasovania. Skript je bezpečný na opakované spustenie. Existujúce účty dostanú plný prístup, `martin.kovac01@gmail.com` je admin.
3. Ak máš zapnuté potvrdenie e-mailu, nový človek najprv potvrdí e-mail a až potom sa prihlási.

**Dôležité obmedzenie:** skutočné vynútenie v databáze (RLS) dostanú len tabuľky v projekte prihlasovania (`docs`, `events`). Moduly s vlastným Supabase projektom sú chránené len v appke (skrytie a presmerovanie), kým ich nepresunieš do jedného projektu. Klima Office má vlastné role (majiteľ, montér, brigádnik), tie sa nemenili. Kým SQL nespustíš, appka beží ako doteraz.
# Verzia 6.1.1 (21. 12. 2026)

- **Registrácia vypnutá v appke:** z `login.html` zmizol odkaz „Zaregistrovať sa“ aj formulár. Zostáva prihlásenie, zabudnuté heslo a nové heslo. Test `prihlasenie.spec.js` overuje, že registrácia nie je dostupná.
- **Ručne v Supabase (nie je urobené):** Authentication → Sign In / Providers → vypnúť *Allow new users to sign up*. Nové účty pridávať v Authentication → Users.
- **Klima Office, kontrolný zoznam montáže a protokol:** odstránená „Tlaková skúška dusíkom“ aj polia skúšobný tlak a doba tlakovej skúšky. Skúšobná prevádzka je rozdelená na chladenie a kúrenie. Teplota výfuku sú štyri polia (chladenie a kúrenie, vnútorná a vonkajšia jednotka). Staršie montáže sa prevedú: odškrtnutá skúšobná prevádzka označí chladenie aj kúrenie, pôvodná teplota výfuku sa berie ako „chladenie – vnútorná“.
- Záloha pred zmenou: `E:\TMS-zaloha5`. Inštalátor `dist\TMS-Setup-6.1.1.exe`, nainštalovaný.
# Prihlasovanie (verzia 6.1.0, 15. 12. 2026)

**Inštalátor:** `dist\TMS-Setup-6.1.0.exe` (zbudovaný, nespustený). **Záloha pred prácou:** `E:\TMS-zaloha4`, git commit pred zmenami aj po každom kroku.
**Klima Office (`klima-office.html`):** nezmenený. Je to samostatná appka, preto **nie je chránená prihlásením** (hub ju otvorí aj bez neho, pozri „Čo ostáva“).
**Testy:** `tests\prihlasenie.spec.js` (12 testov so simulovaným Supabase Auth a vymyslenými údajmi, žiadne reálne heslá ani siete) + všetky doterajšie testy, ktoré používajú simulovanú reláciu.
**Screenshot:** `screenshots\login-desktop.png`, `screenshots\login-mobil.png`.

## Čo som urobil
- **`login.html`** (nové, vlastné prevedenie): celostránková animovaná **polárna žiara** na nočnej oblohe (canvas), padajúci sneh, siluety hôr a **odraz vo vode**. Žiara reaguje na pohyb kurzora, **klik na oblohu spustí padajúcu hviezdu**. V strede **sklenená karta**: logo TMS, nadpis, E-mail a Heslo (ikona oka), „Zostať prihlásený“, „Zabudnuté heslo?“, tlačidlo **Prihlásiť** so svietiacim gradientom, odkaz na registráciu. Vpravo hore vypínač **animácie** a **zvuku** (jemný akord a zvonček pri hviezde, predvolene vypnuté). Pri `prefers-reduced-motion` je pozadie statické. Texty po slovensky, mobil 390 px (dotykové prvky ≥ 44 px), ladí s tmavým dizajnom modulov. Režimy karty: prihlásenie, registrácia, zabudnuté heslo, nové heslo (z odkazu v e-maile), pripojenie k Supabase.
- **`tms-auth.js`** (zdieľaný, načítava sa v `<head>` ako prvý skript): Supabase Auth cez REST (e-mail + heslo, registrácia, obnova hesla, nové heslo, odhlásenie, obnova tokenu). Používa **len anon/publishable kľúč**, kľúč `service_role` odmietne (aj podľa obsahu JWT).
- **Ochrana:** hub a moduly 1, 3, 4, 5, 6 bez prihlásenia otvoria len `login.html` (s návratom na pôvodnú stránku). Po prihlásení sa zobrazí hub.
- **Menu:** vľavo dole e-mail používateľa a **Odhlásiť sa** (aj v hube hore a v palete príkazov Ctrl+K).
- **Zostať prihlásený:** zapnuté = relácia v `localStorage` (prežije zatvorenie appky), vypnuté = len do zatvorenia okna.
- **Offline-first:** platnosť relácie sa bez internetu nekontroluje, appka beží s lokálnymi dátami. Z prihlásenia ťa vyradí len výslovné odmietnutie servera (odvolaná relácia). Samotné prihlásenie bez internetu nejde (zrozumiteľná hláška).
- **Dáta patria používateľovi:**
  - Na serveri: tabuľka `docs` už má `user_id` a RLS (`user_id = auth.uid()`), nové riadky dostanú `user_id` automaticky.
  - Lokálne v zariadení: dáta, ktoré tam už sú, **patria prvému prihlásenému** (nič sa nestratí). Keď sa v tom istom zariadení prihlási **iný účet**, dáta predchádzajúceho sa odložia (`tms.stash.<uid>`) a po jeho návrate sa vrátia, takže ich druhý používateľ nevidí. Nastavenia vzhľadu sú spoločné.
- **Jedno prihlásenie aj pre cloud modulov:** ak má modul v ⚙ nastavený **ten istý Supabase projekt ako prihlasovanie**, použije prihlásenie systému a už sa neprihlasuje zvlášť (`tms-docs.js`, `tms-core.js`). Moduly s vlastným projektom fungujú ako doteraz (vlastné ⚙ prihlásenie).
- **Electron aj web:** rovnaké súbory, relatívne adresy. Test balíka (`tests\app.spec.js`) prechádza so simulovanou reláciou.

## Čo musíš nastaviť ručne
1. **Vyber projekt na prihlasovanie.** Odporúčam ten, v ktorom máš kalendár (ak chceš jedno prihlásenie aj pre cloud kalendára). Doplň ho **jedným z dvoch spôsobov**:
   - súbor `tms-config.js`: `window.TMS_AUTH_DEFAULT = { url: 'https://xxxx.supabase.co', key: '<anon/publishable kľúč>', redirect: 'https://MENO.github.io/REPO/login.html' };` (kľúč je verejný, nie `service_role`), alebo
   - nechaj prázdne: pri prvom spustení sa karta „Pripojenie“ opýta na adresu a kľúč a uloží ich v zariadení.
2. **Supabase → Authentication → URL Configuration:**
   - **Site URL:** `https://MENO.github.io/REPO/` (adresa tvojho webu na GitHub Pages),
   - **Redirect URLs:** pridaj `https://MENO.github.io/REPO/login.html`.
   Odkazy z e-mailov (obnova hesla, potvrdenie registrácie) vedú na web, lebo Electron appka nemá verejnú adresu. **Heslo si nastavíš na webe, potom sa prihlásiš v appke.**
3. **Authentication → Providers → Email:** zapnuté. Odporúčané: **Confirm email** zapnuté, minimálna dĺžka hesla 8 (ako v appke).
4. **Prvý účet vytvor sám:** Authentication → Users → Add user (e-mail + heslo), alebo cez „Zaregistrovať sa“ na prihlasovacej stránke. **Keď máš svoj účet, vypni verejnú registráciu** (Authentication → Sign In / Providers → vypni *Allow new users to sign up*), aby sa nemohol zaregistrovať ktokoľvek. Odkaz „Zaregistrovať sa“ vtedy ukáže hlášku „Registrácia je vypnutá“.
5. **E-mailové šablóny (Authentication → Email Templates)**, odporúčané slovenské texty:
   - *Confirm signup* – predmet: `Potvrď svoj účet v TMS`, text: `Ahoj, potvrď svoj e-mail kliknutím na odkaz: {{ .ConfirmationURL }}`
   - *Reset password* – predmet: `Nové heslo do TMS`, text: `Požiadal si o obnovu hesla. Nastav nové heslo tu: {{ .ConfirmationURL }}. Ak si o to nežiadal, tento e-mail ignoruj.`
   Pri vlastnom SMTP (Authentication → SMTP Settings) sa e-maily nebudú strácať v spame a zvýši sa limit odosielania.
6. **SQL:** spusti `sql\auth-supabase.sql` (nižšie). Je bezpečný na opakovanie, nemaže dáta.

## SQL na spustenie v Supabase
Úplný súbor je `sql\auth-supabase.sql`. Podstata (spusti v projekte, ktorý používaš na prihlasovanie a v projektoch modulov, ak si ich tabuľky vytváral ručne):

```sql
do $$
begin
  if to_regclass('public.docs') is not null then
    alter table public.docs add column if not exists user_id uuid references auth.users(id) on delete cascade;
    alter table public.docs alter column user_id set default auth.uid();
    alter table public.docs enable row level security;
    drop policy if exists "docs_own" on public.docs;
    create policy "docs_own" on public.docs for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid());
    revoke all on public.docs from anon;
    grant usage on schema public to authenticated;
    grant select, insert, update, delete on public.docs to authenticated;
  end if;
  if to_regclass('public.events') is not null then
    alter table public.events add column if not exists user_id uuid references auth.users(id) on delete cascade;
    alter table public.events alter column user_id set default auth.uid();
    alter table public.events enable row level security;
    drop policy if exists "events_own" on public.events;
    create policy "events_own" on public.events for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid());
    revoke all on public.events from anon;
    grant select, insert, update, delete on public.events to authenticated;
  end if;
end $$;

-- staré riadky bez vlastníka priraď svojmu účtu (UUID z Authentication -> Users), jednorazovo:
-- update public.docs   set user_id = '<TVOJ-UUID>' where user_id is null;
-- update public.events set user_id = '<TVOJ-UUID>' where user_id is null;
```
Ak je v tabuľke `docs` stĺpec `user_id` už `not null` (tvoje SQL súbory modulov), prvé `add column` sa preskočí a nič sa nemení.

## Čo ostáva
- **Klima Office (modul 2)** je zámerne nezmenený, preto sa otvorí z hubu aj bez prihlásenia. Hub je ale chránený, takže bez prihlásenia sa k nemu nedostaneš cez appku.
- **Elektronická appka a obnova hesla:** odkaz z e-mailu sa otvorí v prehliadači na webe (GitHub Pages), heslo tam nastavíš a potom sa prihlásiš v appke.
- **Moduly s vlastným Supabase projektom** sa synchronizujú cez vlastné ⚙ prihlásenie ako doteraz. Jedno prihlásenie platí pre cloud len tam, kde je projekt rovnaký ako pri prihlasovaní. Jeden projekt pre všetky moduly nie je vhodný: tabuľka `docs` nemá stĺpec modulu a záznamy modulov by sa miešali.
- Skutočné prihlásenie, registráciu a e-maily som neskúšal (nemám tvoje kľúče, účty ani nastavenia projektu). Celý tok je overený simuláciou Supabase Auth v Playwrighte.
- Zvuk pozadia je syntetický (WebAudio), bez zvukových súborov.

---

# Redizajn 6.0 (radikálny)

**ŠTART: 2026-12-15 09:32:50 · KONIEC: 2026-12-15 14:31:31** (trvanie viac ako 3 hodiny)
**Inštalátor:** `dist\TMS-Setup-6.0.0.exe` (zbudovaný, nespustený).
**Záloha pred prácou:** `E:\TMS-zaloha3` · git v `E:\TMS\TMS` (commit po každom kroku, návrat: `git log`, potom `git checkout <commit> -- <súbor>`).
**Klima Office (`klima-office.html`):** nezmenený (overené cez `git diff`).
**Testy:** 76 z 76 (opakovane 2× až 3×) + 20 z 20 testov zostavenej appky; náhodné klikanie (3 rôzne semienka) bez chyby v konzole. Jeden test zostavenej appky raz zlyhal pri prvom studenom štarte a pri opakovaní prešiel.
**Screenshoty:** `screenshots\` (každá záložka každého modulu na počítači aj na mobile 390 px, svetlý režim, hub, paleta príkazov, okno, zbalené menu, zásuvka menu). Robené na vzorových dátach.
**Pomocné skripty (len na vývoj):** `tests\screens.js` (screenshoty), `tests\shot.js`, `tests\monkey.js` (náhodné klikanie, hľadá chyby v konzole).

## Nový dizajnový systém (`tms-ui.css`, `tms-shell.js`, `tms-mod.js`)
- **Prepísaný `tms-ui.css`:** tokeny (farby, typografia, rádiusy, tiene, čas prechodov), tmavý aj svetlý režim, voliteľný akcent, prechody do 200 ms, bez 3D naklápania.
- **Menu:** ľavý panel s ikonami, zbaliteľný na lištu (Ctrl+B), na mobile zásuvka. Počty v menu (otvorené úlohy, nesplnené návyky, aktívne projekty, prekročené obálky). **Prepínač modulov** (klik na názov modulu hore vľavo, Alt+1…6).
- **Horná lišta:** drobečková navigácia, hľadanie, prepínač režimu, nápoveda skratiek, tlačidlo Pridať, na mobile aj stav synchronizácie.
- **Command palette (Ctrl+K alebo /):** príkazy (prejsť na záložku, Pridať pre každú sekciu, otvoriť modul, režim, zbaliť menu, nastavenia, záloha, import a export kalendára) a hľadanie vo všetkých záznamoch. `>` = len príkazy.
- **Toasty** (uložené, pridané, zmazané s tlačidlom **Späť**), **skeleton**, prázdne stavy s ikonou, karta **Začíname** v prázdnych moduloch, dialóg `Shell.ask` namiesto `prompt`, **Posledné aktivity** na úvode, **pripomienka zálohy** raz za 14 dní.
- **Komponenty:** KPI karty, tabuľky s triedením (`.dt`), tabuľkový režim zoznamov, kanban tabule, mobil: okná ako spodný panel.
- **Vzhľad a záloha:** režim (aj podľa systému), akcent, hustota (pohodlná/kompaktná), veľkosť písma (3 stupne). Tlačový štýl (tlačí sa len obsah).
- **Skratky:** Ctrl+K, /, N, Shift+D, 1–9, Alt+1–6, Ctrl+B, ?, Enter v poli formulára uloží, Ctrl+Enter v poznámke.
- **Prístupnosť:** viditeľný fokus, položky zoznamov a kariet ovládateľné klávesnicou (Tab, Enter, medzerník), fokus v oknách a jeho návrat, preskočiť na obsah, `aria-current`, kontrast overený výpočtom (≥ 4,5:1, akcent ako text v svetlom režime stmavený), `prefers-reduced-motion`.
- **Mobil 390 px:** menu ako zásuvka, dotykové prvky min. 44 px (test), žiadna záložka nepreteká (test prechádza všetky záložky všetkých modulov).
- **Hub:** nová **mriežka modulov** (launcher) ako predvolené zobrazenie na počítači, karusel ostal voliteľný (tlačidlo v hlavičke) a je predvolený na dotyku. Na kartách krátky stav modulu.
- **Výkon:** hromadné importy bez prekresľovania po každom zázname (400 transakcií: 13 s → 0,3 s).

## 1 · Súkromný čas (Notion, Day One, Daylio)
Štatistiky (nálada podľa dňa, **čo ti mení náladu podľa aktivít**, návyky za 30 dní, heatmapa 13 týždňov, spánok, tréningy), týždenná mriežka návykov (klik = splnené), denník na úvode, nálada v pixeloch, časová os dňa (kalendár, návyky, úlohy), aktivity pri dennom zázname, štítky a pripnutie poznámok, úlohy ako kanban tabuľa.

## 3 · Práca ElsysPro (Toggl, Clockify, Harvest)
Časovač (čip bežiaceho času v hornej lište vo všetkých záložkách), týždenný výkaz s úpravou hodín priamo v bunke, reporty podľa projektu/klienta/dňa, fond pracovnej doby (pracovné dni × 8 h, bez sviatkov), **export CSV**, **podklad na faktúru** (HTML na tlač), prehľad klientov, sadzba projektu, fakturovateľné hodiny, farby projektov, úlohy ako kanban tabuľa.

## 4 · Stavba novodomu (Buildertrend, Procore, Houzz Pro)
Plán vs. skutočnosť po kategóriách (plán sa ukladá do nastavení: `catBudget`), čerpanie rozpočtu v čase, prehľad dodávateľov, **zápis vyrovnania s partnerkou** (kto komu poslal; dlh sa zníži; druh `settlements` v tabuľke `docs`), etapy ako tabuľa (ťahanie), rýchly výdavok na úvode, KPI a posledné aktivity.

## 5 · Kalendár (Google Calendar, Fantastical, Notion Calendar)
Mini-mesiac v menu, zmena dĺžky udalosti ťahaním, vytvorenie udalosti ťahaním v týždni/dni, **živý náhľad rýchleho pridania** („zajtra 14:00 Obhliadka“), **import a export .ics** (Google, Outlook, Apple; opakovanie DAILY/WEEKLY/MONTHLY/YEARLY), Späť po zmazaní, KPI v prehľade týždňa.

## 6 · Rozpočet (YNAB, Monarch, Wallet)
Presun peňazí medzi obálkami, príspevok na cieľ sporenia, najbližšie platby (30 dní), **import výpisu z banky (CSV)** s odhadom kategórie a preskočením duplicít, trend bilancie, KPI a súhrn obálok.

## Čo ostáva
- Mobilný kalendár nemá ťahanie (len dotyk na klik); dotyková zmena dĺžky udalosti chýba.
- Rozpočet: účty a čistý majetok (Monarch), pravidlá kategorizácie si nastaviť nedá (je vstavaný odhad).
- Elsys: fond pracovnej doby nepočíta sviatky a dovolenku; fakturačný podklad nie je PDF (otvor HTML a vytlač).
- Zoznamy s tisíckami záznamov sa vykresľujú naraz (4000 záznamov ≈ 0,6 s), stránkovanie nie je.
- Webovú verziu (GitHub Pages) treba nahrať znova: všetky `*.html` okrem `klima-office.html`, `tms-*.js`, `tms-ui.css`.
- Skutočnú synchronizáciu so Supabase a Windows pripomienky som neskúšal. V Electron appke som overil len balík testami (`tests\app.spec.js`), inštalátor nespúšťal.

## SQL pre Supabase
**Netreba spúšťať žiadne nové SQL.** Nové údaje (štítky, aktivity, sadzba projektu, plán po kategóriách, vyrovnania) sa ukladajú ako JSON do existujúcej tabuľky `docs`.
Ak si ešte nespustil `sql\kalendar-update-4.sql` v projekte kalendára, sprav to (inak sa neuložia udalosti z Rozpočtu):

```sql
alter table public.events drop constraint if exists events_module_check;
alter table public.events add constraint events_module_check check (module between 0 and 6);
```

---

# Redizajn modulov 1, 3, 4, 5, 6 (verzia 5.0.0, 15. 12. 2026)

**Inštalátor:** `dist\TMS-Setup-5.0.0.exe` (zbudovaný, nespustený).
**Testy:** 40 z 40 prešlo (vrátane testu zostavenej appky). Pribudli `tests\dizajn.spec.js` a `tests\elsys-casovac.spec.js`.
**Zálohy:** `E:\TMS-zaloha2` (kópia pred prácou) a git v `E:\TMS\TMS` (commit po každom module, návrat cez `git log` / `git checkout`).
**Klima Office:** `klima-office.html` je nezmenený.
**Screenshoty:** `screenshots\` (desktop aj mobil 390 px, všetky záložky všetkých modulov). Robené na vzorových dátach.

## Spoločný dizajn (tms-ui.css, tms-shell.js, tms-mod.js)
- Nový plochý vzhľad: jednotné karty, bez 3D naklápania a plávajúcich efektov, tmavý aj svetlý režim.
- **Horná lišta** v každom module: názov záložky, hľadanie vo všetkých moduloch (Ctrl K), prepínač svetlý/tmavý, nápoveda skratiek, tlačidlo + Pridať.
- **Klávesové skratky:** `Ctrl K` alebo `/` hľadať, `N` pridať, `Shift D` režim, `1`–`9` záložky, `?` nápoveda, `Alt 1`–`6` moduly, `Esc` zavrieť.
- **KPI karty** na úvodnej obrazovke každého modulu.
- **Tabuľkový režim zoznamov** (tlačidlo Tabuľka) s triedením po kliknutí na hlavičku, hľadanie funguje aj v ňom.
- Prázdne stavy s ikonou. Potvrdenia pri mazaní ostali.
- **Oprava:** pokazený riadok v `tms-ui.css` (`--ease:` mimo bloku) vyraďoval štýl tlačidiel. Je opravený, tlačidlá majú správne písmo a kurzor.
- Mobil: horná lišta aj KPI sa prispôsobia, nič nepretéka (test pri 390 px).

## 1 · Súkromný čas (vzor Notion, Day One, Daylio)
- Úvod: 6 KPI (návyky dnes, najdlhšia séria, nálada a spánok za 7 dní, tréningy mesiaca, úlohy po termíne) a karta **Dnešný plán**: časová os dňa z kalendára, návykov s pripomienkou a úloh na dnes.
- Denný režim: **Rok v pixeloch** (nálada každého dňa roka) a rozdelenie nálad.

## 3 · Práca ElsysPro (vzor Toggl, Clockify, Harvest)
- **Časovač:** popis, projekt, štart/stop, živé počítadlo, zahodenie, tlačidlo ▶ pri zázname spustí časovač znova. Záznamy po dňoch so súčtami.
- **Týždenný výkaz:** projekty × dni, súčty, cieľ hodín (nastaviteľný v ⚙, predvolene 40), graf, listovanie týždňov.
- **Reporty a export:** obdobie (týždeň, mesiac, rok…), zoskupenie podľa projektu, klienta alebo dňa, fakturovateľná hodnota, výdavky, **export CSV** (pre Excel).
- Nové voliteľné polia: sadzba projektu (€/h) a „Fakturovateľné“ pri zázname času. Staré záznamy bez nich sa počítajú ako fakturovateľné so sadzbou z ⚙.
- Úvod: KPI karty. Záložka „Čas a hodiny“ sa volá „Záznamy času“.

## 4 · Stavba novodomu (vzor Buildertrend, Procore, Houzz Pro)
- Úvod: KPI (plán, minuté, odhad konečnej ceny, nezaplatené, pokrok, úlohy po termíne), výdavky po mesiacoch, náklady podľa kategórií, remeselníci podľa sumy.
- Rozpočet vs. skutočnosť po etapách, rozdelenie s partnerkou, harmonogram a galéria už boli, ostali.

## 5 · Kalendár (vzor Google Calendar, Fantastical)
- Prehľad týždňa: KPI (dnes, týždeň, obsadené hodiny, voľné dni, najbližšia udalosť). Deň, týždeň, mesiac, agenda, ťahanie, farby modulov, rýchle pridanie a pripomienky už boli.

## 6 · Rozpočet (vzor YNAB, Monarch, Wallet)
- Úvod: 6 KPI (bilancia, príjem, výdavky, miera sporenia, zostáva v obálkach, predpoveď) a **trend bilancie** za 12 mesiacov.
- Obálky: pridelené, minuté, nepridelený príjem.

## Čo ostáva (nespravené, aby sa nezmenili dáta ani rozsah)
- Moduly 4 a 5 majú vlastné stránky, preto tam pribudli len KPI a spoločný vzhľad. Tabuľkový režim zoznamov je len v moduloch 1, 3, 6.
- Kalendár: chýba mini-mesiac v bočnom menu a drag na zmenu dĺžky udalosti.
- Rozpočet: obálky stále bez „presunu peňazí“ medzi nimi (YNAB).
- Webovú verziu treba nahrať znova: všetky `*.html` (okrem klima-office), `tms-core.js`, `tms-docs.js`, `tms-mod.js`, `tms-mods.js`, `tms-shell.js`, `tms-ui.css`.
- Skutočnú synchronizáciu so Supabase a Windows pripomienky som neskúšal.
- Z toho, čo som pridal, som nič nemenil v databáze.

## SQL pre Supabase
**Pre túto verziu netreba spúšťať žiadne SQL.** Všetky nové polia (sadzba projektu, fakturovateľné, cieľ hodín) sa ukladajú v existujúcich JSON dokumentoch tabuľky `docs`.

Ak si ešte nespustil `sql\kalendar-update-4.sql` v projekte kalendára, sprav to (inak sa neuložia udalosti z Rozpočtu):

```sql
alter table public.events drop constraint if exists events_module_check;
alter table public.events add constraint events_module_check check (module between 0 and 6);
```
