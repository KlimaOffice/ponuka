# TMS – aktuálny stav práce

**Verzia 7.2.1** · 24. 12. 2026 · 3D modely klimatizácií AUX v cenovej ponuke aj na stránke cez odkaz

Záloha pred prácou: `E:\TMS-zaloha9` (bez `node_modules`). História starších verzií je v gite (`git log`).

---

## 0. Čo je nové v 7.2.1

- **3D model na stránke pre zákazníka** (Zdieľať cez odkaz): otáča sa prstom aj myšou, pri variantoch sa prepína podľa výberu, v tlači je jeho obrázok. Bez 3D v zariadení sa karta skryje a ponuka sa dá schváliť ako predtým.
- **Skôr zdieľané ponuky** model nemajú, kým ich nezdieľaš znova z verzie 7.2.1. Nové zdieľanie zruší doterajšiu odpoveď zákazníka.

### Z verzie 7.2.0

- **Presný model AUX v ponuke:** položka s klimatizáciou AUX ukáže svoju sériu, veľkosť a farbu v skutočnom pomere rozmerov. Pri sade je vedľa nej aj správna vonkajšia jednotka.
- **Rozpoznanie:** najprv podľa kódu (`AUX-12CCB/I`, `09QB`, `aux 12 ccb`), potom podľa série a veľkosti alebo výkonu (`AUX 12 Onyx`, `C-Smart Premium White 7,3 kW`). Číta sa aj kód skladovej položky.
- **Neistý názov:** ukáže sa všeobecná jednotka a upozornenie **Priraďte model** so zoznamom. Výber sa uloží do ponuky ako nepovinné pole `m3`, staré ponuky fungujú bez neho.
- **Predvolená položka „Klimatizácia AUX- C-Smart Premium 3,5 KW“ je neistá zámerne:** Premium je White, Crystal aj Onyx. Stačí do názvu doplniť farbu alebo kód.
- **Tlač a PDF:** obrázok jednotky s názvom série a rozmermi.
- **Iné značky** (Midea, TCL a ďalšie) sa správajú ako doteraz.
- **Opravená staršia chyba:** po prepnutí na iný model sa ukážka nedala poriadne otáčať prstom ani klávesmi.

### Hotové série (28 sérií, 124 modelov, 27 vonkajších jednotiek)

| Typ | Série |
|---|---|
| Nástenné split | CM-Smart Premium Voice, C-Pro Grey, C-Smart Premium White / Crystal / Onyx, C-Smart White, Q-Smart Plus II, Q-Smart Eco, Q-Smart Premium Grey, J-Smart, J-Smart Art |
| Nástenné multi | Freedom, J-Smart, J-Smart Art, Q-Smart Premium, Q-Smart Premium Grey, C-Smart, CCW-Smart, CCB-Smart, M-Smart |
| Ostatné, split aj multi | podstropné, kazetové, kanálové, konzolové |
| Vonkajšie | ku každej sade split, multi M2-14 až M5-42, komerčné 12 až 60 |

**Chýbajú, lebo nie sú v katalógu:** Halo DeLuxe, C-Smart LITE, mobilná AM-09, stojanová H48 a tepelné čerpadlá. Pri Halo a LITE sa ukáže „Priraďte model“.

---

## 1. Čo máš urobiť ty

**Nová verzia 7.2.1:**
1. Zatvor TMS aj pri hodinách a spusti `E:\TMS\TMS\dist\TMS-Setup-7.2.1.exe`. Zatiaľ máš nainštalovanú 7.2.0, tá model do odkazu ešte nepridá. Kópia údajov spred inštalácie 7.2.0 je v `E:\TMS-zaloha9-udaje-appky`, je v nej aj prihlásenie, nikomu ju neposielaj.
2. Do tabletu a telefónu nainštaluj `E:\TMS\dist\TMS-android-release.apk` cez starú verziu (časť 2), údaje ostanú.
3. Na webe stačí stránku obnoviť.
4. Otvor pár svojich ponúk s AUX a skontroluj, či je pri nich správny model. Kde je „Priraďte model“, vyber ho.

**Nastavenie zo 7.0.0** (časti A, B, D, E), ak si ho ešte neurobil. Poradie dodrž, spolu to je asi 15 minút.

