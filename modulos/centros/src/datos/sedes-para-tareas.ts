// Las sedes que recorre una tarea del sistema por calendario (0026, 0029). Es la única lectura de
// centros sin contexto: la hace una función security definer que devuelve solo los ids, y se
// llama antes de entrar a un contexto, para armar un trabajo por sede.
import { id, type CentroId, type SedeId } from "@app/nucleo";
import type { Base } from "@app/plataforma";

export interface SedeParaTarea {
  centroId: CentroId;
  sedeId: SedeId;
}

const LIMITE_MAXIMO = 500;

/** Una página de sedes de todos los centros, por (centro, sede), después de `despues`. */
export async function sedesParaTareas(
  base: Base,
  { despues, limite }: { despues?: SedeParaTarea | undefined; limite: number },
): Promise<SedeParaTarea[]> {
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw new Error(`sedesParaTareas pide entre 1 y ${String(LIMITE_MAXIMO)} sedes.`);
  }
  const { rows } = await base.pool.query<{ centro_id: string; sede_id: string }>(
    "select centro_id, sede_id from centros_sedes_para_tareas($1, $2, $3)",
    [despues?.centroId ?? null, despues?.sedeId ?? null, limite],
  );
  return rows.map((fila) => ({
    centroId: id<"Centro">(fila.centro_id),
    sedeId: id<"Sede">(fila.sede_id),
  }));
}
