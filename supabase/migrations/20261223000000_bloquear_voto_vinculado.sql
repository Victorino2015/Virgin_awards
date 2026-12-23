-- Tampoco se puede votar a un nominado vinculado con uno mismo. Los votos ya
-- emitidos se conservan: la regla solo se aplica al votar o cambiar el voto.
create or replace function public.check_vote()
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

  -- Si gana, el premio cuenta para sus miembros vinculados: también es autovoto.
  -- Va tras bypass_rules para que fusionar o importar no falle por votos ya emitidos.
  if new.participant_id = any (v_nominee.linked_participant_ids) then
    raise exception 'No puedes votar a un nominado vinculado contigo'
      using errcode = 'P0001', hint = 'self_vote';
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
