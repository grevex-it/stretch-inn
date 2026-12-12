// En qué momento del día está cada clase de hoy, según la hora actual (0028).
import type { PaginaDeOcurrencias } from "@app/contratos";

export type Turno = PaginaDeOcurrencias["elementos"][number];
export type EstadoDeClase = "cancelada" | "terminada" | "ahora" | "sigue" | "despues";

/** Las horas vienen en UTC (ISO): compararlas como texto alcanza. */
export function estadosDeClases(turnos: Turno[], ahora: string): Map<string, EstadoDeClase> {
  const estados = new Map<string, EstadoDeClase>();
  let hayProxima = false;
  for (const turno of turnos) {
    if (turno.cancelada) estados.set(turno.id, "cancelada");
    else if (turno.terminaEn <= ahora) estados.set(turno.id, "terminada");
    else if (turno.empiezaEn <= ahora) estados.set(turno.id, "ahora");
    else if (!hayProxima) {
      hayProxima = true;
      estados.set(turno.id, "sigue");
    } else estados.set(turno.id, "despues");
  }
  return estados;
}
