// La grilla de hamacas de un día de una sede (0028): las clases y sus fijos salen de agenda, los
// nombres de personas (regla 4), y los avisos y recuperaciones de acá. Cinco lecturas, sin importar
// cuántas clases sean (regla 8): un día tiene pocas clases y cada una, a lo sumo su cupo.
import { inscriptosDelDia } from "@app/agenda";
import { obtenerAlumnos } from "@app/personas";
import type { Transaccion } from "@app/plataforma";
import { and, asc, inArray, isNull } from "drizzle-orm";
import type { GrillaDeHamacas, LugarDeHamaca } from "../aplicacion/puertos.ts";
import { avisosDeAusencia, recuperaciones } from "./esquema.ts";

export async function leerGrilla(
  tx: Transaccion,
  filtro: { sedeId: string; fecha: string },
): Promise<GrillaDeHamacas> {
  const fechas = await inscriptosDelDia(tx, filtro);
  if (fechas.length === 0) return { clases: [] };
  const ids = fechas.map((f) => f.id);
  const [avisos, recuperan] = await Promise.all([
    tx
      .select({ fechaId: avisosDeAusencia.ocurrenciaId, alumnoId: avisosDeAusencia.alumnoId })
      .from(avisosDeAusencia)
      .where(and(inArray(avisosDeAusencia.ocurrenciaId, ids), isNull(avisosDeAusencia.anuladoEn))),
    tx
      .select({ fechaId: recuperaciones.ocurrenciaId, alumnoId: recuperaciones.alumnoId })
      .from(recuperaciones)
      .where(and(inArray(recuperaciones.ocurrenciaId, ids), isNull(recuperaciones.anuladaEn)))
      .orderBy(asc(recuperaciones.reservadaEn), asc(recuperaciones.id)),
  ]);
  const todos = new Set([
    ...fechas.flatMap((f) => f.inscriptos),
    ...recuperan.map((r) => r.alumnoId),
  ]);
  const alumnos = new Map((await obtenerAlumnos(tx, [...todos])).map((a) => [a.id, a]));
  const avisaron = new Set(avisos.map((a) => `${a.fechaId}:${a.alumnoId}`));
  const lugar = (alumnoId: string, estado: LugarDeHamaca["estado"]): LugarDeHamaca => ({
    alumnoId,
    nombre: alumnos.get(alumnoId)?.nombre ?? "",
    apellido: alumnos.get(alumnoId)?.apellido ?? "",
    estado,
  });
  return {
    clases: fechas.map((f) => ({
      fechaId: f.id,
      nombre: f.nombre,
      cupo: f.cupo,
      empiezaEn: f.empiezaEn,
      terminaEn: f.terminaEn,
      cancelada: f.cancelada,
      lugares: [
        ...f.inscriptos.map((a) => lugar(a, avisaron.has(`${f.id}:${a}`) ? "aviso" : "viene")),
        ...recuperan.filter((r) => r.fechaId === f.id).map((r) => lugar(r.alumnoId, "recupera")),
      ],
    })),
  };
}
