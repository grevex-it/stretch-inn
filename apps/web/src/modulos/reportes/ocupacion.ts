// La ocupación de la semana (0028), a partir de las clases fijas de la sede: una fila por horario
// (hora y nombre), una columna por día con clases, y lo que conviene mirar.
import type { Clase } from "@app/contratos";

export interface Celda {
  inscriptos: number;
  cupo: number;
}
export interface Horario {
  hora: string;
  nombre: string;
  dias: Map<number, Celda>;
  inscriptos: number;
  cupo: number;
}
export interface Ocupacion {
  dias: number[];
  horarios: Horario[];
  inscriptos: number;
  cupo: number;
}

export const DIAS = ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const DIAS_LARGOS = [
  "",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

export const porcentaje = (inscriptos: number, cupo: number) =>
  cupo === 0 ? 0 : Math.round((inscriptos / cupo) * 100);

function sumar(horario: Horario, clase: Clase) {
  const celda = horario.dias.get(clase.dia) ?? { inscriptos: 0, cupo: 0 };
  horario.dias.set(clase.dia, {
    inscriptos: celda.inscriptos + clase.inscriptos,
    cupo: celda.cupo + clase.cupo,
  });
  horario.inscriptos += clase.inscriptos;
  horario.cupo += clase.cupo;
}

export function ocupacionDe(clases: readonly Clase[]): Ocupacion {
  const horarios = new Map<string, Horario>();
  for (const clase of clases.filter((c) => c.activa)) {
    const clave = `${clase.hora} ${clase.nombre}`;
    const horario = horarios.get(clave) ?? {
      hora: clase.hora,
      nombre: clase.nombre,
      dias: new Map<number, Celda>(),
      inscriptos: 0,
      cupo: 0,
    };
    sumar(horario, clase);
    horarios.set(clave, horario);
  }
  const lista = [...horarios.values()].sort(
    (a, b) => a.hora.localeCompare(b.hora) || a.nombre.localeCompare(b.nombre),
  );
  const dias = [...new Set(lista.flatMap((h) => [...h.dias.keys()]))].sort((a, b) => a - b);
  return {
    dias,
    horarios: lista,
    inscriptos: lista.reduce((t, h) => t + h.inscriptos, 0),
    cupo: lista.reduce((t, h) => t + h.cupo, 0),
  };
}

/** Las horas de los horarios llenos todos sus días, sin repetir. */
export function siempreLlenos(ocupacion: Ocupacion): string[] {
  const llenos = ocupacion.horarios.filter((h) => h.cupo > 0 && h.inscriptos >= h.cupo);
  return [...new Set(llenos.map((h) => h.hora))];
}

/** El horario con más lugares libres en la semana, o null si están todos llenos. */
export function masLibre(ocupacion: Ocupacion): Horario | null {
  let mejor: Horario | null = null;
  for (const h of ocupacion.horarios) {
    if (h.cupo - h.inscriptos > (mejor ? mejor.cupo - mejor.inscriptos : 0)) mejor = h;
  }
  return mejor;
}

/** El tono de la celda, de 0 (con lugar) a 3 (llena). */
export function tono({ inscriptos, cupo }: Celda): 0 | 1 | 2 | 3 {
  const parte = porcentaje(inscriptos, cupo);
  return parte >= 100 ? 3 : parte >= 80 ? 2 : parte >= 50 ? 1 : 0;
}

/** Una clase típica del horario: los fijos y el cupo promedio de sus días, redondeados. */
export function porClase(horario: Horario): Celda {
  const clases = Math.max(1, horario.dias.size);
  return {
    inscriptos: Math.round(horario.inscriptos / clases),
    cupo: Math.round(horario.cupo / clases),
  };
}

export type Nivel = "lleno" | "buena" | "con-lugares";
export const NIVELES: { nivel: Nivel; nombre: string }[] = [
  { nivel: "lleno", nombre: "Lleno" },
  { nivel: "buena", nombre: "Buena" },
  { nivel: "con-lugares", nombre: "Con lugares" },
];

/** Lleno al tope del cupo; buena desde las tres cuartas partes; si no, con lugares. */
export function nivel({ inscriptos, cupo }: Celda): Nivel {
  const parte = porcentaje(inscriptos, cupo);
  return parte >= 100 ? "lleno" : parte >= 75 ? "buena" : "con-lugares";
}
