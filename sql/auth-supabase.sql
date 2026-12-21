-- Prihlasovanie (tms-auth.js) – Time Management System
-- Spusti v Supabase projekte, ktorý používaš na prihlasovanie (SQL Editor -> New query -> vlož -> Run).
-- Skript je bezpečný na opakované spustenie a NEMAŽE žiadne dáta.
-- Súbory sql\*-supabase.sql jednotlivých modulov už tieto pravidlá obsahujú; tento skript ich len dorovná,
-- ak si tabuľky vytváral ručne alebo staršou verziou.

-- 1) Každý riadok patrí používateľovi, ktorý ho vytvoril (user_id sa dopĺňa automaticky z prihlásenia)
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

-- 2) Staré riadky bez vlastníka (vznikli pred prihlasovaním) priraď svojmu účtu.
--    UUID nájdeš v Authentication -> Users (stĺpec User UID). Odkomentuj, dosaď a spusti jednorazovo:
-- update public.docs   set user_id = '00000000-0000-0000-0000-000000000000' where user_id is null;
-- update public.events set user_id = '00000000-0000-0000-0000-000000000000' where user_id is null;

-- 3) Kontrola: koľko riadkov nemá vlastníka (po kroku 2 má byť 0)
-- select 'docs' as tabulka, count(*) from public.docs where user_id is null;
