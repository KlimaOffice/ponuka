# Správa používateľov a prístup k modulom (verzia 6.2.0)

## Zámer a prečo
Martin (majiteľ, `martin.kovac01@gmail.com`) chce, aby mal každý človek vlastný účet v celej appke. Ľudia sa zaregistrujú sami a Martin im v novom module povolí prístup a vyberie moduly, ktoré môžu používať. Dôvod: dnes je prístup chaos (každý modul má vlastný Supabase projekt) a Martin nechce vytvárať účty ručne v dashboarde.

## Ciele
- Registrácia je otvorená (vráti sa formulár odstránený v 6.1.1). Nový účet nevidí nič, kým ho admin neschváli.
- Modul **Správa používateľov** (stránka `sprava.html`) vidí len admin: zoznam účtov, schválenie/odobratie prístupu, zaškrtávanie modulov 1 až 6.
- Neschválený človek vidí len obrazovku „Čaká na schválenie". Schválený vidí v hube, menu aj palete len povolené moduly.
- Pre moduly, ktorých Supabase projekt je ten istý ako projekt prihlasovania, vynúti prístup aj databáza (RLS).

## Nie ciele a anti-ciele
- Nepresúvať dáta modulov do jedného projektu (možnosť B, prípadne neskôr po moduloch).
- Nemeniť role Klima Office (majiteľ, montér, brigádnik, len čítanie); ostávajú, ako sú.
- Nemazať účty z appky (vyžaduje `service_role`); odobratie prístupu stačí, mazanie ostáva v dashboarde.
- Žiadny `service_role` ani Edge Function v appke.
- Anti-cieľ: po nasadení sa nesmie nikto z existujúcich používateľov (Martin) zamknúť von.

## Obmedzenia
- Offline-first: appka funguje bez siete s naposledy známymi právami; zmena práv sa prejaví po ďalšej online kontrole.
- Admin sa určuje v databáze (stĺpec `admin`), nie v kóde klienta.
- Nezmeniť Klima Office (modul 2) okrem toho, že ho hub/guard môže skryť neschválenému.
- Verzia len v `electron/package.json` (6.2.0). Pred zmenou záloha `E:\TMS-zaloha6`.

## Prístupy (zvolený: C)
- A. Len v appke: rýchle, ale nevynútené databázou.
- B. Všetko v jednom projekte s RLS: najbezpečnejšie, no presun dát je rizikový.
- **C (zvolil Martin). Najprv A pre všetky moduly, plus skutočné RLS pre moduly, ktoré zdieľajú projekt prihlasovania. Presun ostatných neskôr.**

## Dizajn
**Databáza (projekt prihlasovania), nový `sql/pristup-supabase.sql`, idempotentný:**
- Tabuľka `public.pristup(user_id uuid pk -> auth.users on delete cascade, email text, schvaleny bool default false, admin bool default false, moduly text[] default '{}', vytvorene timestamptz default now())`.
- Trigger na `auth.users` (security definer) vloží riadok pri registrácii (`schvaleny=false`).
- Spätné doplnenie: všetky existujúce účty dostanú `schvaleny=true` a všetky moduly, aby sa nikto nezamkol; `martin.kovac01@gmail.com` dostane `admin=true`.
- Funkcia `je_admin()` (security definer, bez rekurzie v RLS).
- RLS: používateľ číta len svoj riadok; admin číta a mení všetky; nikto okrem admina nemení `schvaleny`, `admin`, `moduly`.
- Pre `docs` a `events` v tomto projekte: k existujúcej politike `user_id = auth.uid()` pridať podmienku `schvaleny` (a modul podľa kolekcie, ak sa mapovanie dá odvodiť, inak len `schvaleny`).

**Klient (`tms-auth.js`):**
- `TMSAuth.access()` načíta vlastný riadok `pristup` cez REST s tokenom, uloží ho do `tms.auth.access.<uid>` (offline).
- Guard stránky: neschválený sa presmeruje na `login.html?cakam=1` (obrazovka „Čaká na schválenie" s tlačidlami Skontrolovať znova a Odhlásiť sa). Schválený bez práva na daný modul sa presmeruje na `hub.html`. Kontrola sa opakuje pri štarte a každých 10 minút (ako obnova tokenu).
- **Ak tabuľka `pristup` neexistuje (404 / PGRST205), appka beží ako doteraz** (SQL ešte nebolo spustené, nikto sa nezamkne). Pri odmietnutí (`schvaleny=false`) je to vždy zamknuté.
- Mapovanie modulov na hodnoty v `moduly`: `sukromny`, `klima`, `elsys`, `stavba`, `kalendar`, `rozpocet`.

**Rozhranie:**
- `login.html`: vráti sa registračný formulár (e-mail, heslo 2×) a po registrácii sa zobrazí „Čaká na schválenie".
- `hub.html` a `tms-shell.js` (menu, paleta): zobrazujú len povolené moduly. Admin vidí príkaz „Správa používateľov" v palete a v bloku používateľa (nie je dlaždica v karuseli, môj výber, aby sa nemenil počet dlaždíc).
- `sprava.html`: tabuľka (e-mail, dátum registrácie, stav, moduly ako zaškrtávacie polia, tlačidlá Schváliť / Odobrať), vyhľadávanie, dizajn 6.0 cez tokeny, mobil 390 px. Admina nemožno odobrať sám sebe.

**Dokumentácia:** `PRACA.md` (nová sekcia 6.2.0 s návodom: spustiť SQL, nechať v Supabase zapnutú registráciu, potvrdenie e-mailu podľa želania) a poznámka, že odporúčanie z 6.1.1 vypnúť registráciu už neplatí.

**Testy (Playwright, mock REST, vymyslené údaje):** neschválený sa dostane len na „čaká", schválený vidí len povolené moduly, odopretý modul presmeruje na hub, admin vidí správu a schvaľuje, bežný používateľ správu nevidí, offline použije cache, chýbajúca tabuľka nezamkne appku, registrácia ukáže „čaká".

## Čo je na stavebníkovi
- Presné mapovanie kolekcií `docs` na moduly pre RLS (po prečítaní `tms-docs.js` a SQL modulov).
- Presné texty a vzhľad obrazoviek podľa dizajnu 6.0.
- Rozhodnutie o potvrdení e-mailu nechať na Supabase nastavení (neriešené kódom).
