// La planilla de una fecha. Todo pasa por la API con TanStack Query.
import { planillaDeAsistencia, type PlanillaDeAsistencia } from "@app/contratos";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { consultar, ErrorDeApi } from "../../base/api.ts";
import { useSesion } from "../../base/sesion.ts";

const PLANILLAS = ["asistencia", "planilla"] as const;
let visitas = 0;

/**
 * Las claves llevan el centro y la sede, y además la visita a la pantalla: la sesión no dice quién
 * es, y así lo que quedó de una visita anterior (quizá de otra persona) no se lee ni se pisa.
 */
export function useClaveDePlanilla() {
  const centro = useSesion().data?.centroActivo;
  const [visita] = useState(() => (visitas += 1));
  return (fecha: string) => [...PLANILLAS, visita, centro?.id, centro?.sedeActiva, fecha] as const;
}

/** Lo que queda de una página: sus datos o, si la API la negó, solo el motivo. */
export type PaginaConsultada = PlanillaDeAsistencia | { negada: ErrorDeApi };

/** Sin permiso, o ya no existe para quien consulta (la API contesta 404 a lo ajeno). */
const NEGADA = new Set([403, 404]);

/**
 * La negativa reemplaza a los datos en vez de sumarse como error: así no quedan nombres cacheados,
 * ni vuelven si después se corta la conexión.
 */
async function pedirPagina(fecha: string, pagina: number): Promise<PaginaConsultada> {
  try {
    return await consultar(
      `/asistencia/fechas/${fecha}?pagina=${String(pagina)}`,
      planillaDeAsistencia,
    );
  } catch (error) {
    if (error instanceof ErrorDeApi && NEGADA.has(error.estado)) return { negada: error };
    throw error;
  }
}

/** Una página de la planilla. Al paginar se sigue viendo la anterior hasta que llega la nueva. */
export function usePlanilla(fecha: string, clave: QueryKey) {
  const [pagina, alIrA] = useState(1);
  const cliente = useQueryClient();
  const { data, error, isPending } = useQuery({
    queryKey: [...clave, pagina],
    queryFn: () => pedirPagina(fecha, pagina),
    placeholderData: (anterior) => anterior,
  });
  const negada = data && "negada" in data ? data.negada : null;
  // Quien perdió el acceso tampoco conserva las otras páginas ni las otras fechas ya vistas.
  useEffect(() => {
    if (negada) cliente.removeQueries({ queryKey: PLANILLAS, type: "inactive" });
  }, [cliente, negada]);
  return {
    planilla: data && !("negada" in data) ? data : undefined,
    error: negada ?? error,
    cargando: isPending,
    alIrA,
  };
}
