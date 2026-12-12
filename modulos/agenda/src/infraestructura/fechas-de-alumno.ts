// Las fechas del horario fijo de los alumnos en una sede, para otros módulos (abonos, 0020 y 0029):
// cada fecha gasta una clase del abono. Corre con la Transaccion de enContexto (RLS). Arma a pedido
// las fechas que falten, como la semana de una sede: agenda escribe solo en sus propias tablas.
// Muchos alumnos a la vez cuestan lo mismo que uno: dos consultas por tramo de semanas (regla 8).
import type { Transaccion } from "@app/plataforma";
import { and, asc, eq, gt, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { localAUtc, ocurrenciasDeLaSemana, sumarDias } from "../dominio/ocurrencias.ts";
import { clases, inscripciones, ocurrencias } from "./esquema.ts";
import { repositorioAgenda } from "./repositorio.ts";

const MAXIMO_DE_FECHAS = 100;
const MAXIMO_DE_ALUMNOS = 100;
/** Un tope de búsqueda, por si casi todas las fechas están canceladas. */
const SEMANAS_COMO_MUCHO = 104;

/** Una fecha concreta del horario fijo del alumno. */
export interface FechaDeAlumno {
  id: string;
  claseId: string;
  /** La fecha local del centro, AAAA-MM-DD. */
  fecha: string;
  empiezaEn: Date;
  terminaEn: Date;
}

/** Las primeras `cantidad` fechas del alumno desde el día `desde` (AAAA-MM-DD). */
export interface PedidoDeFechas {
  alumnoId: string;
  desde: string;
  cantidad: number;
}

interface Inscripcion {
  alumnoId: string;
  claseId: string;
  desde: Date;
  hasta: Date | null;
  activa: boolean;
  claseCreadaEn: Date;
  dia: number;
  hora: string;
  duracionMinutos: number;
}

/** Lo que se lleva buscado de un pedido. */
interface Busqueda extends PedidoDeFechas {
  suyas: Inscripcion[];
  claseIds: string[];
  encontradas: FechaDeAlumno[];
  semana: number;
}

/** Las inscripciones de esos alumnos en la sede que siguen vigentes en algún momento desde `inicio`. */
function inscripcionesDesde(
  tx: Transaccion,
  alumnoIds: readonly string[],
  sedeId: string,
  inicio: Date,
) {
  return tx
    .select({
      alumnoId: inscripciones.alumnoId,
      claseId: inscripciones.claseId,
      desde: inscripciones.creadaEn,
      hasta: inscripciones.bajaEn,
      activa: clases.activa,
      claseCreadaEn: clases.creadoEn,
      dia: clases.dia,
      hora: clases.hora,
      duracionMinutos: clases.duracionMinutos,
    })
    .from(inscripciones)
    .innerJoin(clases, eq(clases.id, inscripciones.claseId))
    .where(
      and(
        inArray(inscripciones.alumnoId, [...alumnoIds]),
        eq(inscripciones.sedeId, sedeId),
        or(isNull(inscripciones.bajaEn), gt(inscripciones.bajaEn, inicio)),
      ),
    );
}

/** Si alguna de sus inscripciones en esa clase estaba vigente al empezar la fecha. */
const vigente = (suyas: readonly Inscripcion[], claseId: string, empiezaEn: Date) =>
  suyas.some(
    (s) =>
      s.claseId === claseId && s.desde <= empiezaEn && (s.hasta === null || s.hasta > empiezaEn),
  );

function validar(pedidos: readonly PedidoDeFechas[]): void {
  if (pedidos.length > MAXIMO_DE_ALUMNOS) {
    throw new Error(`fechasDeAlumnos pide hasta ${String(MAXIMO_DE_ALUMNOS)} alumnos.`);
  }
  for (const { cantidad } of pedidos) {
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAXIMO_DE_FECHAS) {
      throw new Error(`fechasDeAlumno pide entre 1 y ${String(MAXIMO_DE_FECHAS)} fechas.`);
    }
  }
}

/**
 * Las primeras `cantidad` fechas del horario fijo de cada alumno en la sede desde su `desde`, en
 * orden, por alumno. No cuentan las canceladas ni las de clases en las que no estaba inscripto en
 * ese momento. Hasta 100 alumnos por llamada.
 */
