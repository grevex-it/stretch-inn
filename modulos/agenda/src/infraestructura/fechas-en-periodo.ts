// Lo que agenda les da a otros módulos (asistencia, para los reportes): las fechas de varias
// sedes entre dos días, con la Transaccion de enContexto (RLS limita al centro y a las sedes
// visibles). Solo lee: no arma las fechas que falten.
import type { Transaccion } from "@app/plataforma";
import { and, asc, gte, inArray, lte } from "drizzle-orm";
import { periodoValido } from "../aplicacion/dictadas.ts";
import { ocurrencias } from "./esquema.ts";

interface PeriodoDeSedes {
  sedes: readonly string[];
  desde: string;
  hasta: string;
}

export function filtroDeFechas({ sedes, desde, hasta }: PeriodoDeSedes) {
  if (!periodoValido(desde, hasta)) {
    throw new Error("El período de las fechas va de un día a otro, hasta 62 días.");
  }
  return and(
    inArray(ocurrencias.sedeId, [...sedes]),
    gte(ocurrencias.fecha, desde),
    lte(ocurrencias.fecha, hasta),
  );
}

/** Una fecha de clase de una sede. */
export interface FechaEnPeriodo {
  id: string;
  sedeId: string;
  /** AAAA-MM-DD, en la zona del centro. */
  fecha: string;
  cancelada: boolean;
}

/**
 * Las fechas ya armadas de las sedes pedidas entre dos días (AAAA-MM-DD, inclusive), por fecha y
 * hora, con las canceladas. Una sola consulta. No controla permisos (los controla quien la llama)
 * y falla con un período al revés o de más de 62 días.
 */
export async function fechasEnPeriodo(
  tx: Transaccion,
  filtro: PeriodoDeSedes,
): Promise<FechaEnPeriodo[]> {
  const donde = filtroDeFechas(filtro);
  if (filtro.sedes.length === 0) return [];
  return tx
    .select({
      id: ocurrencias.id,
      sedeId: ocurrencias.sedeId,
      fecha: ocurrencias.fecha,
      cancelada: ocurrencias.cancelada,
    })
    .from(ocurrencias)
    .where(donde)
    .orderBy(asc(ocurrencias.empiezaEn), asc(ocurrencias.id));
}
