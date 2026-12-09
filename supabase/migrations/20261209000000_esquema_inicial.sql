-- VirginAwards · esquema inicial (fase 2)
-- Tablas de la sección 5 de la especificación, reglas de negocio con triggers
-- y políticas RLS. Toda la seguridad vive aquí: el frontend no es de fiar.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.edition_phase as enum ('setup', 'nominations', 'voting', 'gala', 'closed');

create type public.category_status as enum (
  'draft',             -- en preparación, solo la ve el admin
  'nominations_open',  -- se pueden proponer nominados
  'voting_open',       -- se puede votar
  'closed',            -- votación cerrada, resultados ocultos
  'revealed'           -- resultados visibles
);

create type public.participant_role as enum ('member', 'admin');

create type public.nominee_kind as enum ('participant', 'text', 'image', 'video');

create type public.nominee_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  year integer not null unique check (year between 2000 and 2100),
  name text not null check (length(trim(name)) > 0),
  phase public.edition_phase not null default 'setup',
  is_active boolean not null default false,
  -- Límite por defecto de nominaciones por persona y categoría (null = sin límite)
  nominations_per_category integer check (nominations_per_category > 0),
  nominations_open_at timestamptz,
  nominations_close_at timestamptz,
  voting_open_at timestamptz,
  voting_close_at timestamptz,
  gala_at timestamptz,
  created_at timestamptz not null default now()
);

-- Una sola edición activa a la vez
create unique index editions_single_active on public.editions (is_active) where is_active;

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9_.-]{1,31}$'),
  display_name text not null check (length(trim(display_name)) > 0),
  role public.participant_role not null default 'member',
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  position integer not null default 0,
  status public.category_status not null default 'draft',
  -- Tipos de nominado admitidos (p. ej. solo vídeo en "mejor vídeo del año")
  allowed_kinds public.nominee_kind[] not null
    default array['participant', 'text', 'image', 'video']::public.nominee_kind[]
    check (cardinality(allowed_kinds) > 0),
  -- Sobrescribe el límite de la edición para esta categoría
  nominations_limit integer check (nominations_limit > 0),
  created_at timestamptz not null default now(),
  unique (edition_id, slug)
);

create index categories_edition_position on public.categories (edition_id, position);

create table public.nominees (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  kind public.nominee_kind not null,
  name text not null check (length(trim(name)) > 0),
  -- Miembro del grupo nominado (obligatorio si kind = 'participant')
  participant_id uuid references public.participants (id) on delete cascade,
  -- Enlace a imagen o vídeo (YouTube/Vimeo). No se guardan archivos.
  media_url text check (media_url is null or media_url ~ '^https://'),
  status public.nominee_status not null default 'pending',
  -- Si se fusionó como duplicado, apunta al nominado que se conserva
  merged_into_id uuid references public.nominees (id) on delete set null,
  created_by uuid references public.participants (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Permite claves foráneas compuestas que garantizan la misma categoría
  unique (id, category_id),
  check ((kind = 'participant') = (participant_id is not null)),
  check (kind not in ('image', 'video') or media_url is not null),
  check (merged_into_id is null or merged_into_id <> id)
);

-- Nombre único por categoría sin distinguir mayúsculas ni espacios extremos
create unique index nominees_category_name on public.nominees (category_id, lower(trim(name)));
create unique index nominees_category_participant on public.nominees (category_id, participant_id)
  where participant_id is not null;

create table public.nominations (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  nominee_id uuid not null,
  created_at timestamptz not null default now(),
  unique (category_id, participant_id, nominee_id),
  foreign key (nominee_id, category_id) references public.nominees (id, category_id) on delete cascade
);

create index nominations_nominee on public.nominations (nominee_id);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  nominee_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un voto por categoría y persona, también si alguien pulsa dos veces
  unique (category_id, participant_id),
  foreign key (nominee_id, category_id) references public.nominees (id, category_id) on delete cascade
);

create index votes_nominee on public.votes (nominee_id);

-- ---------------------------------------------------------------------------
-- Funciones auxiliares de seguridad
-- ---------------------------------------------------------------------------

-- Participante de la sesión actual (null si no hay sesión o no está vinculado)
create function public.current_participant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.participants p where p.user_id = auth.uid()
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.participants p
    where p.user_id = auth.uid() and p.role = 'admin'
  )
$$;

-- Admin, service_role (scripts con la clave de servicio) o conexión directa a la
-- base de datos (editor SQL, migraciones). Ningún miembro normal cumple esto.
create function public.is_privileged()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or coalesce(current_setting('role', true), 'none') in ('none', 'postgres', 'service_role')
$$;

-- Permite saltarse las reglas de fase durante una importación (fase 10) o al
-- cargar datos históricos: requiere ser privilegiado y activar el ajuste en la
-- misma transacción con set_config('virginawards.bypass_rules', 'on', true).
create function public.bypass_rules()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(current_setting('virginawards.bypass_rules', true), '') = 'on'
    and public.is_privileged()
$$;

-- ---------------------------------------------------------------------------
-- Reglas de negocio (triggers)
-- ---------------------------------------------------------------------------

create function public.check_nomination()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.category_status;
  v_limit integer;
  v_count integer;
begin
  if public.bypass_rules() then
    return new;
  end if;

  select c.status, coalesce(c.nominations_limit, e.nominations_per_category)
    into v_status, v_limit
  from public.categories c
  join public.editions e on e.id = c.edition_id
  where c.id = new.category_id;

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

create trigger nominations_check
before insert on public.nominations
for each row execute function public.check_nomination();

create function public.check_vote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.category_status;
  v_nominee public.nominees%rowtype;
