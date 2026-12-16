// Lo que Hoy pide además de las clases (0028): quién falta y recupera (asistencia), las cuotas
// sin pagar de quienes vienen hoy (abonos), los alumnos con datos incompletos y los que cumplen
// años (personas) y lo que hay que pagar (gastos). Cada una solo con su permiso; si falla, Hoy sigue sin ella.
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

/** «Cobrar hoy»: las impagas de los alumnos con clase hoy en la sede. */
export function useCobrarHoy(sede: string, hoy: string, activo: boolean) {
  const ruta = `/abonos/cuotas/impagas?sede=${sede}&pagina=1&vienen=${hoy}`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, paginaDeImpagas, origen),
  });
}

/** Sin celular o sin la ficha médica firmada (0022), la primera página. */
export function useIncompletos(activo: boolean, pagina = 1) {
  const ruta = `/alumnos?incompletos=si&pagina=${String(pagina)}`;
  return useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: activo,
    queryFn: (origen) => consultar(ruta, paginaDeAlumnos, origen),
  });
}

/** Los que cumplen años hoy (mes y día de `hoy`, AAAA-MM-DD). */
export function useCumpleanos(hoy: string, activo: boolean) {
  const ruta = `/alumnos?cumplen=${hoy.slice(5)}&pagina=1`;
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
