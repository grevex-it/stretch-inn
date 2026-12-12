// Las lecturas en lote de la renovación automática (0029): la última cuota de cada alumno de una
// sede, sus fechas (agenda) y los planes, sin una consulta por alumno (regla 8). Corre dentro de
// enContexto: RLS limita al centro y a las sedes visibles.
import { fechasDeAlumnos } from "@app/agenda";
import type { Transaccion } from "@app/plataforma";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import type { RepositorioAbonos } from "../aplicacion/puertos.ts";
import { cuotas, planes } from "./esquema.ts";

type RepositorioRenovacion = Pick<
  RepositorioAbonos,
  "planesPorId" | "ultimasCuotasDeSede" | "fechasDeAlumnos"
>;

const columnasDeCuota = {
  id: cuotas.id,
  alumnoId: cuotas.alumnoId,
  planId: cuotas.planId,
  sedeId: cuotas.sedeId,
  desde: cuotas.desde,
  clases: cuotas.clases,
  monto: cuotas.monto,
  pagadaEn: cuotas.pagadaEn,
  pagoId: cuotas.pagoId,
};

const columnasDePlan = {
  id: planes.id,
  nombre: planes.nombre,
  clases: planes.clases,
  precio: planes.precio,
  activo: planes.activo,
  version: planes.version,
};

export function repositorioRenovacion(tx: Transaccion): RepositorioRenovacion {
  return {
    async planesPorId(ids) {
      if (ids.length === 0) return new Map();
      const filas = await tx
        .select(columnasDePlan)
        .from(planes)
        .where(inArray(planes.id, [...ids]));
      return new Map(filas.map((fila) => [fila.id, fila]));
    },
    async ultimasCuotasDeSede({ sedeId, despues, limite }) {
      return tx
        .selectDistinctOn([cuotas.alumnoId], columnasDeCuota)
        .from(cuotas)
        .where(
          and(
            eq(cuotas.sedeId, sedeId),
            isNull(cuotas.anuladaEn),
            despues === undefined ? undefined : gt(cuotas.alumnoId, despues),
          ),
        )
        .orderBy(asc(cuotas.alumnoId), desc(cuotas.desde))
        .limit(limite);
    },
    async fechasDeAlumnos(pedido) {
      const porAlumno = await fechasDeAlumnos(tx, pedido);
      return new Map(
        [...porAlumno].map(([alumnoId, fechas]) => [
          alumnoId,
          fechas.map(({ fecha, terminaEn }) => ({ fecha, terminaEn })),
        ]),
      );
    },
  };
}
