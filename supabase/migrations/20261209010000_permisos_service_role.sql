-- VirginAwards · permisos explícitos
-- Los proyectos nuevos de Supabase no conceden permisos automáticos sobre las
-- tablas nuevas. service_role (scripts con la clave secreta, como el seed y la
-- futura gestión de cuentas) necesita acceso completo; authenticated ya lo
-- recibió en la migración inicial y aquí se repite por si acaso.

grant usage on schema public to authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
