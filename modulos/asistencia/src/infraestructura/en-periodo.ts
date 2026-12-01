// Lo que asistencia les da a los reportes, con la Transaccion de enContexto: RLS limita al centro
// y a las sedes visibles. Las fechas del período salen de agenda (por su index.ts).
import { fechasEnPeriodo } from "@app/agenda";
import type { Transaccion } from "@app/plataforma";
import { and, count, inArray, isNull } from "drizzle-orm";
import { asistencias, avisosDeAusencia, recuperaciones } from "./esquema.ts";

/** La asistencia de una sede en un período. */
export interface AsistenciaDeSede {
  sedeId: string;
  /** Fechas armadas y no canceladas. */
  fechas: number;
  canceladas: number;
  presentes: number;
  ausentes: number;
  /** Avisos de ausencia vigentes (sin anular). */
  avisos: number;
  /** Recuperaciones vigentes (sin anular) en fechas del período. */
  recuperaciones: number;
}

function vacio(sedeId: string): AsistenciaDeSede {
  return {
    sedeId,
    fechas: 0,
    canceladas: 0,
    presentes: 0,
    ausentes: 0,
    avisos: 0,
    recuperaciones: 0,
  };
}

/** Las marcas, avisos y recuperaciones vigentes de esas fechas, por sede: tres consultas. */
async function contar(tx: Transaccion, ids: string[]) {
  const [marcas, avisos, reservas] = await Promise.all([
    tx
      .select({ sedeId: asistencias.sedeId, estado: asistencias.estado, total: count() })
      .from(asistencias)
      .where(inArray(asistencias.ocurrenciaId, ids))
      .groupBy(asistencias.sedeId, asistencias.estado),
    tx
      .select({ sedeId: avisosDeAusencia.sedeId, total: count() })
      .from(avisosDeAusencia)
      .where(and(inArray(avisosDeAusencia.ocurrenciaId, ids), isNull(avisosDeAusencia.anuladoEn)))
      .groupBy(avisosDeAusencia.sedeId),
    tx
      .select({ sedeId: recuperaciones.sedeId, total: count() })
      .from(recuperaciones)
      .where(and(inArray(recuperaciones.ocurrenciaId, ids), isNull(recuperaciones.anuladaEn)))
      .groupBy(recuperaciones.sedeId),
  ]);
  return { marcas, avisos, reservas };
}

/**
 * Por cada sede pedida, en el orden pedido, lo que pasó en las fechas armadas entre dos días
 * (AAAA-MM-DD, inclusive, hasta 62). Una sede sin fechas, o que quien pregunta no ve, da ceros.
 * No controla permisos (los controla quien la llama).
 */
export async function asistenciaEnPeriodo(
  tx: Transaccion,
  filtro: { sedes: readonly string[]; desde: string; hasta: string },
): Promise<AsistenciaDeSede[]> {
  const fechas = await fechasEnPeriodo(tx, filtro);
  const porSede = new Map(filtro.sedes.map((sedeId) => [sedeId, vacio(sedeId)]));
  for (const fecha of fechas) {
    const total = porSede.get(fecha.sedeId);
    if (total === undefined) continue;
    if (fecha.cancelada) total.canceladas += 1;
    else total.fechas += 1;
  }
  if (fechas.length > 0) {
    sumar(
      porSede,
      await contar(
        tx,
        fechas.map((f) => f.id),
      ),
    );
  }
  return [...porSede.values()];
}

/** Suma a cada sede lo que se contó en sus fechas. */
function sumar(
  porSede: Map<string, AsistenciaDeSede>,
  { marcas, avisos, reservas }: Awaited<ReturnType<typeof contar>>,
): void {
  for (const fila of marcas) {
    const total = porSede.get(fila.sedeId);
    if (total === undefined) continue;
    if (fila.estado === "presente") total.presentes += fila.total;
    else total.ausentes += fila.total;
  }
  for (const fila of avisos) {
    const total = porSede.get(fila.sedeId);
    if (total !== undefined) total.avisos += fila.total;
  }
  for (const fila of reservas) {
    const total = porSede.get(fila.sedeId);
    if (total !== undefined) total.recuperaciones += fila.total;
  }
}
