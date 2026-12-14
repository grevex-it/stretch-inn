// Los reportes de varios meses para las series (0028): una consulta por mes, con la misma clave
// que el reporte del mes elegido (ese ya está en caché). Como useConsultaDelOrigen, para varias.
import { reporte, type Reporte } from "@app/contratos";
import { useQueries } from "@tanstack/react-query";
import { consultar } from "../../base/api.ts";
import { useOrigen } from "../../base/origen.ts";
import { useTransicion } from "../../base/recarga-sesion.ts";
import { parametrosDelMes } from "./periodo.ts";

export interface Alcance {
  centro: string;
  sedeActiva: string;
  sedes: string[];
  hoy: string;
}

export function claveDeReporte(alcance: Alcance, parametros: string): unknown[] {
  return ["reportes", alcance.centro, alcance.sedeActiva, parametros];
}

/** El reporte de cada mes, en el mismo orden; undefined mientras no llega o si falló. */
export function useReportesDeMeses(meses: string[], alcance: Alcance): (Reporte | undefined)[] {
  const origen = useOrigen();
  const transicion = useTransicion();
  const consultas = useQueries({
    queries: meses.map((mes) => {
      const parametros = parametrosDelMes(mes, alcance.hoy, alcance.sedes);
      return {
        queryKey: [...claveDeReporte(alcance, parametros), origen.clave],
        enabled: transicion.fase === "lista",
        queryFn: ({ signal }: { signal: AbortSignal }) => {
          signal.throwIfAborted();
          return consultar(`/reportes?${parametros}`, reporte, origen);
        },
      };
    }),
  });
  return consultas.map((consulta) => consulta.data);
}
