// Las cuotas sin pagar de una sede (GET /abonos/cuotas/impagas), la más vieja primero: las usan
// Deudores de Cobranza y el panel del Resumen, con la misma consulta.
import { paginaDeImpagas, type PaginaDeImpagas } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";

const DIA = 86_400_000;

export type Cuota = PaginaDeImpagas["elementos"][number];

/** Días entre dos fechas AAAA-MM-DD, sin horas ni zona. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA));
}

export function nombreDelDeudor(cuota: Cuota): string {
  return cuota.alumno
    ? `${cuota.alumno.apellido}, ${cuota.alumno.nombre}`
    : "Alumno que ya no está";
}

/** Las iniciales como se dicen: primero el nombre, después el apellido. */
export function inicialesDelDeudor(cuota: Cuota): string {
  if (!cuota.alumno) return "?";
  const { nombre, apellido } = cuota.alumno;
  return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
}

export function etiquetaDeDias(dias: number): string {
  return dias === 1 ? "Vencida hace 1 día" : `Vencida hace ${String(dias)} días`;
}

export function useImpagas(sede: string) {
  const ruta = `/abonos/cuotas/impagas?sede=${sede}&pagina=1`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen) => consultar(ruta, paginaDeImpagas, origen),
  });
}
