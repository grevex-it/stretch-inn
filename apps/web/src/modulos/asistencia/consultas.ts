// La planilla de una fecha. Todo pasa por la API con TanStack Query.
import { planillaDeAsistencia } from "@app/contratos";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { consultar } from "../../base/api.ts";
import { useSesion } from "../../base/sesion.ts";

/** Las claves llevan el centro y la sede: cambiar cualquiera cambia qué datos se ven. */
export function useClaveDePlanilla() {
  const centro = useSesion().data?.centroActivo;
  return (fecha: string) =>
    ["asistencia", "planilla", centro?.id, centro?.sedeActiva, fecha] as const;
}

/** Una página de la planilla. Al paginar se sigue viendo la anterior hasta que llega la nueva. */
export function usePlanilla(fecha: string) {
  const [pagina, alIrA] = useState(1);
  const claveDe = useClaveDePlanilla();
  const consulta = useQuery({
    queryKey: [...claveDe(fecha), pagina],
    queryFn: () =>
      consultar(`/asistencia/fechas/${fecha}?pagina=${String(pagina)}`, planillaDeAsistencia),
    placeholderData: (anterior) => anterior,
  });
  return { consulta, alIrA };
}
