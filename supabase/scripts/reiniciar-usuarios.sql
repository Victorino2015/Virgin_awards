-- Borra TODOS los usuarios y participantes y crea el grupo nuevo con su código
-- de invitación. Ejecútalo entero en el SQL Editor de Supabase.
--
-- Ojo: al borrar a los participantes se borran también sus nominaciones, votos
-- y candidaturas como miembro. Las galas y categorías se conservan.
-- Cada uno se registra en /registro con su usuario y su código, y elige su contraseña.

begin;

delete from public.participants;
delete from auth.users;

with nuevos (orden, username, display_name, role) as (
  values
    (1, 'victor', 'Víctor', 'admin'),
    (2, 'jean', 'Jean', 'admin'),
    (3, 'david', 'David', 'member'),
    (4, 'sandra', 'Sandra', 'member'),
    (5, 'morata', 'Morata', 'member'),
    (6, 'martin', 'Martín', 'member'),
    (7, 'chechu', 'Chechu', 'member'),
    (8, 'emilio', 'Emilio', 'member'),
    (9, 'maria', 'María', 'member'),
    (10, 'meneses', 'Meneses', 'member'),
    (11, 'marlon', 'Marlon', 'member'),
    (12, 'compes', 'Compes', 'member'),
    (13, 'andre', 'Andre', 'member'),
    (14, 'samu', 'Samu', 'member'),
    (15, 'sanse', 'Sanse', 'member')
),
creados as (
  insert into public.participants (username, display_name, role)
  select username, display_name, role::public.participant_role from nuevos
  returning id, username, display_name, role
),
codigos as (
  select c.*, public.generate_invite_code() as codigo from creados c
),
invitaciones as (
  insert into public.participant_invites (participant_id, code_hash)
  select id, public.invite_code_hash(codigo) from codigos
)
select n.display_name as nombre, n.username as usuario, n.role as rol, c.codigo
from codigos c
join nuevos n using (username)
order by n.orden;

commit;
