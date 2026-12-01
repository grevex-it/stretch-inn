// Lo que personas les da a otros módulos (reportes), con la Transaccion de enContexto: RLS limita
// al centro. Son lecturas: nadie escribe en las tablas de personas (regla 4).
import { obtenerCentro } from "@app/centros";
import type { Transaccion } from "@app/plataforma";
import { sql } from "drizzle-orm";
import { alumnos } from "./esquema.ts";

const ZONA_POR_DEFECTO = "America/Argentina/Buenos_Aires";

/** Los movimientos de alumnos del centro en un período. */
export interface AlumnosDelPeriodo {
  altas: number;
  bajas: number;
  /** Los que estaban activos al terminar el último día del período. */
  activos: number;
}

/**
 * Altas, bajas y activos al cierre entre dos días (AAAA-MM-DD, inclusive, en la zona del centro).
 * El alta es la fecha de inicio (la «primera clase», 0019) o, si no la tiene, el día en que se
 * cargó. La baja es el día de `baja_en`. Una reactivación borra la baja: ese alumno cuenta como
 * activo todo el tiempo. Una sola consulta.
 */
export async function alumnosEnPeriodo(
  tx: Transaccion,
  { desde, hasta }: { desde: string; hasta: string },
): Promise<AlumnosDelPeriodo> {
  const zona = (await obtenerCentro(tx))?.zonaHoraria ?? ZONA_POR_DEFECTO;
  const alta = sql`coalesce(${alumnos.fechaDeInicio}, (${alumnos.creadoEn} at time zone ${zona})::date)`;
  const baja = sql`(${alumnos.bajaEn} at time zone ${zona})::date`;
  const [fila] = await tx
    .select({
      altas: sql<number>`count(*) filter (where ${alta} between ${desde} and ${hasta})`.mapWith(
        Number,
      ),
      bajas: sql<number>`count(*) filter (where ${baja} between ${desde} and ${hasta})`.mapWith(
        Number,
      ),
      activos: sql<number>`count(*) filter (where ${alta} <= ${hasta}
        and (${alumnos.bajaEn} is null or ${baja} > ${hasta}))`.mapWith(Number),
    })
    .from(alumnos);
  return { altas: fila?.altas ?? 0, bajas: fila?.bajas ?? 0, activos: fila?.activos ?? 0 };
}
