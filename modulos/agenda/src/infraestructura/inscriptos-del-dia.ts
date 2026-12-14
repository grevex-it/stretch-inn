// Lo que agenda le da a asistencia para la grilla de hamacas (0028): las clases de un día de una
// sede, por hora, cada una con los alumnos que tenían la inscripción vigente al empezar. Con la
// Transaccion de enContexto (RLS limita al centro y a las sedes visibles). Arma las fechas del día
// que falten (escribe en las tablas de agenda, desde agenda). Dos lecturas, sin importar cuántas
// clases sean (regla 8): un día tiene pocas clases y cada una, a lo sumo su cupo de fijos.
import type { Transaccion } from "@app/plataforma";
import { and, asc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import { armarFechasDelPeriodo } from "../aplicacion/dictadas.ts";
import { clases, inscripciones, ocurrencias } from "./esquema.ts";
import type { FechaParaOtros } from "./para-otros.ts";
import { repositorioAgenda } from "./repositorio.ts";

export interface FechaConInscriptos extends FechaParaOtros {
  /** Los alumnos fijos, por orden de inscripción. */
  inscriptos: string[];
}

export async function inscriptosDelDia(
  tx: Transaccion,
  { sedeId, fecha }: { sedeId: string; fecha: string },
): Promise<FechaConInscriptos[]> {
  await armarFechasDelPeriodo(repositorioAgenda(tx), { sedeId, desde: fecha, hasta: fecha });
  const fechas = await tx
    .select({
      id: ocurrencias.id,
      claseId: ocurrencias.claseId,
      sedeId: ocurrencias.sedeId,
      nombre: clases.nombre,
      cupo: clases.cupo,
      fecha: ocurrencias.fecha,
      empiezaEn: ocurrencias.empiezaEn,
      terminaEn: ocurrencias.terminaEn,
      cancelada: ocurrencias.cancelada,
    })
    .from(ocurrencias)
    .innerJoin(clases, eq(clases.id, ocurrencias.claseId))
    .where(and(eq(ocurrencias.sedeId, sedeId), eq(ocurrencias.fecha, fecha)))
    .orderBy(asc(ocurrencias.empiezaEn), asc(ocurrencias.id));
  if (fechas.length === 0) return [];
  const vigente = and(
    eq(inscripciones.claseId, ocurrencias.claseId),
    lte(inscripciones.creadaEn, ocurrencias.empiezaEn),
    or(isNull(inscripciones.bajaEn), gt(inscripciones.bajaEn, ocurrencias.empiezaEn)),
  );
  const filas = await tx
    .select({ fechaId: ocurrencias.id, alumnoId: inscripciones.alumnoId })
    .from(ocurrencias)
    .innerJoin(inscripciones, vigente)
    .where(
      inArray(
        ocurrencias.id,
        fechas.map((f) => f.id),
      ),
    )
    .orderBy(asc(inscripciones.creadaEn), asc(inscripciones.id));
  return fechas.map((f) => ({
    ...f,
    inscriptos: filas.filter((fila) => fila.fechaId === f.id).map((fila) => fila.alumnoId),
  }));
}
