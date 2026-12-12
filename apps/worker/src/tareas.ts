// Las tareas que procesa el worker. Cada manejador se puede ejecutar dos veces sin efecto doble
// (regla 7): pg-boss reintenta lo que falla y, agotados los reintentos, lo deja en fallidos.
import { crearAbonos, EVENTO_ABONO_RENOVADO } from "@app/abonos";
import { EVENTO_PAGO_REGISTRADO } from "@app/caja";
import {
  declararTarea,
  programar,
  trabajar,
  type Base,
  type Cola,
  type Logger,
} from "@app/plataforma";
import {
  COLA_PLANIFICAR_RENOVACION,
  COLA_RENOVAR_SEDE,
  HORARIO_DE_RENOVACION,
  planificarRenovacion,
  renovarSede,
  ZONA_DE_RENOVACION,
} from "./renovacion.ts";

/** Lo mínimo que tiene que traer el evento para procesarlo; si no, falla y se reintenta. */
function datosDelPago(datos: unknown): { pagoId: string; monto: number } & Record<string, unknown> {
  if (typeof datos !== "object" || datos === null) throw new Error("PagoRegistrado sin datos.");
  const { pagoId, monto } = datos as Record<string, unknown>;
  if (typeof pagoId !== "string" || typeof monto !== "number") {
    throw new Error("PagoRegistrado mal formado: faltan pagoId o monto.");
  }
  return { ...(datos as Record<string, unknown>), pagoId, monto };
}

/** Lo mínimo del evento de renovación; si no, falla y se reintenta. */
function datosDeLaRenovacion(datos: unknown): { cuotaId: string } & Record<string, unknown> {
  const { cuotaId } = (datos ?? {}) as Record<string, unknown>;
  if (typeof cuotaId !== "string") throw new Error("AbonoRenovado mal formado: falta cuotaId.");
  return { ...(datos as Record<string, unknown>), cuotaId };
}

export interface OpcionesTareas {
  /** Reloj; en los tests se fija a mano. */
  ahora?: () => Date;
}

/**
 * Declara las colas y empieza a procesarlas. PagoRegistrado y AbonoRenovado hoy solo quedan en el
 * log (es idempotente): el aviso de pago por WhatsApp se suma acá cuando exista mensajería.
 */
export async function registrarTareas(
  cola: Cola,
  logger: Logger,
  base: Base,
  { ahora = () => new Date() }: OpcionesTareas = {},
): Promise<void> {
  const abonos = crearAbonos(base, { ahora, cola });
  for (const nombre of [
    EVENTO_PAGO_REGISTRADO,
    EVENTO_ABONO_RENOVADO,
    COLA_PLANIFICAR_RENOVACION,
    COLA_RENOVAR_SEDE,
  ]) {
    await declararTarea(cola, nombre);
  }
  await trabajar(cola, EVENTO_PAGO_REGISTRADO, (datos) => {
    logger.info({ evento: EVENTO_PAGO_REGISTRADO, ...datosDelPago(datos) }, "Pago registrado.");
    return Promise.resolve();
  });
  await trabajar(cola, EVENTO_ABONO_RENOVADO, (datos) => {
    const renovacion = datosDeLaRenovacion(datos);
    logger.info({ evento: EVENTO_ABONO_RENOVADO, ...renovacion }, "Abono renovado.");
    return Promise.resolve();
  });
  await trabajar(cola, COLA_PLANIFICAR_RENOVACION, async () => {
    const sedes = await planificarRenovacion(base, cola, ahora());
    logger.info({ tarea: COLA_PLANIFICAR_RENOVACION, sedes }, "Renovación repartida por sede.");
  });
  await trabajar(cola, COLA_RENOVAR_SEDE, (datos) => renovarSede(abonos, logger, datos));
  await programar(cola, COLA_PLANIFICAR_RENOVACION, HORARIO_DE_RENOVACION, {
    zonaHoraria: ZONA_DE_RENOVACION,
  });
}
