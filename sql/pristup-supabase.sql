-- Správa používateľov a prístup k modulom (TMS 6.2.0)
-- Spusti v Supabase projekte, ktorý používaš na prihlasovanie (SQL Editor -> New query -> vlož -> Run).
-- Skript je bezpečný na opakované spustenie a NEMAŽE žiadne dáta.
-- Registráciu nechaj v Supabase ZAPNUTÚ (Authentication -> Sign In / Providers -> Allow new users to sign up).
-- Nový účet nemá prístup, kým ho admin neschváli v module „Správa používateľov“.

-- 1) Tabuľka prístupov
create table if not exists public.pristup (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  schvaleny  boolean not null default false,
  admin      boolean not null default false,
  moduly     text[]  not null default '{}',
  vytvorene  timestamptz not null default now()
);

-- 2) Pomocné funkcie (security definer, aby RLS nerekurzovalo)
create or replace function public.je_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.admin and p.schvaleny from public.pristup p where p.user_id = auth.uid()), false)
$$;

create or replace function public.je_schvaleny() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.schvaleny from public.pristup p where p.user_id = auth.uid()), false)
$$;

-- 3) RLS: každý číta len svoj riadok, admin číta a mení všetko
alter table public.pristup enable row level security;
drop policy if exists "pristup_citaj" on public.pristup;
create policy "pristup_citaj" on public.pristup for select to authenticated
  using (user_id = auth.uid() or public.je_admin());
drop policy if exists "pristup_uprav" on public.pristup;
create policy "pristup_uprav" on public.pristup for update to authenticated
  using (public.je_admin()) with check (public.je_admin());
revoke all on public.pristup from anon;
revoke all on public.pristup from authenticated;
grant select, update on public.pristup to authenticated;

-- 4) Nový účet dostane riadok bez prístupu (admin ho schváli)
create or replace function public.pristup_novy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.pristup(user_id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
drop trigger if exists pristup_novy on auth.users;
create trigger pristup_novy after insert on auth.users for each row execute function public.pristup_novy();

-- 5) Existujúce účty (vznikli pred týmto skriptom) dostanú plný prístup, aby sa nikto nezamkol
insert into public.pristup(user_id, email, schvaleny, moduly)
select u.id, u.email, true, array['sukromny','klima','elsys','stavba','kalendar','rozpocet']
from auth.users u
on conflict (user_id) do nothing;

-- 6) Admin
update public.pristup set admin = true, schvaleny = true,
  moduly = array['sukromny','klima','elsys','stavba','kalendar','rozpocet']
where email = 'martin.kovac01@gmail.com';

-- 7) Skutočné vynútenie v databáze pre tabuľky tohto projektu: len schválený používateľ
do $$
begin
  -- len tabuľky so stĺpcom user_id (z auth-supabase.sql); iné schémy, napr. Klima Office s rolami, sa nemenia
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='docs' and column_name='user_id') then
    drop policy if exists "docs_own" on public.docs;
    create policy "docs_own" on public.docs for all to authenticated
      using (user_id = auth.uid() and public.je_schvaleny())
      with check (user_id = auth.uid() and public.je_schvaleny());
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='events' and column_name='user_id') then
    drop policy if exists "events_own" on public.events;
    create policy "events_own" on public.events for all to authenticated
      using (user_id = auth.uid() and public.je_schvaleny())
      with check (user_id = auth.uid() and public.je_schvaleny());
  end if;
end $$;

-- Kontrola: select email, schvaleny, admin, moduly from public.pristup;
