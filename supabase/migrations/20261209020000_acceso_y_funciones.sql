-- VirginAwards · acceso con invitación y funciones de la web (fases 3 a 9)

-- ---------------------------------------------------------------------------
-- Invitaciones: el admin genera un código de un solo uso y el miembro se
-- registra con su usuario, ese código y la contraseña que elija.
-- ---------------------------------------------------------------------------

create table public.participant_invites (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  -- Solo se guarda el hash: el código en claro lo ve el admin una vez
  code_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.participant_invites enable row level security;

create policy participant_invites_admin on public.participant_invites
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.participant_invites to authenticated;
grant all on public.participant_invites to service_role;

create function public.invite_code_hash(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex')
$$;

-- Código de 8 caracteres sin letras ni números que se confundan (0/O, 1/I)
create function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  v_code text := '';
  v_index integer;
begin
  -- Bytes aleatorios del UUID v4 (se evitan los de versión y variante)
  foreach v_index in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
    v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_bytes, v_index) % 32), 1);
  end loop;
  return v_code;
end;
$$;

create function public.admin_create_invite(p_participant_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede generar invitaciones' using errcode = '42501';
  end if;

  if not exists (select 1 from public.participants p where p.id = p_participant_id) then
    raise exception 'Participante no encontrado' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.participants p where p.id = p_participant_id and p.user_id is not null
  ) then
    raise exception 'Este participante ya tiene cuenta. Usa "Restablecer acceso".'
      using errcode = 'P0001', hint = 'already_linked';
  end if;

  v_code := public.generate_invite_code();

  insert into public.participant_invites (participant_id, code_hash)
  values (p_participant_id, public.invite_code_hash(v_code))
  on conflict (participant_id) do update
    set code_hash = excluded.code_hash, created_at = now();

  return v_code;
end;
$$;

