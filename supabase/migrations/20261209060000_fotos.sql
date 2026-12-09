-- Fotos subidas por el grupo: almacén privado que solo ven los miembros.
-- El nominado guarda "storage:<carpeta del autor>/<archivo>" en media_url.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nominee-photos', 'nominee-photos', false, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

alter table public.nominees drop constraint nominees_media_url_check;
alter table public.nominees add constraint nominees_media_url_check check (
  media_url is null
  or media_url ~ '^https://'
  or media_url ~ '^storage:[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
);

-- Ver: cualquier miembro con sesión
create policy nominee_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'nominee-photos' and public.current_participant_id() is not null);

-- Subir: cada miembro solo en su carpeta (su id de participante)
create policy nominee_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'nominee-photos'
    and (storage.foldername(name))[1] = public.current_participant_id()::text
  );

-- Borrar: el autor o el admin
create policy nominee_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'nominee-photos'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = public.current_participant_id()::text
    )
  );
