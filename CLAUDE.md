# Time Management System (TMS)
Slovak AC installer Martin Kováč. **Vždy odpovedaj po slovensky, stručne.**

## Projekt
Electron appka pre Windows + web verzia (GitHub Pages). Moduly: 1 Súkromný čas (sukromny.html), 2 Klima Office (klima-office.html, NEMENIŤ), 3 Práca ElsysPro (elsys.html), 4 Stavba novodomu (stavba.html), 5 Kalendár (calendar.html), 6 Rozpočet (rozpocet.html). Hub = hub.html (3D karusel).
Spoločný základ: tms-core.js (kalendár/udalosti), tms-docs.js (offline-first Supabase doc store), tms-shell.js (ľavé menu, téma, Ctrl+K, záloha), tms-mod.js + tms-mods.js (engine a konfigurácia modulov 1, 3, 6), tms-ui.css.
Každý modul má vlastný Supabase projekt (SQL v sql/). Do appky patrí LEN anon/publishable kľúč, nikdy service_role.
Web súbory (HTML, tms-*) sa upravujú LEN v hlavnom priečinku. V electron/ je iba obal (main.js, preload.js, package.json, ikona, leaflet). Build: `node build.js` (electron-packager + installer.nsi), výstup v dist/. Testy po builde: `npx playwright test`.

## Pravidlá
- Najprv premýšľaj, uveď predpoklady, pri nejasnosti sa opýtaj.
- Jednoduchosť, minimum kódu, nič navyše.
- Chirurgické zmeny: meň len to, čo treba; nerefaktoruj nesúvisiace veci.
- Over všetko testom (Playwright) a pri viacerých krokoch uveď plán s kontrolou.
- Desktop vzhľad nemeniť pri úpravách pre mobil (mobilné veci len cez @media (pointer:coarse)/(max-width)).
- Nikdy nezadávaj heslá ani platobné údaje; používateľ sa prihlasuje sám.
- Pred inštaláciou musí byť stará appka zatvorená (inštalátor ju ukončí cez taskkill).
- Verziu zvyšuj len v electron/package.json (build.js ju odovzdá inštalátoru).

## Dizajnový systém 6.0
- Tokeny (farby, rádiusy, tiene) a komponenty sú v tms-ui.css; menu, horná lišta, paleta príkazov (Ctrl+K), toasty (TMSShell.toast) a dialóg TMSShell.ask sú v tms-shell.js. Moduly 1, 3, 6 majú zoznamy a úvod v tms-mods.js a tms-mod.js, moduly 4 a 5 vlastné stránky.
- Nové komponenty rob cez tokeny (var(--surf), var(--a), var(--r-m)), nie pevné farby. Text na akcentovej farbe je var(--on-a), akcent ako text var(--a-ink).
- Mobil @media (max-width:860px): menu je zásuvka, dotykové prvky min. 44 px. Test tests/v6.spec.js prechádza všetky záložky na 390 px.
- Pravidlo "desktop vzhľad nemeň" platilo do verzie 5.x; vo verzii 6.0 bol vzhľad zámerne prepracovaný.

## Prístup a používatelia (6.2)
- Registrácia na login.html, schvaľuje admin v sprava.html (len admin). Tabuľka pristup + RLS v sql/pristup-supabase.sql; admin sa určuje v databáze, nie v kóde.
- Hub, menu a paleta filtrujú moduly cez TMSAuth.canUse(kľúč); kľúče: sukromny, klima, elsys, stavba, kalendar, rozpocet. Bez tabuľky pristup je všetko otvorené.

## Verzia 7.0
- Synchronizácia: tms-sync.js (spoločné pravidlá, zlučovanie, zálohy, stav), tms-docs.js (moduly 1, 3, 4, 6), tms-core.js (kalendár), tms-klima.js (Klima Office). Moduly bez vlastného nastavenia idú cez prihlasovací projekt, SQL je sql/tms-projekt-supabase.sql. Klima Office má vlastnú databázu a prihlásenie.
- Nové stránky a časti: prehlad.html + tms-prehlad.js (modul 7, zhrnutie a ciele), tms-dnes.js (Dnes v hube), tms-rychlo.js (rýchle pridanie), tms-ucet.js (nastavenie účtu), sw.js (web bez internetu; nový webový súbor doplň do FILES).
- app.html je presná kópia klima-office.html, index.html je šablóna SHARE_SITE. Oboje stráži test.
- Android: android-app/ (Capacitor), `node build-android.js debug|release`, výstup E:\TMS\dist. Kľúč je v E:\TMS\android-app\keystore, do repozitára nepatrí.
- Web sa zostavuje z vetvy redizajn, kód je v main. Novú verziu pushni do oboch.

## Verzia 7.1 (3D v Klima Office)
- tms-3d.js: modely klimatizácií, ukážka v ponuke, obrázok do tlače, scéna na Prehľade. Jedno WebGL plátno pre celú appku; pri vypnutých efektoch, obmedzenom pohybe alebo bez WebGL sa 3D zjednoduší alebo skryje.
- tms-three.js je zbalená knižnica Three.js r188 (needitovať, načíta sa až pri použití). Nová verzia: esbuild `--bundle --minify --format=iife --global-name=THREE --target=es2020` zo súboru, ktorý exportuje three, OrbitControls, RoundedBoxGeometry, RoomEnvironment a toCreasedNormals.
- Typ modelu je nepovinné pole `m3` pri položke alebo variante ponuky: chýba = podľa názvu, `ziadny` = bez modelu. Pred buildOfferHtml() zavolaj m3Prep(), inak v ponuke nebudú obrázky.

## Verzia 7.2 (3D modely AUX v ponuke)
- aux-models.json = údaje o jednotkách AUX z katalógu (jediný zdroj). Po zmene spusti `node aux-data.js`, vytvorí tms-aux-data.js (needitovať), stráži to test.
- tms-aux.js rozpozná model podľa kódu, potom podľa série a veľkosti. Pri neistote nič neháda, ponuka ukáže „Priraďte model“. Modely kreslí AUXM v tms-3d.js podľa rozmerov v mm.
- Pole `m3` môže mať aj hodnotu `aux:SÉRIA-VEĽKOSŤ` (napr. `aux:CCB-12`). Iné značky používajú pôvodné všeobecné modely.
- Zdieľaná ponuka (index.html) má nepovinné pole `m3` = [{t, name, v}]. Stránka si 3D načíta, len keď ho má. Zmenu rob v SHARE_SITE aj v index.html naraz, stráži to test.
