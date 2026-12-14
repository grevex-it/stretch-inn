// Lo que Hoy pide además de las clases (0028): quién falta y recupera (asistencia) y las cuotas
// sin pagar de la sede (abonos). Cada una solo con su permiso; si falla, Hoy sigue sin ella.
import { diaDeAsistencia, paginaDeImpagas } from "@app/contratos";
import { consultar } from "../api.ts";
import { useConsultaDelOrigen } from "../origen.ts";

export function useDiaDeAsistencia(sede: string, fecha: string, activo: boolean) {
  const ruta = `/asistencia/dia?sede=${sede}&fecha=${fecha}`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, diaDeAsistencia, origen),
  });
}

export function useCuotasSinPagar(sede: string, activo: boolean) {
  const ruta = `/abonos/cuotas/impagas?sede=${sede}&pagina=1`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, paginaDeImpagas, origen),
  });
}
