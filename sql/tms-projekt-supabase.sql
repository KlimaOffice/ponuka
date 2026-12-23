-- TMS: spoločný projekt pre osobné moduly 1, 3, 4, 5 a 6 (verzia 7.0.0)
-- Spusti v Supabase projekte, cez ktorý sa prihlasuješ do TMS (Calendar): SQL Editor -> New query -> vlož -> Run.
-- Každý používateľ vidí len svoje riadky (user_id = auth.uid()) a len ak ho admin schválil.
-- Klima Office (modul 2) sem nepatrí, ostáva vo svojom projekte s rolami.
-- Skript je bezpečný na opakované spustenie a NEMAŽE žiadne dáta.

-- 0) Poistka: v cudzom projekte (napr. Klima Office, kde už je tabuľka docs bez stĺpca user_id) sa skript zastaví skôr, než niečo zmení
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema='public' and table_name in ('docs','events'))
     and exists (select 1 from information_schema.tables t where t.table_schema='public' and t.table_name in ('docs','events')
                 and not exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.column_name='user_id')) then
    raise exception 'Toto nie je projekt TMS: tabulky docs/events uz existuju bez stlpca user_id (napr. Klima Office). Skript spusti v NOVOM projekte.';
  end if;
end $$;

-- 1) Prístup (rovnaké ako pristup-supabase.sql: tabuľka, funkcie, RLS, spúšťač, admin)
create table if not exists public.pristup (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  schvaleny  boolean not null default false,
  admin      boolean not null default false,
  moduly     text[]  not null default '{}',
  vytvorene  timestamptz not null default now()
);

create or replace function public.je_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.admin and p.schvaleny from public.pristup p where p.user_id = auth.uid()), false)
$$;
create or replace function public.je_schvaleny() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.schvaleny from public.pristup p where p.user_id = auth.uid()), false)
$$;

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

create or replace function public.pristup_novy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.pristup(user_id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
drop trigger if exists pristup_novy on auth.users;
create trigger pristup_novy after insert on auth.users for each row execute function public.pristup_novy();

-- 2) Dokumenty modulov (úlohy, ciele, rozpočet, nastavenia...). Kľúč obsahuje user_id,
--    lebo niektoré dokumenty majú pevné id (napr. settings/main) a každý používateľ má vlastné.
create table if not exists public.docs (
  col        text not null,
  id         text not null,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, col, id)
);
-- Ak tabuľka docs vznikla skôr so starým kľúčom (col,id), prepne sa na (user_id,col,id). Dáta ostávajú.
do $$
declare pk text; nulls bigint; cn text;
begin
  select string_agg(a.attname, ',' order by a.attname) into pk
    from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
    where i.indrelid = 'public.docs'::regclass and i.indisprimary;
  if pk is distinct from 'col,id,user_id' then
    select count(*) into nulls from public.docs where user_id is null;
    if nulls > 0 then
      raise exception 'V tabulke docs je % riadkov bez user_id. Najprv im priraď účet (pozri zakomentovaný UPDATE v auth-supabase.sql) a spusti skript znova.', nulls;
    end if;
    alter table public.docs alter column user_id set default auth.uid();
    alter table public.docs alter column user_id set not null;
    select conname into cn from pg_constraint where conrelid = 'public.docs'::regclass and contype = 'p';
    if cn is not null then execute 'alter table public.docs drop constraint ' || quote_ident(cn); end if;
    alter table public.docs add primary key (user_id, col, id);
  end if;
end $$;
create index if not exists docs_user_updated on public.docs (user_id, updated_at);

create or replace function public.docs_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.docs_touch();

alter table public.docs enable row level security;
drop policy if exists "docs_own" on public.docs;
create policy "docs_own" on public.docs for all to authenticated
  using (user_id = auth.uid() and public.je_schvaleny())
  with check (user_id = auth.uid() and public.je_schvaleny());

-- 3) Udalosti kalendára
create table if not exists public.events (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module     smallint not null default 0 check (module between 0 and 6),
  title      text not null default '',
  notes      text not null default '',
  place      text not null default '',
  starts_at  timestamptz,
  ends_at    timestamptz,
  all_day    boolean not null default false,
  remind_min integer,
  done       boolean not null default false,
  source     text not null default 'manual',
  source_id  text,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now()
);
-- staršia tabuľka udalostí poznala len moduly 0 až 5
alter table public.events drop constraint if exists events_module_check;
alter table public.events add constraint events_module_check check (module between 0 and 6);
create index if not exists events_user_updated on public.events (user_id, updated_at);

create or replace function public.events_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists events_touch on public.events;
create trigger events_touch before insert or update on public.events
  for each row execute function public.events_touch();

alter table public.events enable row level security;
drop policy if exists "events_own" on public.events;
create policy "events_own" on public.events for all to authenticated
  using (user_id = auth.uid() and public.je_schvaleny())
  with check (user_id = auth.uid() and public.je_schvaleny());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs, public.events to authenticated;
revoke all on public.docs, public.events from anon;

-- 4) Súkromné úložisko fotiek a dokumentov (každý len svoje súbory)
insert into storage.buckets (id, name, public) values
  ('sukromny-files', 'sukromny-files', false),
  ('elsys-files', 'elsys-files', false),
  ('stavba-photos', 'stavba-photos', false),
  ('rozpocet-files', 'rozpocet-files', false)
on conflict (id) do nothing;

drop policy if exists "tms_files_rw" on storage.objects;
create policy "tms_files_rw" on storage.objects for all to authenticated
  using (bucket_id in ('sukromny-files','elsys-files','stavba-photos','rozpocet-files') and owner = auth.uid() and public.je_schvaleny())
  with check (bucket_id in ('sukromny-files','elsys-files','stavba-photos','rozpocet-files') and owner = auth.uid() and public.je_schvaleny());

-- Účty, ktoré v projekte už existujú, dostanú prístup (nikto sa nezamkne)
insert into public.pristup(user_id, email, schvaleny, moduly)
select u.id, u.email, true, array['sukromny','klima','elsys','stavba','kalendar','rozpocet']
from auth.users u
on conflict (user_id) do nothing;

-- 5) Admin (tvoj účet musí v tomto projekte existovať: Authentication -> Users -> Add user,
--    alebo sa najprv zaregistruj cez login.html a potom spusti tento príkaz znova)
update public.pristup set admin = true, schvaleny = true,
  moduly = array['sukromny','klima','elsys','stavba','kalendar','rozpocet']
where email = 'martin.kovac01@gmail.com';

-- Kontrola: select email, schvaleny, admin, moduly from public.pristup;
