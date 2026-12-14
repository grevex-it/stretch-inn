import { contarInscriptosPorFecha, cuposEnPeriodo } from "@app/agenda";
import type { Transaccion } from "@app/plataforma";
import { and, isNull, sql } from "drizzle-orm";
import { lugaresLibres } from "../dominio/recuperacion.ts";
import { avisosDeAusencia, recuperaciones } from "./esquema.ts";
import { porFecha } from "./para-otros.ts";

export interface OcupacionDeSede {
  sedeId: string;
  cupos: number;
  ocupados: number;
  libres: number;
}

async function avisosDeFijos(tx: Transaccion, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const avisos = await tx
    .select({ fechaId: avisosDeAusencia.ocurrenciaId, alumnoId: avisosDeAusencia.alumnoId })
    .from(avisosDeAusencia)
    .where(
      and(
        sql`${avisosDeAusencia.ocurrenciaId} = any(${`{${ids.join(",")}}`}::uuid[])`,
        isNull(avisosDeAusencia.anuladoEn),
      ),
    );
  return contarInscriptosPorFecha(tx, avisos);
}

/**
 * Lugares por sede en las fechas no canceladas. Usa el cupo vigente de cada clase y la misma
 * cuenta de lugares que las recuperaciones. El permiso lo controla quien llama.
 */
export async function ocupacionEnPeriodo(
  tx: Transaccion,
  filtro: { sedes: readonly string[]; desde: string; hasta: string; ahora?: Date },
): Promise<OcupacionDeSede[]> {
  const fechas = await cuposEnPeriodo(tx, { ...filtro, ahora: filtro.ahora ?? new Date() });
  const porSede = new Map(
    filtro.sedes.map((sedeId) => [sedeId, { sedeId, cupos: 0, ocupados: 0, libres: 0 }]),
  );
  const ids = fechas.flatMap(({ id }) => (id === null ? [] : [id]));
  const avisos = await avisosDeFijos(tx, ids);
  const reservas = await porFecha(tx, recuperaciones, recuperaciones.anuladaEn, ids);
  for (const { id, sedeId, cupo, inscriptos } of fechas) {
    const total = porSede.get(sedeId);
    if (total === undefined) continue;
    const avisados = id === null ? 0 : Math.min(inscriptos, avisos.get(id) ?? 0);
    const recuperando = id === null ? 0 : (reservas.get(id) ?? 0);
    total.cupos += cupo;
    total.ocupados += inscriptos - avisados + recuperando;
    total.libres += lugaresLibres({
      cupo,
      inscriptos,
      avisos: avisados,
      recuperaciones: recuperando,
    });
  }
  return [...porSede.values()];
}
