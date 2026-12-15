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
