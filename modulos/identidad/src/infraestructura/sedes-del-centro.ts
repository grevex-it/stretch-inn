import type { Transaccion } from "@app/plataforma";
import { repositorioIdentidad } from "./repositorio.ts";

/** Identificadores de todas las sedes del centro, para comprobar alcance completo. */
export function sedesDelCentro(tx: Transaccion): Promise<string[]> {
  return repositorioIdentidad(tx).sedesDelCentro();
}