### A. Supabase, prihlasovací projekt (Calendar, adresa začína `txtqfrjjhwczbofiadhe`)
1. **SQL Editor → New query**, vlož celý súbor, **Run**. Postupne:
   1. `sql/tms-projekt-supabase.sql` – tabuľky `docs`, `events`, `pristup`, pravidlá prístupu a úložisko fotiek. **Bez neho sa moduly 1, 3, 4, 5, 6 nesynchronizujú**, fungujú len v zariadení a indikátor to napíše.
   2. `sql/ucet-supabase.sql` – zmenený e-mail sa ukáže aj v Správe používateľov.
   3. `sql/zmaz-ucet-supabase.sql` – tlačidlo Zmazať účet v Správe používateľov.
2. **Authentication → Sign In / Providers → Email:** zapnuté, *Confirm email* zapnuté, *Allow new users to sign up* zapnuté (nový účet aj tak nič nevidí, kým ho neschváliš).
3. **Authentication → URL Configuration:** Site URL `https://klimaoffice.github.io/ponuka/login.html`, do Redirect URLs pridaj tú istú adresu. Odkazy z e-mailov sa vždy otvoria na webe, heslo si nastavíš tam a potom sa prihlásiš v appke.
4. **Authentication → Email Templates** (nepovinné):
   - *Confirm signup*: predmet `Potvrď svoj účet v TMS`, text `Ahoj, potvrď svoj e-mail kliknutím na odkaz: {{ .ConfirmationURL }}`
   - *Reset password*: predmet `Nové heslo do TMS`, text `Požiadal si o obnovu hesla. Nastav nové heslo tu: {{ .ConfirmationURL }}. Ak si o to nežiadal, tento e-mail ignoruj.`

Všetky skripty sú bezpečné na opakované spustenie a nemažú údaje. Ak prvý skript napíše, že v `docs` sú riadky bez `user_id`, priraď ich svojmu účtu príkazom, ktorý je zakomentovaný na konci `sql/auth-supabase.sql`, a spusti ho znova.

### B. Supabase, projekt Klima Office (adresa začína `xwvortdduvywdyxqlusa`)
1. `sql/zmaz-ucet-klima.sql` – tlačidlo Zmazať účet v Klima Office.
2. Keď je brat zaregistrovaný a má rolu, vypni **Authentication → Sign In / Providers → Allow new users to sign up**.

Synchronizácia Klima Office nové SQL nepotrebuje.

### C. Ďalší počítač
Použije ten istý inštalátor `E:\TMS\TMS\dist\TMS-Setup-7.1.0.exe`.

### D. Prvé prihlásenie po aktualizácii
Na každom zariadení sa prihlás tým istým účtom. Pred prvou synchronizáciou sa sama uloží záloha (na počítači `Dokumenty\TMS zálohy`, v Androide `Stiahnuté/TMS`, na webe v okne Synchronizácia). Údaje zo zariadenia a zo servera sa zlúčia, nič sa neprepíše.

### E. Preniesť pôvodné údaje Klima Office do Supabase
1. Na počítači, kde údaje máš, otvor **Klima Office → Záloha a nastavenia → Stiahnuť zálohu** a súbor si odlož.
2. Karta **Spoločná databáza**: ak je tam „Pripojené“, údaje na serveri už sú a netreba robiť nič.
3. Ak je tam „Vypnuté“, prihlás sa svojím účtom majiteľa cez **Prihlásiť a pripojiť**. Miestne údaje sa zlúčia so serverom podľa id: čo na serveri chýba, nahrá sa, čo je na oboch miestach, zlúči sa po poliach a novšia úprava vyhrá.
4. Fotky zo starších montáží nahraj tlačidlom **Nahrať fotky z tohto počítača do databázy** (je len v appke pre Windows).
5. Skontroluj počet montáží na druhom zariadení. Verzie, ktoré pri zlúčení prehrali, sú v okne **Synchronizácia** a dajú sa vrátiť.

---

## 2. Android aplikácia (APK)

| Súbor | Na čo |
|---|---|
| `E:\TMS\dist\TMS-android-release.apk` | **túto nainštaluj**, je podpísaná tvojím kľúčom |
| `E:\TMS\dist\TMS-android.apk` | skúšobná (debug) verzia |

Obe majú rovnaké id (`sk.tms.app`) aj podpis, takže jedna nahradí druhú bez straty údajov.

