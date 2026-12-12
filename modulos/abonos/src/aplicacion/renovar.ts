// La renovación automática del abono (0029): el día después de la última clase, el sistema genera
// la cuota siguiente, impaga, con el mismo plan y el precio de la sede de hoy. Solo si el alumno y
// el plan siguen activos y el abono tiene todas sus fechas (horario fijo). De a 100 alumnos por
// llamada, con las lecturas en lote (regla 8). Se puede correr dos veces sin efecto doble (regla 7).
import {
  ok,
  type ActorCualquiera,
  type ContextoCentro,
  type Dinero,
  type Resultado,
} from "@app/nucleo";
import { diaDe, diaSiguiente } from "../dominio/ciclo.ts";
import { ASIGNAR } from "../dominio/permisos.ts";
import { precioEnSede } from "../dominio/plan.ts";
import { enSede, SIN_PERMISO } from "./planes.ts";
import type { Cuota, ErrorDeAbonos, RepositorioAbonos } from "./puertos.ts";

const POR_VUELTA = 100;

/** Un abono terminado que corresponde renovar, con lo que va a costar el siguiente. */
interface Renovable {
  anterior: Cuota;
  ultimoDia: string;
  clases: number;
  monto: Dinero;
}

type Renovacion = { alumnoId: string; cuotaId: string };

export async function renovarTerminados(
  repo: RepositorioAbonos,
  quien: ContextoCentro<ActorCualquiera>,
  ahora: Date,
  { sedeId, despues }: { sedeId: string; despues?: string },
): Promise<Resultado<{ renovadas: Renovacion[]; siguiente: string | null }, ErrorDeAbonos>> {
  if (!enSede(quien, ASIGNAR, sedeId)) return SIN_PERMISO;
  const hoy = diaDe(ahora, await repo.zonaHoraria());
  const ultimas = await repo.ultimasCuotasDeSede({ sedeId, despues, limite: POR_VUELTA });
  const siguiente = ultimas.length < POR_VUELTA ? null : (ultimas.at(-1)?.alumnoId ?? null);
  const empezadas = ultimas.filter((cuota) => cuota.desde <= hoy);
  const terminadas = await terminadasAntesDe(repo, sedeId, empezadas, ahora);
  const renovadas: Renovacion[] = [];
  for (const renovable of await renovables(repo, sedeId, terminadas)) {
    const cuotaId = await renovar(repo, quien.centroId, renovable);
    if (cuotaId !== undefined) renovadas.push({ alumnoId: renovable.anterior.alumnoId, cuotaId });
  }
  return ok({ renovadas, siguiente });
}

/** Las que ya usaron su última clase, con el día de esa clase. Sin horario fijo, no terminan. */
async function terminadasAntesDe(
  repo: RepositorioAbonos,
  sedeId: string,
  cuotas: readonly Cuota[],
  ahora: Date,
): Promise<{ anterior: Cuota; ultimoDia: string }[]> {
  const fechas = await repo.fechasDeAlumnos({
    sedeId,
    pedidos: cuotas.map(({ alumnoId, desde, clases }) => ({ alumnoId, desde, cantidad: clases })),
  });
  return cuotas.flatMap((anterior) => {
    const suyas = fechas.get(anterior.alumnoId) ?? [];
    const ultima = suyas.at(-1);
    return suyas.length === anterior.clases && ultima !== undefined && ultima.terminaEn <= ahora
      ? [{ anterior, ultimoDia: ultima.fecha }]
      : [];
  });
}

/** Solo las de alumnos y planes activos, con las clases y el precio del plan en la sede hoy. */
async function renovables(
  repo: RepositorioAbonos,
  sedeId: string,
  terminadas: readonly { anterior: Cuota; ultimoDia: string }[],
): Promise<Renovable[]> {
  if (terminadas.length === 0) return [];
  const planIds = [...new Set(terminadas.map((t) => t.anterior.planId))];
  const alumnos = await repo.alumnos(terminadas.map((t) => t.anterior.alumnoId));
  const planes = await repo.planesPorId(planIds);
  const precios = await repo.preciosDeSede(planIds);
  return terminadas.flatMap(({ anterior, ultimoDia }) => {
    const plan = planes.get(anterior.planId);
    if (plan?.activo !== true || alumnos.get(anterior.alumnoId)?.activo !== true) return [];
    const deLaSede = precios.get(plan.id)?.find((p) => p.sedeId === sedeId)?.precio;
    return [
      { anterior, ultimoDia, clases: plan.clases, monto: precioEnSede(plan.precio, deLaSede) },
    ];
  });
}

/**
 * Genera la cuota siguiente si la anterior sigue siendo la última del alumno: otra renovación o
 * una persona pudieron ganarle. El bloqueo por alumno y el índice (alumno, desde) son la barrera.
 */
async function renovar(
  repo: RepositorioAbonos,
  centroId: string,
  { anterior, ultimoDia, clases, monto }: Renovable,
): Promise<string | undefined> {
  const { alumnoId, planId, sedeId } = anterior;
  await repo.bloquearAlumno(alumnoId);
  if ((await repo.ultimaCuota(alumnoId))?.id !== anterior.id) return undefined;
  const desde = diaSiguiente(ultimoDia);
  const cuotaId = await repo.generarCuota({ alumnoId, planId, sedeId, desde, clases, monto });
  if (cuotaId === undefined) return undefined;
  await repo.publicarAbonoRenovado({
    centroId,
    sedeId,
    alumnoId,
    cuotaId,
    cuotaAnteriorId: anterior.id,
    monto,
    desde,
    clases,
  });
  return cuotaId;
}
