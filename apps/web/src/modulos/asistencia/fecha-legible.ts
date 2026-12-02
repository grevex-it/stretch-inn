// Un día de la API (AAAA-MM-DD, ya en la fecha local del centro) como se lee: dd/mm/aaaa.
const DIA = new Intl.DateTimeFormat("es-AR", {
  // Es un día, no un instante: en UTC para que ninguna zona lo corra.
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function fechaLegible(dia: string) {
  return DIA.format(new Date(dia));
}