**Inštalácia do tabletu alebo telefónu**
1. Skopíruj APK do zariadenia (USB kábel do priečinka Stiahnuté, alebo Google Drive).
2. V zariadení ho otvor v aplikácii **Súbory**. Android napíše, že inštalácia z tohto zdroja nie je povolená: **Nastavenia → Povoliť z tohto zdroja** a vráť sa späť.
   Na Samsungu, ak to neponúkne: Nastavenia → Zabezpečenie a súkromie → Inštalácia neznámych aplikácií → Moje súbory → zapnúť. Ak je zapnutý Automatický blokátor (Auto Blocker), najprv ho vypni.
3. **Inštalovať.** Ak Play Protect varuje pred neznámym vývojárom, zvoľ Napriek tomu inštalovať.
4. Prihlás sa a povoľ upozornenia. Aby chodili na minútu presne: Nastavenia → Aplikácie → TMS → Budíky a pripomienky → povoliť.

**Aktualizácia:** nový APK nainštaluj cez starý, údaje ostanú. Odinštalovanie údaje v zariadení zmaže, preto najprv skontroluj, že je všetko synchronizované.

**Podpisový kľúč:** `E:\TMS\android-app\keystore\tms-release.jks`, heslo je v súbore `kluc.properties` vedľa neho. Nie je v gite. **Skopíruj si celý priečinok na bezpečné miesto**, bez neho sa appka nedá aktualizovať.

**Nové zostavenie:** v priečinku `android-app` raz `npm ci`, potom `node build-android.js`. Nástroje (JDK, Android SDK, emulátor, Gradle) sú v `E:\Android`, nič sa neinštalovalo do systému. Ak už APK zostavovať nebudeš, priečinok môžeš zmazať.

---

## 3. Čo je hotové od verzie 7.0.0

**Fáza 1, prihlasovanie:** `login.html` s polárnou žiarou, registrácia so schválením správcom, obnova hesla e-mailom, Zostať prihlásený, jedno prihlásenie pre hub a všetky moduly, práca bez internetu. Používateľ a Odhlásiť sa sú v menu.

**Fáza 2, synchronizácia**

| Údaje | Pred 7.0 | Teraz |
|---|---|---|
| Moduly 1, 3, 4, 6 (`<modul>.docs`) | len v zariadení, cloud po ručnom pripojení v každom module | automaticky cez prihlasovací projekt |
| Kalendár (`tms.events`) | ručné pripojenie, pri konflikte sa jedna verzia stratila | automaticky, zlučuje po poliach |
| Ranný plán, bežiaci časovač | len v zariadení | synchronizujú sa |
| Klima Office (`klimaoffice:quotes, montaze, customers, events, expenses, cases, doklady, app/*`) | spoločná databáza, bez internetu len na čítanie | dá sa pracovať aj bez internetu, zmeny sa odošlú po pripojení |

Indikátor v menu ukazuje Uložené / Synchronizuje sa / Čaká na sieť / Chyba. Po kliknutí ukáže stav každého modulu, zálohy a odložené verzie.

**Fáza 3, vylepšenia**
1. **Dnes** (tlačidlo v hube): upozornenia, kalendár, plán dňa, časovač, úlohy, obálky, platby na 14 dní, návyky, ciele, zhrnutie, rýchle akcie.
2. **Rýchle pridanie:** Ctrl+medzerník kdekoľvek, tlačidlo + v hube, blesk v hornej lište modulov. Výdavok (aj s fotkou dokladu), udalosť, poznámka, časovač.
3. **Prepojenie:** montáže z Klima Office sú v Kalendári a v Dnes a otvoria sa priamo, výdavky stavby idú do Rozpočtu, hodiny ElsysPro do prehľadu.
4. **Upozornenia** na udalosti, platby, prekročenú obálku a zhrnutie. Zapínajú sa v hube v Nastaveniach.
5. **Zhrnutie** týždňa a mesiaca (nový modul Prehľad, Alt+7), export do PDF a CSV.
6. **Opakované úlohy** a návyky so sériami a štatistikou.
7. **Ciele s postupom** zo všetkých modulov a vlastné ciele v hodinách.
8. **Výkaz hodín** z ElsysPro do PDF a CSV (Reporty a export).
9. **Denná záloha** sama a export všetkých údajov do jedného súboru (Vzhľad a záloha).
10. **Fotky a dokumenty** pri výdavkoch a stavbe aj bez internetu, štítky, hľadanie naprieč modulmi (Ctrl+K, aj `#štítok`).

