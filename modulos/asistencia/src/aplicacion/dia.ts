// El día de una sede (0028): para Hoy, quién avisó que falta y quién recupera; para Hamacas, la
// grilla de cada clase. Se ve con el permiso de ver la asistencia en la sede.
import { falla, id, ok, puede, type ContextoCentro, type Resultado } from "@app/nucleo";
import { VER } from "../dominio/permisos.ts";
import type { ErrorDeAsistencia } from "./puertos.ts";

const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export async function delDia<T>(
  leer: (filtro: { sedeId: string; fecha: string }) => Promise<T>,
  quien: ContextoCentro,
  filtro: { sedeId: string; fecha: string },
): Promise<Resultado<T, ErrorDeAsistencia>> {
  if (!puede(quien, VER, id<"Sede">(filtro.sedeId))) {
    return falla("sin-permiso", "No tenés permiso para hacer esto en esa sede.");
  }
  if (!DIA.test(filtro.fecha)) return falla("dia-invalido", "El día va como AAAA-MM-DD.");
  return ok(await leer(filtro));
}
