-- Al quitar una nominación, si el nominado se queda sin ninguna se elimina del
-- todo, para que el admin no vea propuestas hechas por error.

-- Igual que antes, pero guarda siempre quién lo propuso, también si es el admin.
-- Así created_by vacío significa «añadido a mano desde la moderación».
create or replace function public.propose_nominee(
  p_category_id uuid,
  p_kind public.nominee_kind,
  p_name text,
  p_participant_id uuid default null,
  p_media_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_participant_id();
  v_name text := trim(coalesce(p_name, ''));
  v_nominee public.nominees%rowtype;
begin
  if v_me is null then
    raise exception 'Tienes que entrar con tu usuario' using errcode = '42501';
  end if;

  if p_kind = 'participant' then
    select p.display_name into v_name from public.participants p where p.id = p_participant_id;
    if v_name is null then
      raise exception 'Ese miembro no existe' using errcode = 'P0001';
    end if;
  elsif v_name = '' then
    raise exception 'Escribe un nombre para el nominado' using errcode = 'P0001';
  end if;

  select * into v_nominee
  from public.nominees n
  where n.category_id = p_category_id
    and (
      lower(trim(n.name)) = lower(v_name)
      or (p_kind = 'participant' and n.participant_id = p_participant_id)
    )
  limit 1;

  -- Si era un duplicado fusionado, se usa el nominado que se conservó
  while v_nominee.merged_into_id is not null loop
    select * into v_nominee from public.nominees n where n.id = v_nominee.merged_into_id;
  end loop;

  if v_nominee.id is not null and v_nominee.status = 'rejected' then
    raise exception 'Ese nominado fue retirado por el admin'
      using errcode = 'P0001', hint = 'nominee_unavailable';
  end if;

  if v_nominee.id is null then
    insert into public.nominees (category_id, kind, name, participant_id, media_url, created_by)
    values (
      p_category_id,
      p_kind,
      v_name,
      case when p_kind = 'participant' then p_participant_id end,
      nullif(trim(coalesce(p_media_url, '')), ''),
      v_me
    )
    returning * into v_nominee;
  end if;

  if exists (
    select 1 from public.nominations n
    where n.nominee_id = v_nominee.id and n.participant_id = v_me
  ) then
    raise exception 'Ya has nominado a "%" en esta categoría', v_nominee.name
      using errcode = 'P0001', hint = 'already_nominated';
  end if;

  insert into public.nominations (category_id, participant_id, nominee_id)
  values (p_category_id, v_me, v_nominee.id);

  return v_nominee.id;
end;
$$;

-- Quita una nominación propia. Se conservan, aunque se queden a cero, los
-- nominados que el admin añadió a mano, los retirados (para que no se puedan
-- volver a proponer) y los que ya tienen votos.
-- Devuelve los media_url de lo eliminado, para que la web borre sus fotos.
create function public.withdraw_nomination(p_nomination_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_participant_id();
  v_nomination public.nominations%rowtype;
  v_nominee public.nominees%rowtype;
  v_media text[];
begin
  if v_me is null then
    raise exception 'Tienes que entrar con tu usuario' using errcode = '42501';
  end if;

  select * into v_nomination
  from public.nominations n
  where n.id = p_nomination_id and n.participant_id = v_me;
  -- Ya no existe (p. ej. doble clic) o no es suya: no hay nada que quitar
  if not found then
    return '{}';
  end if;

  if (select c.status from public.categories c where c.id = v_nomination.category_id)
     is distinct from 'nominations_open' then
    raise exception 'Las nominaciones de esta categoría no están abiertas'
      using errcode = 'P0001', hint = 'nominations_closed';
  end if;

  -- Bloquea el nominado por si otro miembro se suma o se quita a la vez
  select * into v_nominee
  from public.nominees n where n.id = v_nomination.nominee_id for update;

  delete from public.nominations n where n.id = v_nomination.id;

  if v_nominee.status = 'rejected'
     or (v_nominee.status = 'approved' and v_nominee.created_by is null)
     or exists (select 1 from public.nominations n where n.nominee_id = v_nominee.id)
     or exists (select 1 from public.votes v where v.nominee_id = v_nominee.id) then
    return '{}';
  end if;

  -- También los duplicados que se fusionaron en él: sin él no se verían, pero
  -- impedirían volver a proponer ese nombre
  with recursive doomed as (
    select v_nominee.id as id
    union
    select n.id from public.nominees n join doomed d on n.merged_into_id = d.id
  ), deleted as (
    delete from public.nominees n using doomed d where n.id = d.id returning n.media_url
  )
  select coalesce(array_agg(media_url) filter (where media_url is not null), '{}')
  into v_media from deleted;

  return v_media;
end;
$$;

revoke execute on function public.withdraw_nomination(uuid) from public, anon;
grant execute on function public.withdraw_nomination(uuid) to authenticated, service_role;