-- Borra la cuenta del miembro (p. ej. si olvidó la contraseña) y genera una
-- invitación nueva para que vuelva a registrarse. Sus votos se conservan.
create function public.admin_reset_access(p_participant_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede restablecer accesos' using errcode = '42501';
  end if;

  select p.user_id into v_user_id from public.participants p where p.id = p_participant_id;

  if v_user_id = auth.uid() then
    raise exception 'No puedes restablecer tu propio acceso desde aquí'
      using errcode = 'P0001', hint = 'self_reset';
  end if;

  if v_user_id is not null then
    update public.participants set user_id = null where id = p_participant_id;
    delete from auth.users where id = v_user_id;
  end if;

  return public.admin_create_invite(p_participant_id);
end;
$$;

-- Elimina a un participante junto con su cuenta de acceso. Sus nominaciones,
-- votos y candidaturas como miembro se borran en cascada.
create function public.admin_delete_participant(p_participant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede eliminar participantes' using errcode = '42501';
  end if;

  select p.user_id into v_user_id from public.participants p where p.id = p_participant_id;

  if v_user_id = auth.uid() then
    raise exception 'No puedes eliminarte a ti mismo' using errcode = 'P0001', hint = 'self_delete';
  end if;

  delete from public.participants where id = p_participant_id;
  if v_user_id is not null then
    delete from auth.users where id = v_user_id;
  end if;
end;
$$;

-- Vincula cada cuenta nueva de Supabase Auth con su participante. Si el
-- usuario o el código no son válidos, el registro falla entero.
-- Las cuentas creadas con la clave secreta (seed) llevan
-- app_metadata.provisioned = true, que un registro normal no puede poner.
create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_code text := coalesce(new.raw_user_meta_data ->> 'invite_code', '');
  v_participant_id uuid;
begin
  if coalesce(new.raw_app_meta_data ->> 'provisioned', '') = 'true' then
    return new;
  end if;

  if new.email is distinct from v_username || '@virginawards.local' then
    raise exception 'Usuario o código de invitación no válidos' using errcode = 'P0001';
  end if;

  select p.id into v_participant_id
  from public.participants p
  join public.participant_invites i on i.participant_id = p.id
  where p.username = v_username
    and p.user_id is null
    and i.code_hash = public.invite_code_hash(v_code);

  if v_participant_id is null then
    raise exception 'Usuario o código de invitación no válidos' using errcode = 'P0001';
  end if;

  update public.participants set user_id = new.id where id = v_participant_id;
  delete from public.participant_invites where participant_id = v_participant_id;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Ediciones y fases
-- ---------------------------------------------------------------------------

create function public.admin_activate_edition(p_edition_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede activar ediciones' using errcode = '42501';
  end if;
  update public.editions set is_active = false where is_active and id <> p_edition_id;
  update public.editions set is_active = true where id = p_edition_id;
end;
$$;

-- Cambia la fase de la edición y lleva con ella a las categorías publicadas
-- (las que no son borrador). Las ya reveladas no se tocan salvo al cerrar.
create function public.admin_set_phase(p_edition_id uuid, p_phase public.edition_phase)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.category_status;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede cambiar la fase' using errcode = '42501';
  end if;

  update public.editions set phase = p_phase where id = p_edition_id;

  v_status := case p_phase
    when 'nominations' then 'nominations_open'
    when 'voting' then 'voting_open'
    when 'gala' then 'closed'
    when 'closed' then 'revealed'
    else null
  end::public.category_status;

  if v_status is null then
    return;
  end if;

  update public.categories c
  set status = v_status
  where c.edition_id = p_edition_id
    and c.status <> 'draft'
    and (c.status <> 'revealed' or p_phase = 'closed');
end;
$$;

-- ---------------------------------------------------------------------------
-- Nominaciones
-- ---------------------------------------------------------------------------

-- Los miembros también ven los nominados pendientes a los que han nominado
drop policy nominees_select on public.nominees;
create policy nominees_select on public.nominees
  for select to authenticated
  using (
    public.current_participant_id() is not null
    and exists (
      select 1 from public.categories c where c.id = nominees.category_id and c.status <> 'draft'
    )
    and (
      (status = 'approved' and merged_into_id is null)
      or created_by = public.current_participant_id()
      or exists (
        select 1 from public.nominations n
        where n.nominee_id = nominees.id and n.participant_id = public.current_participant_id()
      )
    )
  );

-- Propone un nominado: si ya existe (mismo nombre o misma persona) se suma la
-- nominación a ese; si no, se crea pendiente de moderación.
create function public.propose_nominee(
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
    insert into public.nominees (category_id, kind, name, participant_id, media_url)
    values (
      p_category_id,
      p_kind,
      v_name,
      case when p_kind = 'participant' then p_participant_id end,
      nullif(trim(coalesce(p_media_url, '')), '')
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

-- Fusiona un duplicado en otro nominado de la misma categoría: mueve sus
-- nominaciones y votos y lo marca como retirado.
create function public.admin_merge_nominees(p_source_id uuid, p_target_id uuid)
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
    set status = 'rejected', merged_into_id = v_target.id
    where id = v_source.id;

  perform set_config('virginawards.bypass_rules', 'off', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos de las funciones nuevas
-- ---------------------------------------------------------------------------

revoke execute on function
  public.invite_code_hash(text),
  public.generate_invite_code(),
  public.admin_create_invite(uuid),
  public.admin_reset_access(uuid),
  public.admin_delete_participant(uuid),
  public.handle_new_auth_user(),
  public.admin_activate_edition(uuid),
  public.admin_set_phase(uuid, public.edition_phase),
  public.propose_nominee(uuid, public.nominee_kind, text, uuid, text),
  public.admin_merge_nominees(uuid, uuid)
from public, anon;

grant execute on function
  public.admin_create_invite(uuid),
  public.admin_reset_access(uuid),
  public.admin_delete_participant(uuid),
  public.admin_activate_edition(uuid),
  public.admin_set_phase(uuid, public.edition_phase),
  public.propose_nominee(uuid, public.nominee_kind, text, uuid, text),
  public.admin_merge_nominees(uuid, uuid)
to authenticated;

grant execute on all functions in schema public to service_role;