begin
  if tg_op = 'UPDATE' then
    if new.category_id <> old.category_id or new.participant_id <> old.participant_id then
      raise exception 'No se puede cambiar la categoría ni el votante de un voto'
        using errcode = 'P0001';
    end if;
    new.updated_at := now();
    new.created_at := old.created_at;
  end if;

  select * into v_nominee from public.nominees n where n.id = new.nominee_id;

  -- Nadie puede votarse a sí mismo, ni siquiera en una importación
  if v_nominee.participant_id = new.participant_id then
    raise exception 'No puedes votarte a ti mismo'
      using errcode = 'P0001', hint = 'self_vote';
  end if;

  if public.bypass_rules() then
    return new;
  end if;

  select c.status into v_status from public.categories c where c.id = new.category_id;

  if v_status is distinct from 'voting_open' then
    raise exception 'La votación de esta categoría no está abierta'
      using errcode = 'P0001', hint = 'voting_closed';
  end if;

  if v_nominee.status <> 'approved' or v_nominee.merged_into_id is not null then
    raise exception 'Ese nominado no está disponible para votar'
      using errcode = 'P0001', hint = 'nominee_unavailable';
  end if;

  return new;
end;
$$;

create trigger votes_check
before insert or update on public.votes
for each row execute function public.check_vote();

-- Borrar un voto solo mientras la votación está abierta (o el admin)
create function public.check_vote_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_privileged() then
    return old;
  end if;

  if (select c.status from public.categories c where c.id = old.category_id)
     is distinct from 'voting_open' then
    raise exception 'La votación de esta categoría ya está cerrada'
      using errcode = 'P0001', hint = 'voting_closed';
  end if;

  return old;
end;
$$;

create trigger votes_check_delete
before delete on public.votes
for each row execute function public.check_vote_delete();

-- Los nominados que propone un miembro entran como pendientes de moderación
create function public.prepare_nominee()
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

create trigger nominees_prepare
before insert or update on public.nominees
for each row execute function public.prepare_nominee();

-- ---------------------------------------------------------------------------
-- Participación sin revelar el voto (lista de pendientes de voto)
-- ---------------------------------------------------------------------------

create function public.get_vote_participation(p_edition_id uuid)
returns table (category_id uuid, participant_id uuid, voted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.category_id, v.participant_id, v.updated_at
  from public.votes v
  join public.categories c on c.id = v.category_id
  where c.edition_id = p_edition_id
    and auth.uid() is not null
    and public.current_participant_id() is not null
    and (c.status <> 'draft' or public.is_admin())
$$;

-- ---------------------------------------------------------------------------
-- Permisos y políticas RLS
-- ---------------------------------------------------------------------------

alter table public.editions enable row level security;
alter table public.participants enable row level security;
alter table public.categories enable row level security;
alter table public.nominees enable row level security;
alter table public.nominations enable row level security;
alter table public.votes enable row level security;

-- Los visitantes sin sesión no ven nada: todo requiere login
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.current_participant_id(),
  public.is_admin(),
  public.is_privileged(),
  public.bypass_rules(),
  public.get_vote_participation(uuid)
to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- editions: lectura para miembros, escritura solo admin
create policy editions_select on public.editions
  for select to authenticated
  using (public.current_participant_id() is not null);
create policy editions_admin on public.editions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- participants: los miembros ven la lista del grupo, solo el admin la gestiona
create policy participants_select on public.participants
  for select to authenticated
  using (public.current_participant_id() is not null);
create policy participants_admin on public.participants
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- categories: los borradores solo los ve el admin
create policy categories_select on public.categories
  for select to authenticated
  using (public.current_participant_id() is not null and status <> 'draft');
create policy categories_admin on public.categories
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- nominees: aprobados para todos, los propios pendientes para quien los propuso
create policy nominees_select on public.nominees
  for select to authenticated
  using (
    public.current_participant_id() is not null
    and (
      (status = 'approved' and merged_into_id is null)
      or created_by = public.current_participant_id()
    )
    and exists (
      select 1 from public.categories c where c.id = category_id and c.status <> 'draft'
    )
  );
create policy nominees_insert on public.nominees
  for insert to authenticated
  with check (public.current_participant_id() is not null);
create policy nominees_admin on public.nominees
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- nominations: las propias siempre; las de todos tras la revelación
create policy nominations_select on public.nominations
  for select to authenticated
  using (
    participant_id = public.current_participant_id()
    or (
      public.current_participant_id() is not null
      and exists (
        select 1 from public.categories c where c.id = category_id and c.status = 'revealed'
      )
    )
  );
create policy nominations_insert on public.nominations
  for insert to authenticated
  with check (participant_id = public.current_participant_id());
create policy nominations_delete on public.nominations
  for delete to authenticated
  using (
    participant_id = public.current_participant_id()
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.status = 'nominations_open'
    )
  );
create policy nominations_admin on public.nominations
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- votes: el propio siempre; los de todos solo tras la revelación
create policy votes_select on public.votes
  for select to authenticated
  using (
    participant_id = public.current_participant_id()
    or (
      public.current_participant_id() is not null
      and exists (
        select 1 from public.categories c where c.id = category_id and c.status = 'revealed'
      )
    )
  );
create policy votes_insert on public.votes
  for insert to authenticated
  with check (participant_id = public.current_participant_id());
create policy votes_update on public.votes
  for update to authenticated
  using (participant_id = public.current_participant_id())
  with check (participant_id = public.current_participant_id());
create policy votes_delete on public.votes
  for delete to authenticated
  using (participant_id = public.current_participant_id());
create policy votes_admin on public.votes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
