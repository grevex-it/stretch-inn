// Los meses de Reportes (0028): se elige un mes; el actual va hasta hoy y los anteriores, enteros.
// Un mes es "AAAA-MM"; las fechas, "AAAA-MM-DD" en la zona del centro.

/** El mes de una fecha. */
export function mesDe(fecha: string): string {
  return fecha.slice(0, 7);
}

/** El mes `pasos` meses después (negativo: antes). */
export function moverMes(mes: string, pasos: number): string {
  const [anio = 0, numero = 1] = mes.split("-").map(Number);
  return new Date(Date.UTC(anio, numero - 1 + pasos, 1)).toISOString().slice(0, 7);
}

/** Del primero al último día del mes, o hasta hoy si es el mes de hoy. */
export function periodoDelMes(mes: string, hoy: string): { desde: string; hasta: string } {
  const [anio = 0, numero = 1] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, numero, 0)).toISOString().slice(0, 10);
  return { desde: `${mes}-01`, hasta: mes === mesDe(hoy) ? hoy : ultimo };
}

/** «Diciembre 2026». */
export function nombreDelMes(mes: string): string {
  const texto = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${mes}-01T00:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(" de ", " ");
}

/** «Dic»: el mes corto, para el eje del gráfico. */
export function mesCorto(mes: string): string {
  const texto = new Intl.DateTimeFormat("es-AR", { month: "short", timeZone: "UTC" })
    .format(new Date(`${mes}-01T00:00:00Z`))
    .replace(".", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Los `cuantos` meses que terminan en `mes`, del más viejo al más nuevo. */
export function ultimosMeses(mes: string, cuantos: number): string[] {
  return Array.from({ length: cuantos }, (_, i) => moverMes(mes, i - cuantos + 1));
}

/** Los parámetros de GET /reportes para ese mes y esas sedes. */
export function parametrosDelMes(mes: string, hoy: string, sedes: string[]): string {
  const { desde, hasta } = periodoDelMes(mes, hoy);
  return new URLSearchParams({ desde, hasta, sedes: sedes.join(",") }).toString();
}
