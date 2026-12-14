// Lo que Hoy pide además de las clases (0028): quién falta y recupera (asistencia), las cuotas
// sin pagar de la sede (abonos), los alumnos con datos incompletos (personas) y lo que hay que
// pagar (gastos). Cada una solo con su permiso; si falla, Hoy sigue sin ella.
import { diaDeAsistencia, paginaDeAlumnos, paginaDeImpagas, paginaParaPagar } from "@app/contratos";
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

/** Sin celular o sin la ficha médica firmada (0022), la primera página. */
export function useIncompletos(activo: boolean) {
  const ruta = "/alumnos?incompletos=si&pagina=1";
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, paginaDeAlumnos, origen),
  });
}

export function useParaPagar(sede: string, activo: boolean) {
  const ruta = `/gastos/vencimientos?sede=${sede}&pagina=1`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, paginaParaPagar, origen),
  });
}
