-- Las categorías siguen siempre la fase de su gala, también las creadas en
-- preparación (borradores): antes se quedaban ocultas al cambiar de fase.

create or replace function public.admin_set_phase(p_edition_id uuid, p_phase public.edition_phase)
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

  -- Las ya reveladas en la gala no se tocan, salvo al cerrarla
  update public.categories c
  set status = v_status
  where c.edition_id = p_edition_id
    and (c.status <> 'revealed' or p_phase = 'closed');
end;
$$;

-- Arregla las galas que ya pasaron de fase con borradores dentro
update public.categories c
set status = case e.phase
    when 'nominations' then 'nominations_open'
    when 'voting' then 'voting_open'
    when 'gala' then 'closed'
    when 'closed' then 'revealed'
  end::public.category_status
from public.editions e
where e.id = c.edition_id
  and c.status = 'draft'
  and e.phase <> 'setup';
