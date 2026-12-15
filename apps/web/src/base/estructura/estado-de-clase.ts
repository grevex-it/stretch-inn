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

/** Cuántas clases quedan a la vista: la de ahora (o la que sigue) y las cuatro siguientes. */
const A_LA_VISTA = 5;

export interface PartesDelDia {
  anteriores: Turno[];
  proximas: Turno[];
  siguientes: Turno[];
}

/** Parte las clases en las que ya pasaron, las próximas a la vista y las que vienen después. */
export function partesDelDia(turnos: Turno[], estados: Map<string, EstadoDeClase>): PartesDelDia {
  const primera = turnos.findIndex((turno) => {
    const estado = estados.get(turno.id);
    return estado === "ahora" || estado === "sigue";
  });
  const inicio = primera === -1 ? turnos.length : primera;
  return {
    anteriores: turnos.slice(0, inicio),
    proximas: turnos.slice(inicio, inicio + A_LA_VISTA),
    siguientes: turnos.slice(inicio + A_LA_VISTA),
  };
}
