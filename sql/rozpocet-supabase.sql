-- Rozpočet (modul 6) – Time Management System
-- Spusti v NOVOM Supabase projekte pre tento modul: SQL Editor -> New query -> vlož -> Run.
-- Potom: Authentication -> Users -> Add user (e-mail + heslo, napr. tvoje).

create table if not exists public.docs (
  col        text not null,
  id         text not null,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_user_updated on public.docs (user_id, updated_at);

create or replace function public.docs_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.docs_touch();

alter table public.docs enable row level security;
drop policy if exists "docs_own" on public.docs;
create policy "docs_own" on public.docs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

-- Súkromné úložisko pre fotky a dokumenty
insert into storage.buckets (id, name, public) values ('rozpocet-files', 'rozpocet-files', false)
  on conflict (id) do nothing;

drop policy if exists "rozpocet_files_rw" on storage.objects;
create policy "rozpocet_files_rw" on storage.objects for all to authenticated
  using (bucket_id = 'rozpocet-files' and owner = auth.uid())
  with check (bucket_id = 'rozpocet-files' and owner = auth.uid());
