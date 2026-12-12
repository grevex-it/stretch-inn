// La renovación diaria de los abonos (0029). Una tarea planificadora corre todos los días a las 4
// (hora de Argentina) y encola un trabajo por sede; cada trabajo renueva los abonos terminados de
// su sede como el actor de sistema `abonos.renovar`, con `abonos.asignar` solo en esa sede (0026).
import { PERMISOS_ABONOS, type Abonos } from "@app/abonos";
import { sedesParaTareas, type SedeParaTarea } from "@app/centros";
import { contextoDeSistema, crearRegistroDeTareas, declararTareaDeSistema, id } from "@app/nucleo";
import { encolar, type Base, type Cola, type Logger } from "@app/plataforma";

export const COLA_PLANIFICAR_RENOVACION = "abonos.planificar-renovacion";
export const COLA_RENOVAR_SEDE = "abonos.renovar-sede";
export const HORARIO_DE_RENOVACION = "0 4 * * *";
export const ZONA_DE_RENOVACION = "America/Argentina/Buenos_Aires";

const SEDES_POR_PAGINA = 200;

const TAREA_RENOVAR = declararTareaDeSistema(
  crearRegistroDeTareas(PERMISOS_ABONOS.permisos.map((p) => p.permiso)),
  { nombre: "abonos.renovar", permisos: ["abonos.asignar"] },
);

/** El día local de la renovación, para la clave de idempotencia de cada sede. */
function diaDe(instante: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_DE_RENOVACION,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante);
}

/**
 * Encola un trabajo por sede de todos los centros. Con la clave `tarea + centro + sede + día`,
 * planificar dos veces el mismo día encola una sola vez por sede (regla 7).
 */
export async function planificarRenovacion(base: Base, cola: Cola, ahora: Date): Promise<number> {
  const dia = diaDe(ahora);
  let despues: SedeParaTarea | undefined;
  let encoladas = 0;
  for (;;) {
    const pagina = await sedesParaTareas(base, { despues, limite: SEDES_POR_PAGINA });
    for (const { centroId, sedeId } of pagina) {
      await encolar(
        cola,
        COLA_RENOVAR_SEDE,
        { centroId, sedeId },
        { claveIdempotencia: `${TAREA_RENOVAR.nombre}|${centroId}|${sedeId}|${dia}` },
      );
    }
    encoladas += pagina.length;
    if (pagina.length < SEDES_POR_PAGINA) return encoladas;
    despues = pagina.at(-1);
  }
}

/** Lo mínimo que tiene que traer el trabajo; si no, falla y se reintenta. */
function sedeDelTrabajo(datos: unknown): { centroId: string; sedeId: string } {
  const { centroId, sedeId } = (datos ?? {}) as Record<string, unknown>;
  if (typeof centroId !== "string" || typeof sedeId !== "string") {
    throw new Error("abonos.renovar-sede mal formado: faltan centroId o sedeId.");
  }
  return { centroId, sedeId };
}

/** Renueva los abonos terminados de una sede, de a páginas de alumnos. Falla entera si falla una. */
export async function renovarSede(abonos: Abonos, logger: Logger, datos: unknown): Promise<void> {
  const { centroId, sedeId } = sedeDelTrabajo(datos);
  const sistema = contextoDeSistema(TAREA_RENOVAR, id<"Centro">(centroId), [id<"Sede">(sedeId)]);
  let despues: string | undefined;
  let renovadas = 0;
  for (;;) {
    const vuelta = await abonos.renovarAbonosTerminados(sistema, {
      sedeId,
      ...(despues === undefined ? {} : { despues }),
    });
    if (!vuelta.ok) throw new Error(`No se pudo renovar: ${vuelta.error.mensaje}`);
    renovadas += vuelta.valor.renovadas.length;
    if (vuelta.valor.siguiente === null) break;
    despues = vuelta.valor.siguiente;
  }
  logger.info({ tarea: TAREA_RENOVAR.nombre, centroId, sedeId, renovadas }, "Abonos renovados.");
}
