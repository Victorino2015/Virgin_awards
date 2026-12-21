-- Un nominado puede contar para varios miembros («Mejor pareja»): si gana, cada
-- uno suma un premio. Se conservan los vínculos que ya hubiera.
alter table public.nominees add column linked_participant_ids uuid[];

update public.nominees
  set linked_participant_ids = array[linked_participant_id]
  where linked_participant_id is not null;

-- Con la columna se va también su restricción
alter table public.nominees drop column linked_participant_id;
alter table public.nominees
  add constraint nominees_linked_participants_check
    check (linked_participant_ids is null or kind <> 'participant');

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
    new.linked_participant_ids := null;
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

  -- Sin repetidos ni miembros que no existen; vacío se guarda como null
  if new.linked_participant_ids is not null then
    new.linked_participant_ids := (
      select array_agg(p.id order by p.display_name, p.id)
      from public.participants p where p.id = any (new.linked_participant_ids)
    );
  end if;

  return new;
end;
$$;

create or replace function public.admin_merge_nominees(p_source_id uuid, p_target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.nominees%rowtype;
  v_target public.nominees%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede fusionar nominados' using errcode = '42501';
  end if;

  select * into v_source from public.nominees where id = p_source_id;
  select * into v_target from public.nominees where id = p_target_id;

  if v_source.id is null or v_target.id is null or v_source.id = v_target.id then
    raise exception 'Elige dos nominados distintos' using errcode = 'P0001';
  end if;
  if v_source.category_id <> v_target.category_id then
    raise exception 'Solo se pueden fusionar nominados de la misma categoría'
      using errcode = 'P0001';
  end if;

  -- Mover votos fuera de la fase de votación es una corrección del admin
  perform set_config('virginawards.bypass_rules', 'on', true);

  delete from public.nominations n
  where n.nominee_id = v_source.id
    and exists (
      select 1 from public.nominations t
      where t.nominee_id = v_target.id and t.participant_id = n.participant_id
    );
  update public.nominations set nominee_id = v_target.id where nominee_id = v_source.id;
  update public.votes set nominee_id = v_target.id where nominee_id = v_source.id;
  update public.nominees
    set linked_participant_ids = coalesce(linked_participant_ids, v_source.linked_participant_ids)
    where id = v_target.id and kind <> 'participant';
  update public.nominees
    set status = 'rejected', merged_into_id = v_target.id
    where id = v_source.id;

  perform set_config('virginawards.bypass_rules', 'off', true);
end;
$$;

-- Una lista no admite clave foránea: al borrar un miembro se quita de los vínculos
create function public.unlink_deleted_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.nominees
    set linked_participant_ids = array_remove(linked_participant_ids, old.id)
    where old.id = any (linked_participant_ids);
  return null;
end;
$$;

create trigger participants_unlink_deleted
after delete on public.participants
for each row execute function public.unlink_deleted_participant();

revoke execute on function public.unlink_deleted_participant() from public, anon, authenticated;
