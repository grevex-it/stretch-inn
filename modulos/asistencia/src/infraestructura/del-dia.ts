// Quién falta y quién recupera en un día de una sede. Las fechas salen de agenda y los nombres de
// personas, por su API pública (regla 4): cuatro consultas, sin importar cuántos sean.
import { fechasEnPeriodo } from "@app/agenda";
import { obtenerAlumnos } from "@app/personas";
import type { Transaccion } from "@app/plataforma";
import { and, count, inArray, isNull, sql, type AnyColumn } from "drizzle-orm";
import type { AlumnoDelDia, DiaDeAsistencia } from "../aplicacion/puertos.ts";
import { avisosDeAusencia, recuperaciones } from "./esquema.ts";

const PRIMEROS = 50;

type Fila = { alumnoId: string; fechaId: string; viajeHasta: string | null };

/** En el orden de las fechas (por hora), que ya vienen ordenadas de agenda. */
function porHora(ids: string[], columna: AnyColumn) {
  return sql`array_position(${`{${ids.join(",")}}`}::uuid[], ${columna})`;
}

async function avisos(tx: Transaccion, ids: string[]) {
  const donde = and(
    inArray(avisosDeAusencia.ocurrenciaId, ids),
    isNull(avisosDeAusencia.anuladoEn),
  );
  const [filas, [total]] = await Promise.all([
    tx
      .select({
        alumnoId: avisosDeAusencia.alumnoId,
        fechaId: avisosDeAusencia.ocurrenciaId,
        viajeHasta: avisosDeAusencia.viajeHasta,
      })
      .from(avisosDeAusencia)
      .where(donde)
      .orderBy(porHora(ids, avisosDeAusencia.ocurrenciaId))
      .limit(PRIMEROS),
    tx.select({ total: count() }).from(avisosDeAusencia).where(donde),
  ]);
  return { filas, total: total?.total ?? 0 };
}

async function reservas(tx: Transaccion, ids: string[]) {
  const donde = and(inArray(recuperaciones.ocurrenciaId, ids), isNull(recuperaciones.anuladaEn));
  const [filas, [total]] = await Promise.all([
    tx
      .select({
        alumnoId: recuperaciones.alumnoId,
        fechaId: recuperaciones.ocurrenciaId,
        viajeHasta: sql<null>`null`,
      })
      .from(recuperaciones)
      .where(donde)
      .orderBy(porHora(ids, recuperaciones.ocurrenciaId))
      .limit(PRIMEROS),
    tx.select({ total: count() }).from(recuperaciones).where(donde),
  ]);
  return { filas, total: total?.total ?? 0 };
}

export async function leerDelDia(
  tx: Transaccion,
  { sedeId, fecha }: { sedeId: string; fecha: string },
): Promise<DiaDeAsistencia> {
  const fechas = await fechasEnPeriodo(tx, { sedes: [sedeId], desde: fecha, hasta: fecha });
  const ids = fechas.filter((f) => !f.cancelada).map((f) => f.id);
  if (ids.length === 0) {
    return { faltan: { elementos: [], total: 0 }, recuperan: { elementos: [], total: 0 } };
  }
  const [faltan, recuperan] = await Promise.all([avisos(tx, ids), reservas(tx, ids)]);
  const todos = [...new Set([...faltan.filas, ...recuperan.filas].map((f) => f.alumnoId))];
  const alumnos = new Map((await obtenerAlumnos(tx, todos)).map((a) => [a.id, a]));
  const conNombre = (filas: Fila[]): AlumnoDelDia[] =>
    filas.map((fila) => ({
      ...fila,
      nombre: alumnos.get(fila.alumnoId)?.nombre ?? "",
      apellido: alumnos.get(fila.alumnoId)?.apellido ?? "",
    }));
  return {
    faltan: { elementos: conNombre(faltan.filas), total: faltan.total },
    recuperan: { elementos: conNombre(recuperan.filas), total: recuperan.total },
  };
}
