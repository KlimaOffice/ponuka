# Redizajn 6.0 (radikálny)

**ŠTART: 2026-12-15 09:32:50** (koniec nie skôr ako 12:32:50). Záloha: `E:\TMS-zaloha3`.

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
