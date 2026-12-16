-- Cada miembro puede cambiar su propio nombre visible desde su perfil.
-- La tabla participants solo la edita el admin, así que se hace con una función
-- que toca únicamente el nombre de quien la llama (ni el usuario ni el rol).

create function public.update_my_display_name(p_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_participant_id();
  v_name text := trim(coalesce(p_display_name, ''));
begin
  if v_me is null then
    raise exception 'Tienes que entrar con tu usuario' using errcode = '42501';
  end if;
  if v_name = '' then
    raise exception 'Escribe un nombre' using errcode = 'P0001';
  end if;
  if length(v_name) > 40 then
    raise exception 'El nombre puede tener como mucho 40 caracteres' using errcode = 'P0001';
  end if;

  update public.participants set display_name = v_name where id = v_me;
end;
$$;

revoke execute on function public.update_my_display_name(text) from public, anon;
grant execute on function public.update_my_display_name(text) to authenticated, service_role;
