-- Las sedes que recorre una tarea del sistema por calendario (0026, 0029): solo centro_id y
-- sede_id, por páginas ordenadas por (centro_id, sede_id). Se llama antes de entrar a un contexto,
-- así que se otorga a app_usuario y no a app_sistema. Sin licencias por módulo todavía: recorre
-- todos los centros.
create function centros_sedes_para_tareas(
  p_despues_centro uuid,
  p_despues_sede uuid,
  p_limite integer
)
  returns table (centro_id uuid, sede_id uuid)
  language sql stable security definer
  set search_path = public, pg_temp
  as $$
    select s.centro_id, s.id
    from sedes s
    where p_despues_centro is null or (s.centro_id, s.id) > (p_despues_centro, p_despues_sede)
    order by s.centro_id, s.id
    limit least(greatest(p_limite, 1), 500)
  $$;

revoke execute on function centros_sedes_para_tareas(uuid, uuid, integer) from public;
grant execute on function centros_sedes_para_tareas(uuid, uuid, integer) to app_usuario;
