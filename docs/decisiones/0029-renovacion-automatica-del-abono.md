# 0029 — Renovación automática del abono

**Fecha:** 12/12/2026 · **Estado:** aceptada · Ajusta a 0020 y cierra la propuesta de 0026.

## Contexto

0020 dice que la renovación y el aviso de pago se disparan cuando el alumno gasta la última clase
del abono, y que el abono nuevo empieza en la primera clase a la que el alumno viene después.
Pero la clase se gasta sola, por calendario (venga o falte), y no se toma lista: nadie hace nada
en ese momento que pueda disparar un evento. Además, «esperar a que vuelva» deja la deuda sin
aparecer y depende de que alguien marque que vino.

## Decisión

- **El día después de la última clase, el sistema renueva el abono**: genera la cuota siguiente,
  impaga, con el mismo plan y el precio de la sede de ese día, desde el día siguiente a la última
  clase. El alumno pasa a «debe» (`cuotasImpagas`). Decidido por Ramiro el 12/12/2026.
- **Solo se renueva** si el alumno sigue activo, el plan sigue activo y el abono tiene todas sus
  fechas en el horario fijo (quien no tiene horario fijo, como la clase suelta, no se renueva
  solo).
- **La baja de quien dejó de venir la decide el equipo**: da de baja al alumno, o anula la cuota
  generada si no corresponde. El sistema no adivina.
- **Tarea por calendario, no por evento** (0026): todos los días a las 4 de la mañana (hora de
  Argentina) una tarea planificadora recorre las sedes de todos los centros y encola un trabajo
  por sede (`abonos.renovar-sede`), con clave `tarea + centro + sede + día`. Cada trabajo corre
  como el actor de sistema `abonos.renovar`, con `abonos.asignar` solo en esa sede, y renueva de
  a páginas de alumnos.
- **Idempotente** (regla 7): un abono que ya tiene el siguiente no se vuelve a renovar; el
  bloqueo por alumno y el índice único `(alumno, desde)` son las barreras.
- **Evento `abonos.abono-renovado`** en la misma transacción (outbox). Hoy el worker solo lo
  deja en el log. Cuando exista `mensajeria` (WAHA, 0021), el aviso de pago se engancha ahí.

## Consecuencias

- `centros` expone `sedesParaTareas`: una función `security definer` que devuelve solo
  `centro_id` y `sede_id`, por páginas, otorgada a `app_usuario` y no a `app_sistema`. Como
  todavía no hay licencias por módulo, recorre todos los centros.
- `abonos` acepta al sistema solo en `renovarAbonosTerminados` (`ContextoCentro<ActorCualquiera>`).
- El worker se conecta también a la base (antes solo a la cola).
- Por ahora pide las fechas del horario fijo alumno por alumno. Alcanza para el tamaño de hoy
  (pocos cientos de alumnos por sede, una vez por día); si crece, se cambia por una consulta de
  `agenda` para muchos alumnos a la vez.
