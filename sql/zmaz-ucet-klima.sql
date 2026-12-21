-- Klima Office: zmazanie účtu z karty "Používatelia a role" (TMS 6.2.8)
-- Spusti v Supabase projekte KLIMA OFFICE (nie Calendar): SQL Editor -> New query -> vlož -> Run.
-- Bezpečné na opakované spustenie. Využíva existujúce my_role() a tabuľku public.roles.
--
-- Funkcia beží s právami správcu databázy (security definer), preto si volajúceho overuje sama:
--   - volať ju smie len majiteľ (my_role() = 'majitel'),
--   - nezmaže vlastný účet ani iného majiteľa (najprv mu odober rolu majiteľa).
-- Zmaže účet z auth.users a jeho riadok v roles. Nedá sa vrátiť.

create or replace function public.zmaz_ucet(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if public.my_role() is distinct from 'majitel' then
    raise exception 'Nemáš oprávnenie.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Vlastný účet sa nedá zmazať.' using errcode = '22023';
  end if;
  if exists (select 1 from public.roles where user_id = p_user and role = 'majitel') then
    raise exception 'Majiteľa sa nedá zmazať. Najprv mu zmeň rolu.' using errcode = '22023';
  end if;
  delete from public.roles where user_id = p_user;
  delete from auth.users where id = p_user;
end $$;

revoke all on function public.zmaz_ucet(uuid) from public, anon;
grant execute on function public.zmaz_ucet(uuid) to authenticated;

-- Kontrola (ako majiteľ, na testovacom účte): select public.zmaz_ucet('<user_id>');
