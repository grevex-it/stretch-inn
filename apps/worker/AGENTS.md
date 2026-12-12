# Worker

El proceso que procesa la cola (pg-boss, sobre el mismo Postgres; ver
`docs/decisiones/0003-hexagonal-por-niveles.md` y `0013`). La API solo publica en la cola, dentro
de la transacción del cambio (outbox); el worker toma los trabajos y los procesa.

## Estructura

- `src/worker.ts`: punto de entrada. Conecta la base y la cola con `DATABASE_URL` (no arranca con
  un rol que saltee RLS), registra las tareas y se detiene ordenado con SIGTERM (Railway).
- `src/tareas.ts`: `registrarTareas(cola, logger, base, { ahora? })` declara cada cola, su
  manejador y las tareas programadas.
- `src/renovacion.ts`: la renovación diaria de los abonos (0029).

## Tareas

- `caja.pago-registrado` (`PagoRegistrado` de `@app/caja`): hoy solo deja constancia en el log
  con el pago. Mensajería (aviso al alumno) y reportes se suman acá cuando existan.
- `abonos.planificar-renovacion`: programada todos los días a las 4 (hora de Argentina). Recorre
  las sedes de todos los centros (`sedesParaTareas`, de a 200) y encola un `abonos.renovar-sede`
  por sede con la clave `abonos.renovar + centro + sede + día`: planificar dos veces el mismo día
  no duplica.
- `abonos.renovar-sede`: corre `renovarAbonosTerminados` como el actor de sistema
  `abonos.renovar`, con `abonos.asignar` solo en esa sede (0026), de a páginas de alumnos.
- `abonos.abono-renovado` (`AbonoRenovado` de `@app/abonos`): hoy solo queda en el log. El aviso
  de pago por WhatsApp se suma acá cuando exista mensajería (0021).

## Reglas

- **Todo manejador se puede ejecutar dos veces sin efecto doble** (regla 7): pg-boss reintenta lo
  que falla (5 veces, con espera creciente) y después lo deja en la cola `fallidos`.
- Un evento mal formado tira error: se reintenta y termina en `fallidos`, no se pierde.
- Las tareas usan los módulos por su `index.ts`, como la API. Si una tarea necesita la base de un
  centro, corre con `enContexto` y un contexto que diga quién la pide; nunca se consulta sin él
  (regla 1).

## Desarrollo

    pnpm --filter @app/worker dev     # con la base levantada y migrada (ver db/AGENTS.md)

`pnpm dev` (turbo) lo levanta junto con la API y el panel.

## Tests

Vitest contra Postgres real (`globalSetup: ["@app/db/pruebas"]`): se publica un evento y se
espera a que el manejador lo procese. Los archivos corren de a uno: cada uno levanta su propio
worker sobre las mismas colas.

## Pendientes

- Latido del worker y alerta si deja de procesar (0015, 0016).
