// La planilla de una fecha. Todo pasa por la API con TanStack Query.
import { planillaDeAsistencia, type PlanillaDeAsistencia } from "@app/contratos";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { consultar, ErrorDeApi, type Origen } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { useSesion } from "../../base/sesion.ts";

const PLANILLAS = ["asistencia", "planilla"] as const;
let visitas = 0;

/**
 * Además del origen de cada consulta, la clave lleva la sede y la visita a esta pantalla.
 * Es el prefijo con el que el guardado identifica las páginas de su planilla.
 */
export function useClaveDePlanilla() {
  const centro = useSesion().data?.centroActivo;
  const [visita] = useState(() => (visitas += 1));
  return (fecha: string) => [...PLANILLAS, visita, centro?.sedeActiva, fecha] as const;
}

/** Lo que queda de una página: sus datos o, si la API la negó, solo el motivo. */
export type PaginaConsultada = PlanillaDeAsistencia | { negada: ErrorDeApi };

/** Sin permiso, o ya no existe para quien consulta (la API contesta 404 a lo ajeno). */
const NEGADA = new Set([403, 404]);

/**
 * La negativa reemplaza a los datos en vez de sumarse como error: así no quedan nombres cacheados,
 * ni vuelven si después se corta la conexión.
 */
async function pedirPagina(
  fecha: string,
  pagina: number,
  origen: Origen,
  signal: AbortSignal,
): Promise<PaginaConsultada> {
  try {
    return await consultar(
      `/asistencia/fechas/${fecha}?pagina=${String(pagina)}`,
      planillaDeAsistencia,
      origen,
      signal,
    );
  } catch (error) {
    if (error instanceof ErrorDeApi && NEGADA.has(error.estado)) return { negada: error };
    throw error;
  }
}

/** Una página de la planilla. Al paginar se sigue viendo la anterior hasta que llega la nueva. */
export function usePlanilla(fecha: string, clave: QueryKey, sede?: string) {
  const [pagina, alIrA] = useState(1);
  const cliente = useQueryClient();
  const { data, error, isPending, isPlaceholderData } = useConsultaDelOrigen({
    queryKey: [...clave, pagina],
    queryFn: (origen, { signal }) => pedirPagina(fecha, pagina, origen, signal),
    placeholderData: (anterior) => anterior,
  });
  const negada = data && "negada" in data ? data.negada : null;
  // Quien perdió el acceso tampoco conserva las otras páginas ni las otras fechas ya vistas.
  useEffect(() => {
    if (negada) cliente.removeQueries({ queryKey: PLANILLAS, type: "inactive" });
  }, [cliente, negada]);
  const planilla = data && !("negada" in data) ? data : undefined;
  const otraSede = planilla !== undefined && sede !== undefined && planilla.fecha.sedeId !== sede;
  return {
    planilla: otraSede ? undefined : planilla,
    otraSede,
    error: negada ?? error,
    cargando: isPending,
    cambiandoDePagina: isPlaceholderData,
    alIrA,
  };
}
