// Cómo viene un vencimiento contra el anterior del mismo concepto (0028): «igual que nov.»,
// «↑ 8% vs nov.» o «↓ 5% vs nov.». Es solo para mostrar: el porcentaje se redondea al entero.
const MESES = [
  "ene.",
  "feb.",
  "mar.",
  "abr.",
  "may.",
  "jun.",
  "jul.",
  "ago.",
  "sept.",
  "oct.",
  "nov.",
  "dic.",
];

export function comoViene(
  monto: number,
  anterior: { monto: number; venceEl: string } | null,
): string | null {
  if (anterior === null) return null;
  const mes = MESES[Number(anterior.venceEl.slice(5, 7)) - 1] ?? "";
  if (monto === anterior.monto) return `igual que ${mes}`;
  const cambio = Math.round((Math.abs(monto - anterior.monto) * 100) / anterior.monto);
  return `${monto > anterior.monto ? "↑" : "↓"} ${String(cambio)}% vs ${mes}`;
}

/** «15/12». */
export const diaYMes = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;
