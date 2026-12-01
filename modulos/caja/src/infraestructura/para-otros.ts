// Lo que caja les da a otros módulos (reportes), con la Transaccion de enContexto: RLS limita al
// centro y a las sedes visibles. Son lecturas: nadie escribe en las tablas de caja (regla 4).
import { obtenerCentro } from "@app/centros";
import { pesos, sumar, type Dinero } from "@app/nucleo";
import type { Transaccion } from "@app/plataforma";
import { and, count, gte, inArray, lt, sql, sum } from "drizzle-orm";
import { diaDeCaja, MEDIOS, type Medio } from "../dominio/cobro.ts";
import { pagos } from "./esquema.ts";

const ZONA_POR_DEFECTO = "America/Argentina/Buenos_Aires";

/** Lo cobrado en una sede en un período, sin los pagos anulados. */
export interface CobradoDeSede {
  sedeId: string;
  cobrado: Dinero;
  porMedio: Record<Medio, Dinero>;
  /** Pagos vigentes (sin anular). */
  pagos: number;
  /** Pagos del período que después se anularon. */
  anulados: number;
}

function vacio(sedeId: string): CobradoDeSede {
  const porMedio = Object.fromEntries(MEDIOS.map((m) => [m, pesos(0)])) as Record<Medio, Dinero>;
  return { sedeId, cobrado: pesos(0), porMedio, pagos: 0, anulados: 0 };
}

/**
 * Lo cobrado en cada sede pedida entre dos días (AAAA-MM-DD, inclusive, en la zona del centro),
 * en el orden pedido. Una sede sin pagos, o que quien pregunta no ve, da ceros. Una sola consulta
 * para todas las sedes (regla 8).
 */
export async function cobradoEnPeriodo(
  tx: Transaccion,
  { sedes, desde, hasta }: { sedes: readonly string[]; desde: string; hasta: string },
): Promise<CobradoDeSede[]> {
  if (sedes.length === 0) return [];
  const zona = (await obtenerCentro(tx))?.zonaHoraria ?? ZONA_POR_DEFECTO;
  const anulado = sql<boolean>`${pagos.anuladoEn} is not null`;
  const filas = await tx
    .select({
      sedeId: pagos.sedeId,
      medio: pagos.medio,
      anulado,
      monto: sum(pagos.monto).mapWith(Number),
      cantidad: count(),
    })
    .from(pagos)
    .where(
      and(
        inArray(pagos.sedeId, [...sedes]),
        gte(pagos.registradoEn, diaDeCaja(desde, zona).desde),
        lt(pagos.registradoEn, diaDeCaja(hasta, zona).hasta),
      ),
    )
    .groupBy(pagos.sedeId, pagos.medio, anulado);

  const porSede = new Map(sedes.map((sedeId) => [sedeId, vacio(sedeId)]));
  for (const fila of filas) {
    const total = porSede.get(fila.sedeId);
    if (total === undefined) continue;
    if (fila.anulado) {
      total.anulados += fila.cantidad;
      continue;
    }
    const monto = pesos(fila.monto);
    total.pagos += fila.cantidad;
    total.cobrado = sumar(total.cobrado, monto);
    total.porMedio[fila.medio] = sumar(total.porMedio[fila.medio], monto);
  }
  return [...porSede.values()];
}
