import type { Transaccion } from "@app/plataforma";
import { and, count, countDistinct, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { ocurrenciasDelPeriodo } from "../dominio/ocurrencias.ts";
import { clases, inscripciones, ocurrencias } from "./esquema.ts";
import { filtroDeFechas } from "./fechas-en-periodo.ts";
import { repositorioAgenda } from "./repositorio.ts";

interface Filtro {
  sedes: readonly string[];
  desde: string;
  hasta: string;
  ahora: Date;
}

interface CuposDeFecha {
  id: string | null;
  sedeId: string;
  cupo: number;
  inscriptos: number;
}

function vigenteAlInicio() {
  return and(
    eq(inscripciones.claseId, ocurrencias.claseId),
    lte(inscripciones.creadaEn, ocurrencias.empiezaEn),
    or(isNull(inscripciones.bajaEn), gt(inscripciones.bajaEn, ocurrencias.empiezaEn)),
  );
}

function cuposDeFechasArmadas(tx: Transaccion, donde: ReturnType<typeof filtroDeFechas>) {
  return tx
    .select({
      id: ocurrencias.id,
      sedeId: ocurrencias.sedeId,
      claseId: ocurrencias.claseId,
      fecha: ocurrencias.fecha,
      cancelada: ocurrencias.cancelada,
      cupo: clases.cupo,
      inscriptos: count(inscripciones.id),
    })
    .from(ocurrencias)
    .innerJoin(clases, eq(clases.id, ocurrencias.claseId))
    .leftJoin(inscripciones, vigenteAlInicio())
    .where(donde)
    .groupBy(ocurrencias.id, clases.cupo);
}

async function proyectarCupos(
  tx: Transaccion,
  { sedes, desde, hasta, ahora }: Filtro,
  yaArmadas: ReadonlySet<string>,
): Promise<CuposDeFecha[]> {
  const zona = await repositorioAgenda(tx).zonaHoraria();
  const hoy = ahora.toLocaleDateString("sv-SE", { timeZone: zona });
  if (hasta < hoy) return [];
  const inicio = desde > hoy ? desde : hoy;
  const activas = await tx
    .select()
    .from(clases)
    .where(and(eq(clases.activa, true), inArray(clases.sedeId, [...sedes])));
  return activas.flatMap((clase) =>
    ocurrenciasDelPeriodo(clase, inicio, hasta, zona)
      .filter(
        (fecha) =>
          fecha.empiezaEn > ahora &&
          fecha.terminaEn > clase.creadoEn &&
          !yaArmadas.has(`${clase.id}:${fecha.fecha}`),
      )
      .map(() => ({
        id: null,
        sedeId: clase.sedeId,
        cupo: clase.cupo,
        inscriptos: clase.inscriptos,
      })),
  );
}

/** Cupo vigente y fijos por fecha. Proyecta las fechas futuras que faltan sin guardarlas. */
export async function cuposEnPeriodo(tx: Transaccion, filtro: Filtro): Promise<CuposDeFecha[]> {
  const donde = filtroDeFechas(filtro);
  if (filtro.sedes.length === 0) return [];
  const armadas = await cuposDeFechasArmadas(tx, donde);
  const yaArmadas = new Set(armadas.map((fecha) => `${fecha.claseId}:${fecha.fecha}`));
  const futuras = await proyectarCupos(tx, filtro, yaArmadas);
  return [...armadas.filter((fecha) => !fecha.cancelada), ...futuras];
}

/** Cuántos de los alumnos pedidos eran fijos al inicio de cada fecha, en una sola consulta. */
export async function contarInscriptosPorFecha(
  tx: Transaccion,
  alumnos: readonly { fechaId: string; alumnoId: string }[],
): Promise<Map<string, number>> {
  if (alumnos.length === 0) return new Map();
  const candidatos = sql`jsonb_to_recordset(${JSON.stringify(alumnos)}::jsonb)
    as candidato("fechaId" uuid, "alumnoId" uuid)`;
  const filas = await tx
    .select({ id: ocurrencias.id, total: countDistinct(inscripciones.alumnoId) })
    .from(ocurrencias)
    .innerJoin(candidatos, sql`candidato."fechaId" = ${ocurrencias.id}`)
    .innerJoin(
      inscripciones,
      and(vigenteAlInicio(), sql`candidato."alumnoId" = ${inscripciones.alumnoId}`),
    )
    .groupBy(ocurrencias.id);
  return new Map(filas.map(({ id, total }) => [id, total]));
}
