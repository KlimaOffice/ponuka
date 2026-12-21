-- Aktualizácia kalendára pre verziu 4.0: pribudol modul 6 (Rozpočet).
-- Spusti raz v Supabase projekte KALENDÁRA: SQL Editor -> New query -> vlož -> Run.
alter table public.events drop constraint if exists events_module_check;
alter table public.events add constraint events_module_check check (module between 0 and 6);
