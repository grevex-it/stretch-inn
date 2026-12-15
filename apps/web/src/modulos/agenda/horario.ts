// El horario fijo de una sede como grilla día × hora (0028): las columnas son de lunes a sábado
// (y el domingo si tiene clases) y las filas, las horas en que hay alguna clase activa.
import type { Clase } from "@app/contratos";

export const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
/** Para «Todos los martes»: el día en plural. */
const DIAS_PLURALES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"];

export interface Horario {
  dias: number[];
  horas: string[];
  clasesEn: (dia: number, hora: string) => Clase[];
}

/** La hora como HH:MM, aunque la API la mande con segundos. */
function horaDe(clase: Pick<Clase, "hora">): string {
  return clase.hora.slice(0, 5);
}

export function horarioDe(clases: Clase[]): Horario {
  const activas = clases.filter((clase) => clase.activa);
  const dias = [1, 2, 3, 4, 5, 6];
  if (activas.some((clase) => clase.dia === 7)) dias.push(7);
  const horas = [...new Set(activas.map(horaDe))].sort();
  const porCelda = new Map<string, Clase[]>();
  for (const clase of activas) {
    const clave = `${String(clase.dia)} ${horaDe(clase)}`;
    porCelda.set(clave, [...(porCelda.get(clave) ?? []), clase]);
  }
  return {
    dias,
    horas,
    clasesEn: (dia, hora) => porCelda.get(`${String(dia)} ${hora}`) ?? [],
  };
}

export function estaLlena(clase: Pick<Clase, "inscriptos" | "cupo">): boolean {
  return clase.inscriptos >= clase.cupo;
}

export function contar(cantidad: number, singular: string, plural: string): string {
  return `${String(cantidad)} ${cantidad === 1 ? singular : plural}`;
}

/** Cuántas clases activas hay, y de ellas cuántas con lugar y cuántas llenas. */
export function cuentasDelHorario(clases: Clase[]) {
  const activas = clases.filter((clase) => clase.activa);
  const llenas = activas.filter(estaLlena).length;
  return { clases: activas.length, llenas, conLugar: activas.length - llenas };
}

/** «Todos los martes · 08:00 · 60 min». */
export function cuandoEs(clase: Clase): string {
  const dia = DIAS_PLURALES[clase.dia - 1] ?? "";
  return `Todos los ${dia} · ${horaDe(clase)} · ${String(clase.duracionMinutos)} min`;
}
