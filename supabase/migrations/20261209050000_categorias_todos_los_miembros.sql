-- Categorías especiales ("Miembro del año"): todos los miembros son candidatos,
-- nadie nomina y solo se vota.

alter table public.categories
  add column all_members boolean not null default false;

-- Crea un nominado aprobado por cada miembro que aún no lo sea en la categoría
create function public.sync_member_nominees(p_category_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nominees (category_id, kind, name, participant_id, status)
  select p_category_id, 'participant', p.display_name, p.id, 'approved'
  from public.participants p
  where not exists (
    select 1 from public.nominees n
    where n.category_id = p_category_id
      and (n.participant_id = p.id or lower(trim(n.name)) = lower(trim(p.display_name)))
  )
$$;

revoke execute on function public.sync_member_nominees(uuid) from public, anon, authenticated;

-- Solo admiten miembros
create function public.prepare_all_members_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.all_members then
    new.allowed_kinds := array['participant']::public.nominee_kind[];
  end if;
  return new;
end;
$$;

create trigger categories_all_members_prepare
before insert or update of all_members, allowed_kinds on public.categories
for each row execute function public.prepare_all_members_category();

create function public.fill_all_members_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.all_members then
    perform public.sync_member_nominees(new.id);
  end if;
  return null;
end;
$$;

create trigger categories_all_members_fill
after insert or update of all_members on public.categories
for each row execute function public.fill_all_members_category();

-- Un miembro nuevo entra en las categorías especiales que aún no se han votado
create function public.add_member_to_all_members_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category uuid;
begin
  for v_category in
    select c.id from public.categories c
    where c.all_members and c.status not in ('closed', 'revealed')
  loop
    perform public.sync_member_nominees(v_category);
  end loop;
  return null;
end;
$$;

create trigger participants_all_members_fill
after insert on public.participants
for each row execute function public.add_member_to_all_members_categories();

-- En estas categorías no se nomina
create or replace function public.check_nomination()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.category_status;
  v_limit integer;
  v_count integer;
  v_all_members boolean;
begin
  if public.bypass_rules() then
    return new;
  end if;

  select c.status, coalesce(c.nominations_limit, e.nominations_per_category), c.all_members
    into v_status, v_limit, v_all_members
  from public.categories c
  join public.editions e on e.id = c.edition_id
  where c.id = new.category_id;

  if v_all_members then
    raise exception 'En esta categoría no se nomina: todos los miembros son candidatos'
      using errcode = 'P0001', hint = 'all_members';
  end if;

  if v_status is distinct from 'nominations_open' then
    raise exception 'Las nominaciones de esta categoría no están abiertas'
      using errcode = 'P0001', hint = 'nominations_closed';
  end if;

  if exists (
    select 1 from public.nominees n
    where n.id = new.nominee_id and (n.status = 'rejected' or n.merged_into_id is not null)
  ) then
    raise exception 'Ese nominado ya no está disponible'
      using errcode = 'P0001', hint = 'nominee_unavailable';
  end if;

  if v_limit is not null then
    select count(*) into v_count
    from public.nominations n
    where n.category_id = new.category_id and n.participant_id = new.participant_id;

    if v_count >= v_limit then
      raise exception 'Has alcanzado el límite de % nominaciones en esta categoría', v_limit
        using errcode = 'P0001', hint = 'nomination_limit';
    end if;
  end if;

  return new;
end;
$$;

-- Y un miembro tampoco puede proponer nominados nuevos en ellas
create or replace function public.prepare_nominee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_privileged() then
    new.status := 'pending';
    new.merged_into_id := null;
    new.created_by := public.current_participant_id();

    if (select c.all_members from public.categories c where c.id = new.category_id) then
      raise exception 'En esta categoría no se nomina: todos los miembros son candidatos'
        using errcode = 'P0001', hint = 'all_members';
    end if;

    if (select c.status from public.categories c where c.id = new.category_id)
       is distinct from 'nominations_open' then
      raise exception 'Las nominaciones de esta categoría no están abiertas'
        using errcode = 'P0001', hint = 'nominations_closed';
    end if;
  end if;

  if not new.kind = any (
    select unnest(c.allowed_kinds) from public.categories c where c.id = new.category_id
  ) then
    raise exception 'Esta categoría no admite nominados de tipo %', new.kind
      using errcode = 'P0001', hint = 'kind_not_allowed';
  end if;

  if new.merged_into_id is not null and not exists (
    select 1 from public.nominees n
    where n.id = new.merged_into_id and n.category_id = new.category_id
  ) then
    raise exception 'Solo se puede fusionar con un nominado de la misma categoría'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;
