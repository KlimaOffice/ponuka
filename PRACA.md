# Práca na moduloch 1, 3, 4, 5, 6 (verzia 4.0.2, 14. 12. 2026)

**Inštalátor:** `dist\TMS-Setup-4.0.2.exe` (zbudovaný, nespustený).
**Testy:** 37 z 37 prešlo, s dočasným profilom a vzorovými dátami.
**Záloha pred prácou:** `E:\TMS-zaloha`.
**Klima Office:** `klima-office.html` je nezmenený.

Existujúci vzhľad na počítači ostal. Pribudli nové prvky v rovnakom štýle (rýchle zadanie, filtre, karty, záložka Porovnanie). Dáta a štruktúra databázy sa nemenili.

## Spoločné pre moduly
- Hľadanie v každom zozname, aj bez diakritiky. Esc ho zmaže a modul nezavrie.
- Filtre nad zoznamami, pri sumách a hodinách aj súčet vybraných položiek.
- Rýchle zadanie: vyplníš a stlačíš Enter. Rozpísaný text prežije aj synchronizáciu.
- Prázdne zoznamy majú nápovedu.
- **Oprava (mobil):** záložky modulu boli stlačené do úzkeho pásika, teraz majú vlastný riadok.
- **Oprava:** stĺpcové grafy v úzkych kartách nebolo vidno.

## 1 · Súkromný čas
- Na Prehľade rýchla úloha a nálada jedným klikom (druhý klik dnešný záznam upraví).
- Karta „Týždeň a mesiac“: návyky, tréningy, nálada, spánok.
- Rýchly zápis váhy a tréningu, pridanie položky priamo do zoznamu (nákup).
- Filtre: stav úloh, druh záznamu, mesiac.
- **Oprava:** dnešné výročie ukazovalo „o 0 d“, teraz „Dnes“.

## 3 · Práca ElsysPro
- Rýchly zápis hodín (hodiny, projekt, popis) a rýchla úloha. Posledný projekt sa pamätá.
- Karta „Týždne a mesiace“: hodiny, hodnota (ak máš sadzbu), výdavky, schôdzky.
- Filtre podľa mesiaca, projektu, kategórie a stavu, so súčtami hodín a eur.
- **Oprava:** hodiny sa mohli zobraziť ako `3,3000000000000003`.
- **Oprava:** opakovaný klik na „→ úloha“ pri schôdzke vytváral duplikáty.

## 4 · Stavba novodomu
- Rýchly výdavok (suma, popis, kategória, etapa, kto platil).
- Tabuľka „Rozdelenie nákladov s partnerkou“ po kategóriách.
- Výdavky po mesiacoch a export do CSV.
- Filtre: mesiac, kategória, etapa, zaplatené, kto platil, a stavy v ďalších zoznamoch.
- Potvrdenie pred odstránením položky kontrolného zoznamu.

## 5 · Kalendár
- Rýchle pridanie: `zajtra 14:00 Obhliadka`, `pi Servis`, `24.12. o 18 Večera`.
- Súhrn týždňa (počet udalostí a hodiny podľa modulov), hľadanie v agende.
- Na mobile klik na deň s udalosťami otvorí detail dňa.
- Potvrdenie pred zmazaním, pri sérii s upozornením.
- **Opravy:**
  - Popisky hodín v týždni a dni nesedeli s udalosťami.
  - Týždenný pohľad sa nedal rolovať, popoludnie bolo orezané.
  - Opakované udalosti staršie ako rok zmizli.
  - Opakovanie 31. v mesiaci preskakovalo do ďalšieho mesiaca.
  - Klik na opakovanú udalosť v agende nič nespravil.
  - Pripomienky chodili len pre prvý výskyt.
  - Hlavná obrazovka neukazovala dnešné opakovania.
  - Ctrl+A a podobné skratky prepínali pohľady.

## 6 · Rozpočet
- Rýchla transakcia na Prehľade a v Transakciách.
- Upozornenie na prekročené a takmer vyčerpané obálky.
- Nová záložka **Porovnanie**: koláčový graf kategórií, rozdiel oproti minulému mesiacu, 6 mesiacov.
- Filtre transakcií so súčtom výdavkov a príjmov.
- **Opravy (čísla budú iné než doteraz):**
  - Predpoveď na koniec mesiaca odpočítavala pravidelné platby dvakrát. Teraz od bilancie odpočíta len očakávané bežné výdavky.
  - Rady počítali aj s ukončeným predplatným.

## Čo ostáva na tebe
1. **Nainštaluj 4.0.2** a prezri moduly so svojimi dátami. Skutočnú synchronizáciu so Supabase a Windows pripomienky som neskúšal.
2. **Webová verzia (GitHub Pages):** nahraj `hub.html`, `calendar.html`, `stavba.html`, `tms-core.js`, `tms-mod.js`, `tms-mods.js`, `tms-shell.js`, `tms-ui.css`.
3. **Rozhodni o chybe v `tms-ui.css`:** pokazený riadok (začína `--ease:` mimo bloku) vyraďuje štýl tlačidiel. Tie preto majú časť textu v písme Arial a kurzor šípku namiesto ruky. Neopravil som to, lebo by sa zmenil vzhľad na počítači.
4. **Chýbajúce SQL súbory:** appka spomína `sukromny-supabase.sql`, `stavba-supabase.sql` a `kalendar-supabase.sql`, ale v `sql\` nie sú. Ak tie projekty už bežia, netreba nič. Ak ich máš inde, pridaj ich do `sql\`.
5. Keď si spokojný, môžeš zmazať `E:\TMS-zaloha` a `_zaloha\` v projekte.

## SQL pre Supabase
**Pre túto verziu netreba spúšťať žiadne nové SQL.**

Ak si ešte nespustil `sql\kalendar-update-4.sql` v projekte kalendára, sprav to. Bez neho sa neuložia udalosti z Rozpočtu:

```sql
alter table public.events drop constraint if exists events_module_check;
alter table public.events add constraint events_module_check check (module between 0 and 6);
```

## Návrh na neskôr (nespravené)
**Zápis vyrovnania s partnerkou** (kto komu koľko poslal), aby sa dlh po vyplatení vynuloval. Dá sa uložiť do existujúcej tabuľky `docs` ako nový druh záznamu, takže ani vtedy nebude treba SQL.
