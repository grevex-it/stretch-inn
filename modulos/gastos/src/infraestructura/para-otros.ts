// Lo que gastos les da a otros módulos (reportes), con la Transaccion de enContexto: RLS limita al
// centro y a las sedes visibles. Son lecturas: nadie escribe en las tablas de gastos (regla 4).
import { pesos, sumar, type Dinero } from "@app/nucleo";
import type { Transaccion } from "@app/plataforma";
import { and, count, gte, inArray, lte, sql, sum } from "drizzle-orm";
import { CATEGORIAS, type Categoria } from "../dominio/gasto.ts";
import { gastos } from "./esquema.ts";

/** Lo gastado en una sede en un período, sin los gastos anulados. */
export interface GastadoDeSede {
  sedeId: string;
  gastado: Dinero;
  porCategoria: Record<Categoria, Dinero>;
  /** Gastos vigentes (sin anular). */
  gastos: number;
  /** Gastos del período que después se anularon. */
  anulados: number;
}

function vacio(sedeId: string): GastadoDeSede {
  const porCategoria = Object.fromEntries(CATEGORIAS.map((c) => [c, pesos(0)])) as Record<
    Categoria,
    Dinero
  >;
  return { sedeId, gastado: pesos(0), porCategoria, gastos: 0, anulados: 0 };
}

/**
 * Lo gastado en cada sede pedida entre dos días (AAAA-MM-DD, inclusive: la fecha del gasto, que ya
 * está en la zona del centro), en el orden pedido. Una sede sin gastos, o que quien pregunta no ve,
 * da ceros. Una sola consulta para todas las sedes (regla 8).
 */
export async function gastadoEnPeriodo(
  tx: Transaccion,
  { sedes, desde, hasta }: { sedes: readonly string[]; desde: string; hasta: string },
): Promise<GastadoDeSede[]> {
  if (sedes.length === 0) return [];
  const anulado = sql<boolean>`${gastos.anuladoEn} is not null`;
  const filas = await tx
    .select({
      sedeId: gastos.sedeId,
      categoria: gastos.categoria,
      anulado,
      monto: sum(gastos.monto).mapWith(Number),
      cantidad: count(),
    })
    .from(gastos)
    .where(
      and(inArray(gastos.sedeId, [...sedes]), gte(gastos.fecha, desde), lte(gastos.fecha, hasta)),
    )
    .groupBy(gastos.sedeId, gastos.categoria, anulado);

  const porSede = new Map(sedes.map((sedeId) => [sedeId, vacio(sedeId)]));
  for (const fila of filas) {
    const total = porSede.get(fila.sedeId);
    if (total === undefined) continue;
    if (fila.anulado) {
      total.anulados += fila.cantidad;
      continue;
    }
    const monto = pesos(fila.monto);
    total.gastos += fila.cantidad;
    total.gastado = sumar(total.gastado, monto);
    total.porCategoria[fila.categoria] = sumar(total.porCategoria[fila.categoria], monto);
  }
  return [...porSede.values()];
}
