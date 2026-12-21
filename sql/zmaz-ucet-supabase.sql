-- Zmazanie účtu zo Správy používateľov (TMS 6.2.5)
-- Spusti v Supabase projekte prihlasovania (Calendar): SQL Editor -> New query -> vlož -> Run.
-- Vyžaduje už spustený pristup-supabase.sql (funkcia je_admin()). Bezpečné na opakované spustenie.
--
-- Funkcia zmaže účet z auth.users. Kaskádovo zmizne riadok v pristup a údaje používateľa v docs a events.
-- Nedá sa vrátiť. Súbory v úložisku (Storage) môžu ostať, zmaž ich ručne, ak treba.
-- Funkcia beží s právami správcu databázy (security definer), preto si volajúceho overuje sama:
--   - volať ju smie len admin (je_admin()),
--   - nezmaže vlastný účet ani iného admina.

create or replace function public.zmaz_ucet(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.je_admin() then
    raise exception 'Len spravca moze mazat ucty.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Vlastny ucet sa nedá zmazat.' using errcode = '22023';
  end if;
  if exists (select 1 from public.pristup where user_id = p_user and admin) then
    raise exception 'Spravcu sa nedá zmazat. Najprv mu odober rolu spravcu.' using errcode = '22023';
  end if;
  delete from auth.users where id = p_user;
end $$;

revoke all on function public.zmaz_ucet(uuid) from public, anon;
grant execute on function public.zmaz_ucet(uuid) to authenticated;

-- Kontrola (ako admin, na testovacom účte): select public.zmaz_ucet('<user_id z tabulky pristup>');
