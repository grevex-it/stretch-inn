# 0026 — Actor de sistema para las tareas del worker

**Fecha:** 01/12/2026 · **Estado:** aceptada

## Contexto

El `ContextoCentro` solo admitía a un usuario del centro o a un operador de soporte (0008). Las
tareas programadas del worker no tienen a ninguno de los dos detrás. La primera es el aviso de
pago cuando el alumno usa la última clase de su abono (0020), que se manda por WAHA (0021). Sin un
actor propio, la tarea tendría que armar un contexto «a mano» o hacerse pasar por alguien, y las
dos cosas están prohibidas (regla 1 de `AGENTS.md`).

## Decisión

- **Actor `sistema`** en `@app/nucleo`: `{ tipo: "sistema", tarea }`, con el nombre de la tarea
  (`modulo.tarea`, por ejemplo `abonos.avisar-ultima-clase`).
- **Permisos declarados.** Cada tarea se declara con `declararTareaDeSistema(registro, { nombre,
permisos })`. Esa función falla al arrancar si el nombre está repetido o mal formado, o si un
  permiso no está en el catálogo (0007). El registro se crea una vez con
  `crearRegistroDeTareas(catalogo)`.
- **Un contexto por centro y por sede.** `contextoDeSistema(tarea, centroId, sedes)` da los
  permisos de la tarea solo en las sedes que recibe. No existe «todas las sedes»: las sedes se
  nombran una por una. Es la única forma de armar el contexto, porque `TareaDeSistema` solo la
  devuelve `declararTareaDeSistema`.
- **Los casos de uso aceptan al sistema solo a propósito.** `ContextoCentro` sigue siendo, por
  defecto, el de una persona. Un caso de uso que admite al sistema lo dice en su firma:
  `ContextoCentro<ActorCualquiera>`. Así, un contexto de sistema no llega por error a un caso de
  uso que no lo previó. Por ejemplo, la gestión de usuarios y roles de `identidad` sigue siendo
  solo para personas.
- **Mismo RLS, sin la plataforma.** `enContexto` (y `enContextoDeSistema`, de `@app/plataforma`)
  fija el centro y las sedes como para cualquier actor. Además, toma el rol `app_sistema` con
  `set local role`, que vence con la transacción. Ese rol lee y escribe los datos de los centros
  y la cola, pero no tiene uso del esquema `plataforma` (cuentas, sesiones y, cuando exista,
  soporte) ni de las funciones `security definer` del login. El sistema actúa dentro de un
  centro, nunca sobre la plataforma.
- **Auditoría.** `autoria(actor)` es lo que se guarda: tipo e id. Para el sistema, el id es el
  nombre de la tarea. `autorParaElCentro(actor)` es lo que ve el centro: el sistema y soporte
  figuran como «sistema» (0008).

## Centros y sedes a recorrer (propuesta, se resuelve en el PR del aviso)

Como `contextoDeSistema` no acepta «todas las sedes», el worker tiene que saber cuáles nombrar.

- **Tareas que nacen de un evento** (como el aviso de última clase): el evento lo publica el caso
  de uso de una persona, en su transacción y bajo RLS (outbox), con `centroId` y `sedeId`. El
  worker arma el contexto con esa única sede. No hace falta recorrer nada.
- **Tareas por calendario** (por ejemplo, un recordatorio diario de vencimientos): `centros`
  expone en su `index.ts` las sedes activas, paginadas por clave (`centro_id`, `sede_id`; regla
  8). Las lee con una función `security definer` de alcance mínimo, que devuelve solo esos dos
  ids de los centros activos y que tengan contratado el módulo de la tarea (`licencias`). Se
  otorga a `app_usuario` y no a `app_sistema`: se llama antes de entrar a un contexto.
- **Un trabajo por sede.** Una tarea planificadora recorre esas páginas y encola un trabajo por
  centro y sede, con clave de idempotencia `tarea + centro + sede + fecha` (regla 7). Cada trabajo
  corre con `contextoDeSistema(tarea, centro, [sede])`. Así, una falla en una sede se reintenta
  sola y no frena a las demás, y ningún trabajo ve más de una sede.

## Consecuencias

- Los módulos que guardan el autor (`caja`, `gastos`, `asistencia`) no cambian hasta que acepten
  al sistema. Cuando lo hagan, usan `autoria` y suman `'sistema'` a sus `CHECK` de
  `*_por_tipo` con una migración propia.
- Una tabla nueva del esquema `plataforma` queda fuera del alcance del sistema sin hacer nada:
  `app_sistema` no tiene uso del esquema. Si alguna vez una tarea necesita un dato de la
  plataforma, se le da una función de alcance mínimo y se discute aparte.
- El rol se cambia desde nuestro propio código: `app_sistema` frena errores, no a código hostil
  que corra dentro de la transacción (ese código podría volver al rol de la conexión).
- `contexto-de-sistema.test.ts` de `@app/plataforma` prueba el aislamiento por centro y sede, y
  que el sistema no toca ninguna tabla de `plataforma` ni ejecuta funciones `security definer`.
