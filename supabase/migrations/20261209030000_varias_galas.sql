-- Varias galas a la vez, sin fechas: el admin pasa de fase cuando quiere.
-- Las estadísticas de participación solo las ven los miembros al cerrar la gala.

drop function public.admin_activate_edition(uuid);
drop index public.editions_single_active;

alter table public.editions
  drop column is_active,
  drop column year,
  drop column nominations_open_at,
  drop column nominations_close_at,
  drop column voting_open_at,
  drop column voting_close_at,
  drop column gala_at;

-- Una gala nueva empieza directamente en nominaciones
alter table public.editions alter column phase set default 'nominations';

-- Quién ha votado: el admin siempre; los miembros solo cuando la gala está cerrada
create or replace function public.get_vote_participation(p_edition_id uuid)
returns table (category_id uuid, participant_id uuid, voted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.category_id, v.participant_id, v.updated_at
  from public.votes v
  join public.categories c on c.id = v.category_id
  join public.editions e on e.id = c.edition_id
  where c.edition_id = p_edition_id
    and auth.uid() is not null
    and public.current_participant_id() is not null
    and (
      public.is_admin()
      or (e.phase = 'closed' and c.status <> 'draft')
    )
$$;