export async function fechasDeAlumnos(
  tx: Transaccion,
  { sedeId, pedidos }: { sedeId: string; pedidos: readonly PedidoDeFechas[] },
): Promise<Map<string, FechaDeAlumno[]>> {
  validar(pedidos);
  if (pedidos.length === 0) return new Map();
  const repo = repositorioAgenda(tx);
  const zona = await repo.zonaHoraria();
  const inicioDe = (desde: string) => localAUtc(desde, "00:00", zona);
  const primero = pedidos.map((p) => p.desde).reduce((a, b) => (a < b ? a : b));
  const ids = [...new Set(pedidos.map((p) => p.alumnoId))];
  const todas = await inscripcionesDesde(tx, ids, sedeId, inicioDe(primero));
  const busquedas: Busqueda[] = pedidos.map((pedido) => {
    const inicio = inicioDe(pedido.desde);
    const suyas = todas.filter(
      (s) => s.alumnoId === pedido.alumnoId && (s.hasta === null || s.hasta > inicio),
    );
    const claseIds = [...new Set(suyas.map((s) => s.claseId))];
    return { ...pedido, suyas, claseIds, encontradas: [], semana: 0 };
  });
  const falta = (b: Busqueda) =>
    b.claseIds.length > 0 && b.encontradas.length < b.cantidad && b.semana < SEMANAS_COMO_MUCHO;
  for (let pendientes = busquedas.filter(falta); pendientes.length > 0;) {
    await buscarUnTramo(tx, pendientes, zona, sedeId);
    pendientes = pendientes.filter(falta);
  }
  return new Map(busquedas.map((b) => [b.alumnoId, b.encontradas.slice(0, b.cantidad)]));
}

/** Las primeras `cantidad` fechas de un alumno: `fechasDeAlumnos` con un solo pedido. */
export async function fechasDeAlumno(
  tx: Transaccion,
  { sedeId, ...pedido }: PedidoDeFechas & { sedeId: string },
): Promise<FechaDeAlumno[]> {
  const fechas = await fechasDeAlumnos(tx, { sedeId, pedidos: [pedido] });
  return fechas.get(pedido.alumnoId) ?? [];
}

/** Las fechas no canceladas de esas clases entre dos días (inclusive), por hora. */
function fechasNoCanceladas(
  tx: Transaccion,
  { claseIds, desde, hasta }: { claseIds: string[]; desde: string; hasta: string },
): Promise<FechaDeAlumno[]> {
  return tx
    .select({
      id: ocurrencias.id,
      claseId: ocurrencias.claseId,
      fecha: ocurrencias.fecha,
      empiezaEn: ocurrencias.empiezaEn,
      terminaEn: ocurrencias.terminaEn,
    })
    .from(ocurrencias)
    .where(
      and(
        inArray(ocurrencias.claseId, claseIds),
        gte(ocurrencias.fecha, desde),
        lte(ocurrencias.fecha, hasta),
        eq(ocurrencias.cancelada, false),
      ),
    )
    .orderBy(asc(ocurrencias.empiezaEn), asc(ocurrencias.id));
}

/** Un tramo de semanas de cada búsqueda pendiente: arma lo que falte y lo lee, en dos consultas. */
async function buscarUnTramo(
  tx: Transaccion,
  pendientes: readonly Busqueda[],
  zona: string,
  sedeId: string,
): Promise<void> {
  const tramos = pendientes.map((b) => {
    const tramo = Math.max(1, Math.ceil((b.cantidad - b.encontradas.length) / b.claseIds.length));
    const inicio = sumarDias(b.desde, b.semana * 7);
    return { b, tramo, inicio, fin: sumarDias(b.desde, (b.semana + tramo) * 7 - 1) };
  });
  const armadas = tramos.flatMap(({ b, inicio, tramo }) =>
    armar(b.suyas, inicio, tramo, zona, sedeId),
  );
  const unicas = new Map(armadas.map((o) => [`${o.claseId}|${o.fecha}`, o]));
  await repositorioAgenda(tx).guardarFechas([...unicas.values()]);
  const filas = await fechasNoCanceladas(tx, {
    claseIds: [...new Set(pendientes.flatMap((b) => b.claseIds))],
    desde: tramos.map((t) => t.inicio).reduce((a, b) => (a < b ? a : b)),
    hasta: tramos.map((t) => t.fin).reduce((a, b) => (a > b ? a : b)),
  });
  for (const { b, tramo, inicio, fin } of tramos) {
    const suyas = filas.filter(
      (f) =>
        b.claseIds.includes(f.claseId) &&
        f.fecha >= inicio &&
        f.fecha <= fin &&
        vigente(b.suyas, f.claseId, f.empiezaEn),
    );
    b.encontradas.push(...suyas);
    b.semana += tramo;
  }
}

/** Las fechas de esas semanas de sus clases activas, sin fechas anteriores al alta de la clase. */
function armar(
  suyas: readonly Inscripcion[],
  inicio: string,
  semanas: number,
  zona: string,
  sedeId: string,
) {
  const activas = new Map(suyas.filter((s) => s.activa).map((s) => [s.claseId, s]));
  return [...activas.values()].flatMap((clase) =>
    Array.from({ length: semanas }, (_, i) =>
      ocurrenciasDeLaSemana(clase, sumarDias(inicio, i * 7), zona),
    )
      .flat()
      .filter((ocurrencia) => ocurrencia.terminaEn > clase.claseCreadaEn)
      .map((ocurrencia) => ({ ...ocurrencia, claseId: clase.claseId, sedeId })),
  );
}
