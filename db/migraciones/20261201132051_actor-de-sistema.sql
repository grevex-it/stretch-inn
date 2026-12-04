-- Rol de las tareas del sistema (ver docs/decisiones/0026). enContexto lo toma con
-- `set local role app_sistema` cuando el actor es el sistema: vence con la transacción.
-- Ve y escribe los datos de los centros con el mismo RLS que cualquier actor, y nada de la
-- plataforma: sin uso del esquema plataforma (cuentas, sesiones, soporte) ni de las funciones
-- security definer del login, que están otorgadas solo a app_usuario.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_sistema') then
    create role app_sistema nologin;
  end if;
end
$$;
alter role app_sistema nologin nosuperuser nobypassrls nocreatedb nocreaterole;

-- app_usuario puede tomar el rol. Lo que hereda es un subconjunto de lo que ya tiene.
grant app_sistema to app_usuario;

-- Los datos de los centros, como app_usuario: los de hoy y los de las tablas que se sumen.
grant usage on schema public to app_sistema;
grant select, insert, update, delete on all tables in schema public to app_sistema;
grant usage, select on all sequences in schema public to app_sistema;
alter default privileges in schema public
  grant select, insert, update, delete on tables to app_sistema;
alter default privileges in schema public
  grant usage, select on sequences to app_sistema;
