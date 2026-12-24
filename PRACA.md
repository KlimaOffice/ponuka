# TMS – aktuálny stav práce

**Verzia 7.1.0** · 24. 12. 2026 · podpis, 3D prvky a 3D modely klimatizácií v Klima Office

Záloha pred prácou: `E:\TMS-zaloha8`. História starších verzií je v gite (`git log`).

---

## 0. Čo je nové v 7.1.0

**1. Podpis (web aj appka):** čiara ide presne pod prstom, na výšku aj po otočení na šírku. Príčiny boli dve: plátno sa po otočení len roztiahlo, a jeho veľkosť sa merala ešte počas úvodnej animácie karty, preto bol malý posun aj bez otočenia. Podpis sa pri otočení nestratí a synchronizácia ho počas písania neprekreslí.

**2. 3D prvky (farby sa nezmenili)**
- Na Prehľade je 3D dom s klimatizáciou a otáčajúcim sa ventilátorom, štítky v ňom ukazujú skutočné počty montáží a servisov.
- Štatistiky majú 3D dlaždice, karty hlbšie tiene a nakláňajú sa myšou aj prstom, záložky majú plynulý prechod.
- Vypnúť sa to dá v **Záloha a nastavenia → Vzhľad → 3D efekty a sklo**. Pri obmedzenom pohybe v systéme model stojí, na slabom zariadení sa kreslenie samo zjednoduší, mimo obrazovky sa zastaví.

**3. 3D modely v cenovej ponuke**
- Vlastné modely: nástenná, bezprievanová, konzolová (parapetná), kazetová, podstropná, vonkajšia, multisplit a mobilná. Z klimapreteba.sk som si pozrel len tvary, nič odtiaľ v appke nie je.
- Typ sa určí podľa názvu, neznáma klimatizácia dostane nástennú. Zmeníš ho pri položke výberom **3D model**, dá sa aj vypnúť. Držiaky („konzola pod vonkajšiu jednotku“), materiál a práca model nemajú.
- Model sa otáča ťahaním, približuje tlačidlami, dvoma prstami alebo kolieskom po kliknutí. V stiahnutej ponuke aj v PDF k mailu je jeho obrázok s popisom „Ilustračný obrázok“.
- Staré ponuky fungujú bez zmeny, pribudlo len nepovinné pole `m3`.

---

## 1. Čo máš urobiť ty

**Nová verzia 7.1.0:**
1. V tvojom počítači je 7.1.0 už nainštalovaná (24. 12. 2026). Kópia údajov appky spred inštalácie je v `E:\TMS-zaloha8-udaje-appky`, je v nej aj prihlásenie, nikomu ju neposielaj.
2. Do tabletu a telefónu nainštaluj `E:\TMS\dist\TMS-android-release.apk` cez starú verziu (časť 2), údaje ostanú.
3. Na webe stačí stránku obnoviť.
4. Vyskúšaj podpis na svojom tablete na šírku a pošli si jednu skúšobnú ponuku mailom.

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

- **Automatické testy:** 262 z 262 prešlo na konečnom kóde vrátane zostavenej Windows appky (spustené v troch častiach).
- **Podpis:** testy na telefóne 390×844 a tablete 768×1024, na výšku aj po otočení, DPR 2 a 3. V Android emulátore s dotykom cez systém bola odchýlka čiary od prsta 0,15 px na výšku a 0,08 px na šírku.
- **3D v Androide:** ukážka, obrázok do ponuky aj scéna na Prehľade fungujú, konzola bez chýb. Pri skúške sa našla a opravila chyba, pri ktorej Prehľad na pomalom zariadení ostal pár sekúnd prázdny.
- **Bez grafickej karty** model stojí a stránku nebrzdí, bez WebGL sa karta s modelom skryje a ponuka funguje ďalej.
- **Neoverené:** skutočný telefón, tablet a iPhone, odoslanie mailu s ponukou a plynulosť 60 fps na skutočnej grafickej karte (testy kreslia procesorom).
- Snímky pred a po sú v `screenshots\71-pred-*` a `screenshots\71-po-*`.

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
- **Do `CLAUDE.md` pribudli časti „Verzia 7.0“ a „Verzia 7.1“** s opisom nových súborov, pôvodné pravidlá sa nezmenili.
- **7.1 – jedno 3D plátno pre celú appku:** Three.js (785 kB) je v projekte a načíta sa až pri prvom použití. Staré telefóny viac plátien naraz nezvládnu.
- **7.1 – 3D nie je na stránke, ktorú zákazník otvorí cez odkaz.** Formát zdieľanej ponuky som nemenil, aby fungovali už odoslané odkazy.
- **7.1 – web som pustil do oboch vetiev** (`main` aj `redizajn`), ako to určuje CLAUDE.md.

---

## 6. Čo ostáva

- Nainštalovať nové APK do telefónu a tabletu (časť 1).
- Ak si to ešte neurobil: spustiť SQL a nastaviť Supabase (časť 1). Dovtedy sa moduly 1, 3, 4, 5, 6 ukladajú len v zariadení.
- Odložiť si kópiu podpisového kľúča Android appky.
- Vyskúšať na skutočnom telefóne, najmä na iPhone.
- Možné rozšírenie: 3D model aj na stránke, ktorú zákazník otvorí cez odkaz.
- Keď bude všetko v poriadku, môžeš zmazať `E:\TMS-zaloha7`, `E:\TMS-zaloha7-udaje-appky` a `E:\TMS-zaloha8`. Prostredná obsahuje údaje appky aj prihlásenie, nikomu ju neposielaj.

---

## 7. Web (GitHub Pages)

Zostavuje sa z vetvy **`redizajn`** repozitára `KlimaOffice/ponuka`, `main` je hlavná vetva kódu. Verzia 7.1.0 je v oboch. Ďalšiu verziu pustíš na web v priečinku `E:\TMS\TMS` príkazom:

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
