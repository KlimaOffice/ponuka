-- Zmena e-mailu v okne „Nastavenie účtu“ (TMS 6.3.0)
-- Spusti v Supabase projekte, ktorý používaš na prihlasovanie do TMS (SQL Editor -> New query -> vlož -> Run).
-- Keď si používateľ zmení a potvrdí e-mail, nový e-mail sa ukáže aj v Správe používateľov.
-- Skript je bezpečný na opakované spustenie, nič nemaže. Najprv musí byť spustený pristup-supabase.sql.

create or replace function public.pristup_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.pristup set email = new.email where user_id = new.id;
  return new;
end $$;
revoke all on function public.pristup_email() from public, anon, authenticated;

drop trigger if exists pristup_email on auth.users;
create trigger pristup_email after update of email on auth.users for each row execute function public.pristup_email();