Navyše: web sa otvorí aj bez internetu a dá sa pridať na plochu, horná lišta hubu sa na menších obrazovkách neláme.

**Fáza 4, Android:** priečinok `android-app` (Capacitor, `sk.tms.app`), zostavené sú obe APK, podpísaná aj ladiaca. Appka funguje bez internetu, má systémové upozornenia, ukladanie súborov a záloh do Stiahnuté / TMS, tlač do PDF, tlačidlo Späť, ikonu a úvodnú obrazovku.

---

## 4. Kontrola

- **Automatické testy 7.2.1:** 282 z 282 vrátane zostavenej Windows appky (spustené po častiach).
- **Modely AUX:** pre každý zo 124 modelov test vytvoril ponuku a overil sériu, veľkosť, farbu a rozmery. Tabuľka je na konci tohto súboru. Údaje boli skontrolované proti textu katalógu.
- **Skutočné názvy:** vyše 40 názvov z e-shopu klimapreteba.sk a bežných zápisov.
- **Podpis:** testy na telefóne 390×844 a tablete 768×1024, na výšku aj po otočení, DPR 2 a 3. V Android emulátore s dotykom cez systém bola odchýlka čiary od prsta 0,15 px na výšku a 0,08 px na šírku.
- **3D v Androide:** ukážka, obrázok do ponuky aj scéna na Prehľade fungujú, konzola bez chýb. Pri skúške sa našla a opravila chyba, pri ktorej Prehľad na pomalom zariadení ostal pár sekúnd prázdny.
- **Bez grafickej karty** model stojí a stránku nebrzdí, bez WebGL sa karta s modelom skryje a ponuka funguje ďalej.
- **Neoverené:** skutočný telefón, tablet a iPhone, odoslanie mailu s ponukou a plynulosť 60 fps na skutočnej grafickej karte (testy kreslia procesorom).
- Snímky: každá séria AUX v `screenshots\aux\`, ponuka a tlač v `screenshots\72-*`, staršie v `screenshots\71-*`.

---

## 5. Rozhodnutia, ktoré som urobil sám

- **Klima Office má ďalej vlastné prihlásenie** do svojej databázy. Má v nej spoločné údaje s rolami (majiteľ, montér, brigádnik), to sa s osobnými modulmi miešať nesmie.
- **Konflikty:** iné polia sa zlúčia, pri tom istom poli vyhrá novšia úprava. Prehratá verzia sa odloží a dá sa vrátiť.
- **Ponuky a doklady vytvorené bez internetu** majú dočasné číslo, riadne dostanú po pripojení. Inak by dve zariadenia vydali to isté číslo.
- **Upozornenia na webe** chodia len pri otvorenej stránke. Spoľahlivé sú v appke pre Windows a Android.
- **Súbory:** fotka ostáva v zariadení, na server ide pri synchronizácii. Ručný export obsahuje všetky súbory v zariadení, denná záloha len tie, ktoré ešte na serveri nie sú.
- **Séria opakovanej úlohy** sa preruší, keď vynecháš celý termín.
- **JDK 21 namiesto 17:** vyžaduje ho aktuálny Capacitor.
- **Pracoval som v oddelenej kópii**, do `main` išlo až otestované.
- **Do `CLAUDE.md` pribudli časti „Verzia 7.0“, „Verzia 7.1“ a „Verzia 7.2“** s opisom nových súborov, pôvodné pravidlá sa nezmenili.
- **7.1 – jedno 3D plátno pre celú appku:** Three.js (785 kB) je v projekte a načíta sa až pri prvom použití. Staré telefóny viac plátien naraz nezvládnu.
- **7.1 – 3D nie je na stránke, ktorú zákazník otvorí cez odkaz.** Formát zdieľanej ponuky som nemenil, aby fungovali už odoslané odkazy.
- **7.1 – web som pustil do oboch vetiev** (`main` aj `redizajn`), ako to určuje CLAUDE.md.

---

- **7.2 – nesúlad v katalógu:** pri niektorých jednotkách sa tabuľka a výkres líšia o pár milimetrov, použil som tabuľku. AUX-C-48CAO má v tabuľke 866 mm a na výkrese 1325 mm, platí tiež tabuľka.
- **7.2 – kód AUX-18CA** má v katalógu C-Smart White, v e-shope aj Premium White. Rozhodne názov v položke, bez neho je to White.
- **7.2 – logo AUX na modeloch nie je**, rovnako ako fotky z katalógu.

## 6. Čo ostáva

- Nainštalovať nové APK do telefónu a tabletu (časť 1).
- Ak si to ešte neurobil: spustiť SQL a nastaviť Supabase (časť 1). Dovtedy sa moduly 1, 3, 4, 5, 6 ukladajú len v zariadení.
- Odložiť si kópiu podpisového kľúča Android appky.
- Vyskúšať na skutočnom telefóne, najmä na iPhone.
- Ďalšie značky (Midea, TCL).
- Keď bude všetko v poriadku, môžeš zmazať `E:\TMS-zaloha7`, `E:\TMS-zaloha7-udaje-appky` a `E:\TMS-zaloha8`. Prostredná obsahuje údaje appky aj prihlásenie, nikomu ju neposielaj.

---

## 7. Web (GitHub Pages)

Zostavuje sa z vetvy **`redizajn`** repozitára `KlimaOffice/ponuka`, `main` je hlavná vetva kódu. Verzia 7.2.1 je v oboch. Ďalšiu verziu pustíš na web v priečinku `E:\TMS\TMS` príkazom:

```
git push origin main:redizajn
```

**Na web patrí:** všetky `*.html`, `tms-*.js`, `tms-ui.css`, `sw.js`, `tms.webmanifest`, `ikona-192.png`, `ikona-512.png`. Ostatné súbory repozitára stránka nepoužíva.

**Overenie:** otvor https://klimaoffice.github.io/ponuka/hub.html, malo by sa ukázať prihlásenie a po ňom hub s tlačidlom **Dnes**. Zostavenie trvá 1 až 2 minúty. Ak vidíš starú verziu, stránku obnov.

---

## 8. Pre ďalšiu prácu na kóde

- `app.html` je presná kópia `klima-office.html`, `index.html` je stránka ponuky pre zákazníka zo šablóny `SHARE_SITE`. Oboje stráži test.
- Verzia sa mení len v `electron/package.json`, berie ju inštalátor aj Android.
- Windows: `node build.js` → `dist\TMS-Setup-<verzia>.exe`. Android: `android-app\build-android.js`.
- Testy: `npx playwright test` (najprv `node build.js`, `app.spec.js` skúša aj zostavenú appku).

---

## 9. Tabuľka modelov AUX (výsledok testu)

Farba je odmeraná z obrázka modelu, pri kazetových, kanálových, podstropných a konzolových sa meral len tvar a rozmery. Pri kazete je rozmer panela.

| Séria | Kód modelu | Očakávaná farba | Zobrazená farba | Zobrazená jednotka š × v (mm) | Vonkajšia š × v × h (mm) | Výsledok |
|---|---|---|---|---|---|---|
| CM-Smart Premium Voice | AUX-09CM | sivá | sivá | 768 × 299 | 705 × 530 × 279 | OK |
| CM-Smart Premium Voice | AUX-12CM | sivá | sivá | 827 × 299 | 705 × 530 × 279 | OK |
| CM-Smart Premium Voice | AUX-18CM | sivá | sivá | 1140 × 332 | 785 × 555 × 300 | OK |
| CM-Smart Premium Voice | AUX-24CM | sivá | sivá | 1140 × 332 | 900 × 700 × 350 | OK |
| C-Pro Grey | AUX-09CPRO, AUX-09PRO | sivá | sivá | 890 × 311 | 705 × 530 × 279 | OK |
| C-Pro Grey | AUX-12CPRO, AUX-12PRO | sivá | sivá | 890 × 311 | 705 × 530 × 279 | OK |
| C-Smart Premium White | AUX-09CA | biela | biela | 776 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium White | AUX-12CA | biela | biela | 834 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium White | AUX-18C3A | biela | biela | 1145 × 332 | 785 × 548 × 281 | OK |
| C-Smart Premium White | AUX-24C3A | biela | biela | 1145 × 332 | 890 × 695 × 319 | OK |
| C-Smart Premium Crystal | AUX-09CCW | biela | biela | 776 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium Crystal | AUX-12CCW | biela | biela | 834 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium Crystal | AUX-18CCW | biela | biela | 1145 × 332 | 785 × 548 × 281 | OK |
| C-Smart Premium Crystal | AUX-24CCW | biela | biela | 1145 × 332 | 890 × 695 × 319 | OK |
| C-Smart Premium Onyx | AUX-09CCB | čierna | čierna | 776 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium Onyx | AUX-12CCB | čierna | čierna | 834 × 298 | 708 × 530 × 258 | OK |
| C-Smart Premium Onyx | AUX-18CCB | čierna | čierna | 1145 × 332 | 785 × 548 × 281 | OK |
| C-Smart Premium Onyx | AUX-24CCB | čierna | čierna | 1145 × 332 | 890 × 695 × 319 | OK |
| C-Smart White | AUX-09CAA | biela | biela | 776 × 298 | 708 × 530 × 258 | OK |
| C-Smart White | AUX-12CAA | biela | biela | 776 × 298 | 708 × 530 × 258 | OK |
| C-Smart White | AUX-18CAA, AUX-18CA | biela | biela | 1004 × 320 | 785 × 548 × 281 | OK |
| C-Smart White | AUX-24CAA, AUX-24CA | biela | biela | 1145 × 332 | 890 × 695 × 319 | OK |
| Q-Smart Plus II | AUX-09Q2C | biela | biela | 761 × 296 | 708 × 530 × 258 | OK |
| Q-Smart Plus II | AUX-12QC, AUX-12Q2C | biela | biela | 761 × 296 | 708 × 530 × 258 | OK |
| Q-Smart Plus II | AUX-18Q2C | biela | biela | 960 × 315 | 785 × 548 × 281 | OK |
| Q-Smart Plus II | AUX-24QC | biela | biela | 1089 × 328 | 890 × 695 × 319 | OK |
| Q-Smart Eco | AUX-09QG | biela | biela | 761 × 296 | 708 × 530 × 258 | OK |
| Q-Smart Eco | AUX-12QG, AUX-12Q2G | biela | biela | 761 × 296 | 708 × 530 × 258 | OK |
| Q-Smart Eco | AUX-18QG | biela | biela | 960 × 315 | 785 × 548 × 281 | OK |
| Q-Smart Eco | AUX-24QG | biela | biela | 1089 × 328 | 823 × 655 × 302 | OK |
| Q-Smart Premium Grey | AUX-09QB | sivá | sivá | 761 × 296 | 710 × 530 × 280 | OK |
| Q-Smart Premium Grey | AUX-12QB | sivá | sivá | 761 × 296 | 710 × 530 × 280 | OK |
| Q-Smart Premium Grey | AUX-18QB | sivá | sivá | 960 × 315 | 785 × 555 × 300 | OK |
| Q-Smart Premium Grey | AUX-24QB | sivá | sivá | 1089 × 327 | 900 × 700 × 350 | OK |
| J-Smart | AUX-09J2O | biela | biela | 790 × 292 | 710 × 530 × 280 | OK |
| J-Smart | AUX-12J2O | biela | biela | 790 × 292 | 710 × 530 × 280 | OK |
| J-Smart | AUX-18J2O | biela | biela | 939 × 316 | 785 × 555 × 300 | OK |
| J-Smart | AUX-24J2O | biela | biela | 1126 × 329 | 900 × 700 × 350 | OK |
| J-Smart Art | AUX-09JP | čierna | čierna | 806 × 291 | 710 × 530 × 280 | OK |
| J-Smart Art | AUX-12JP | čierna | čierna | 806 × 291 | 710 × 530 × 280 | OK |
| J-Smart Art | AUX-18JP | čierna | čierna | 951 × 316 | 785 × 555 × 300 | OK |
| J-Smart Art | AUX-24JP | čierna | čierna | 1151 × 329 | 900 × 700 × 350 | OK |
| Freedom | AUX-07FH/I | biela | biela | 750 × 285 | – | OK |
| Freedom | AUX-09FH/I | biela | biela | 750 × 285 | – | OK |
| Freedom | AUX-12FH/I | biela | biela | 750 × 285 | – | OK |
| Freedom | AUX-18FH/I | biela | biela | 900 × 310 | – | OK |
| Freedom | AUX-24FH/I | biela | biela | 1082 × 330 | – | OK |
| J-Smart (multi) | AUX-07JO/I | biela | biela | 792 × 292 | – | OK |
| J-Smart (multi) | AUX-09JO/I | biela | biela | 792 × 292 | – | OK |
| J-Smart (multi) | AUX-12JO/I | biela | biela | 792 × 292 | – | OK |
| J-Smart (multi) | AUX-18JO/I | biela | biela | 940 × 316 | – | OK |
| J-Smart (multi) | AUX-24JO/I | biela | biela | 1132 × 330 | – | OK |
| J-Smart Art (multi) | AUX-07JB/I | čierna | čierna | 806 × 291 | – | OK |
| J-Smart Art (multi) | AUX-09JB/I | čierna | čierna | 806 × 291 | – | OK |
| J-Smart Art (multi) | AUX-12JB/I | čierna | čierna | 806 × 291 | – | OK |
| J-Smart Art (multi) | AUX-18JB/I | čierna | čierna | 951 × 316 | – | OK |
| J-Smart Art (multi) | AUX-24JB/I | čierna | čierna | 1151 × 329 | – | OK |
| Q-Smart Premium | AUX-07QP/I | biela | biela | 762 × 295 | – | OK |
| Q-Smart Premium | AUX-09QP/I | biela | biela | 762 × 295 | – | OK |
| Q-Smart Premium | AUX-12QP/I | biela | biela | 762 × 295 | – | OK |
| Q-Smart Premium | AUX-18QP/I | biela | biela | 960 × 316 | – | OK |
| Q-Smart Premium | AUX-24QP/I | biela | biela | 1089 × 328 | – | OK |
| Q-Smart Premium Grey (multi) | AUX-07QB/I | sivá | sivá | 762 × 295 | – | OK |
| Q-Smart Premium Grey (multi) | AUX-09QB/I | sivá | sivá | 762 × 295 | – | OK |
| Q-Smart Premium Grey (multi) | AUX-12QB/I | sivá | sivá | 762 × 295 | – | OK |
| Q-Smart Premium Grey (multi) | AUX-18QB/I | sivá | sivá | 960 × 316 | – | OK |
| Q-Smart Premium Grey (multi) | AUX-24QB/I | sivá | sivá | 1089 × 328 | – | OK |
| C-Smart (multi) | AUX-07CA/I | biela | biela | 774 × 298 | – | OK |
| C-Smart (multi) | AUX-09CA/I | biela | biela | 774 × 298 | – | OK |
| C-Smart (multi) | AUX-12CA/I | biela | biela | 774 × 298 | – | OK |
| C-Smart (multi) | AUX-18CA/I | biela | biela | 1002 × 318 | – | OK |
| C-Smart (multi) | AUX-24CA/I | biela | biela | 1145 × 332 | – | OK |
| CCW-Smart (multi) | AUX-07CCW/I | biela | biela | 774 × 298 | – | OK |
| CCW-Smart (multi) | AUX-09CCW/I | biela | biela | 774 × 298 | – | OK |
| CCW-Smart (multi) | AUX-12CCW/I | biela | biela | 774 × 298 | – | OK |
| CCW-Smart (multi) | AUX-18CCW/I | biela | biela | 1002 × 318 | – | OK |
| CCW-Smart (multi) | AUX-24CCW/I | biela | biela | 1145 × 332 | – | OK |
| CCB-Smart (multi) | AUX-07CCB/I | čierna | čierna | 774 × 298 | – | OK |
| CCB-Smart (multi) | AUX-09CCB/I | čierna | čierna | 774 × 298 | – | OK |
| CCB-Smart (multi) | AUX-12CCB/I | čierna | čierna | 774 × 298 | – | OK |
| CCB-Smart (multi) | AUX-18CCB/I | čierna | čierna | 1002 × 318 | – | OK |
| CCB-Smart (multi) | AUX-24CCB/I | čierna | čierna | 1145 × 332 | – | OK |
| M-Smart | AUX-07MA/I | biela | biela | 768 × 299 | – | OK |
| M-Smart | AUX-09MA/I | biela | biela | 768 × 299 | – | OK |
| Podstropná / prípodlahová (multi) | AUX-M-F09/I | biela | biela | 1000 × 690 | – | OK |
| Podstropná / prípodlahová (multi) | AUX-M-F12/I | biela | biela | 1000 × 690 | – | OK |
| Podstropná / prípodlahová (multi) | AUX-M-F18/I | biela | biela | 1000 × 690 | – | OK |
| Kazetová 4-cestná (multi) | AUX-M-C09, AUX-C-09CAC | biela | biela | 650 × 650 | – | OK |
| Kazetová 4-cestná (multi) | AUX-M-C12/I | biela | biela | 650 × 650 | – | OK |
| Kazetová 4-cestná (multi) | AUX-M-C18/I | biela | biela | 650 × 650 | – | OK |
| Kazetová 4-cestná (multi) | AUX-M-C24/I | biela | biela | 950 × 950 | – | OK |
| Kanálová (multi) | AUX-M-D07/I | sivá | sivá | 700 × 200 | – | OK |
| Kanálová (multi) | AUX-M-D09/I | sivá | sivá | 700 × 200 | – | OK |
| Kanálová (multi) | AUX-M-D12/I | sivá | sivá | 700 × 245 | – | OK |
| Kanálová (multi) | AUX-M-D18/I | sivá | sivá | 700 × 245 | – | OK |
| Kanálová (multi) | AUX-M-D24/I | sivá | sivá | 1000 × 245 | – | OK |
| Konzolová (multi) | AUX-M-K09 | biela | biela | 700 × 600 | – | OK |
| Konzolová (multi) | AUX-M-K12 | biela | biela | 700 × 600 | – | OK |
| Konzolová (multi) | AUX-M-K16 | biela | biela | 700 × 600 | – | OK |
| Konzolová (multi) | AUX-M-K18 | biela | biela | 700 × 600 | – | OK |
| Podstropná / prípodlahová | AUX-C-18CAF | biela | biela | 1000 × 690 | 785 × 555 × 300 | OK |
| Podstropná / prípodlahová | AUX-C-24CAF | biela | biela | 1280 × 690 | 900 × 700 × 360 | OK |
| Podstropná / prípodlahová | AUX-C-36CAF | biela | biela | 1600 × 690 | 970 × 803 × 395 | OK |
| Podstropná / prípodlahová | AUX-C-42CAF | biela | biela | 1600 × 690 | 970 × 803 × 395 | OK |
| Podstropná / prípodlahová | AUX-C-48CAF | biela | biela | 1600 × 690 | 990 × 866 × 455 | OK |
| Podstropná / prípodlahová | AUX-C-60CAF | biela | biela | 1600 × 690 | 940 × 1320 × 373 | OK |
| Kazetová 4-cestná | AUX-C-12CAC | biela | biela | 650 × 650 | 785 × 555 × 300 | OK |
| Kazetová 4-cestná | AUX-C-18CAC | biela | biela | 650 × 650 | 785 × 555 × 300 | OK |
| Kazetová 4-cestná | AUX-C-24CAC | biela | biela | 950 × 950 | 900 × 700 × 360 | OK |
| Kazetová 4-cestná | AUX-C-36CAC | biela | biela | 950 × 950 | 970 × 803 × 395 | OK |
| Kazetová 4-cestná | AUX-C-42CAC | biela | biela | 950 × 950 | 970 × 803 × 395 | OK |
| Kazetová 4-cestná | AUX-C-48CAC | biela | biela | 950 × 950 | 990 × 866 × 455 | OK |
| Kazetová 4-cestná | AUX-C-60CAC | biela | biela | 950 × 950 | 940 × 1320 × 373 | OK |
| Kanálová | AUX-C-12CAD | sivá | sivá | 700 × 245 | 785 × 555 × 300 | OK |
| Kanálová | AUX-C-18CAD | sivá | sivá | 700 × 245 | 785 × 555 × 300 | OK |
| Kanálová | AUX-C-24CAD | sivá | sivá | 1000 × 245 | 900 × 700 × 360 | OK |
| Kanálová | AUX-C-30CAD | sivá | sivá | 1000 × 245 | 900 × 700 × 360 | OK |
| Kanálová | AUX-C-36CAD | sivá | sivá | 1400 × 245 | 970 × 803 × 395 | OK |
| Kanálová | AUX-C-42CAD | sivá | sivá | 1400 × 245 | 970 × 803 × 395 | OK |
| Kanálová | AUX-C-48CAD | sivá | sivá | 1400 × 245 | 990 × 866 × 455 | OK |
| Kanálová | AUX-C-60CAD | sivá | sivá | 1400 × 245 | 940 × 1320 × 373 | OK |
| Konzolová (parapetná) | AUX-K12 | biela | biela | 700 × 600 | 785 × 555 × 300 | OK |
| Konzolová (parapetná) | AUX-K16 | biela | biela | 700 × 600 | 785 × 555 × 300 | OK |
| Konzolová (parapetná) | AUX-K18 | biela | biela | 700 × 600 | 785 × 555 × 300 | OK |
