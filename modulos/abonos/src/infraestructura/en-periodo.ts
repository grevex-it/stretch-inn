// Lo que abonos les da a los reportes, con la Transaccion de enContexto: RLS limita al centro y a
// las sedes visibles. Son lecturas: nadie escribe en las tablas de abonos desde acá.
import { obtenerCentro } from "@app/centros";
import { pesos, type Dinero } from "@app/nucleo";
import type { Transaccion } from "@app/plataforma";
import { and, inArray, isNull, lte, sql } from "drizzle-orm";
import { cuotas } from "./esquema.ts";

const ZONA_POR_DEFECTO = "America/Argentina/Buenos_Aires";

/** Las cuotas de una sede en un período. Sin las anuladas. */
export interface CuotasDeSede {
  sedeId: string;
  /** Cuotas que empiezan en el período, y lo que suman. */
  generadas: number;
  generado: Dinero;
  /** Cuotas que empezaron hasta el cierre y no estaban pagas al terminar ese día. */
  impagas: number;
  adeudado: Dinero;
  alumnosConDeuda: number;
}

function vacio(sedeId: string): CuotasDeSede {
  return {
    sedeId,
    generadas: 0,
    generado: pesos(0),
    impagas: 0,
    adeudado: pesos(0),
    alumnosConDeuda: 0,
  };
}

const entero = (consulta: ReturnType<typeof sql>) => sql<number>`${consulta}`.mapWith(Number);

/**
 * Por cada sede pedida, en el orden pedido, entre dos días (AAAA-MM-DD, inclusive, en la zona del
 * centro): las cuotas que empiezan en el período y las impagas al cierre (las que empezaron hasta
 * el último día y no se pagaron hasta el final de ese día, aunque se hayan pagado después). Sin
 * las anuladas. Una sola consulta; una sede sin cuotas, o que no se ve, da ceros.
 */
export async function cuotasEnPeriodo(
  tx: Transaccion,
  { sedes, desde, hasta }: { sedes: readonly string[]; desde: string; hasta: string },
): Promise<CuotasDeSede[]> {
  if (sedes.length === 0) return [];
  const zona = (await obtenerCentro(tx))?.zonaHoraria ?? ZONA_POR_DEFECTO;
  const generada = sql`${cuotas.desde} >= ${desde}`;
  const impaga = sql`(${cuotas.pagadaEn} is null
    or (${cuotas.pagadaEn} at time zone ${zona})::date > ${hasta})`;
  const filas = await tx
    .select({
      sedeId: cuotas.sedeId,
      generadas: entero(sql`count(*) filter (where ${generada})`),
      generado: entero(sql`coalesce(sum(${cuotas.monto}) filter (where ${generada}), 0)`),
      impagas: entero(sql`count(*) filter (where ${impaga})`),
      adeudado: entero(sql`coalesce(sum(${cuotas.monto}) filter (where ${impaga}), 0)`),
      alumnosConDeuda: entero(sql`count(distinct ${cuotas.alumnoId}) filter (where ${impaga})`),
    })
    .from(cuotas)
    .where(
      and(inArray(cuotas.sedeId, [...sedes]), lte(cuotas.desde, hasta), isNull(cuotas.anuladaEn)),
    )
    .groupBy(cuotas.sedeId);

  const porSede = new Map(sedes.map((sedeId) => [sedeId, vacio(sedeId)]));
  for (const fila of filas) {
    if (!porSede.has(fila.sedeId)) continue;
    porSede.set(fila.sedeId, {
      ...fila,
      generado: pesos(fila.generado),
      adeudado: pesos(fila.adeudado),
    });
  }
  return [...porSede.values()];
}
