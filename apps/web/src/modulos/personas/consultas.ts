// Datos de los alumnos del centro (ver docs/decisiones/0011). Todo pasa por la API con TanStack
// Query.
import { useConsultaDelOrigen, useMutacionDelOrigen } from "../../base/origen.ts";
import {
  alumno,
  alumnoCreado,
  alumnoEditado,
  paginaDeAlumnos,
  paginaDeProfes,
  saludDeAlumno,
  saludGuardada,
  type EdicionDeAlumno,
  type FichaDeAlumno,
  type SaludDeAlumno,
} from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { consultar, enviar, enviarYLeer, type Origen } from "../../base/api.ts";

const ALUMNOS = ["alumnos"] as const;

export interface Filtro {
  pagina: number;
  buscar: string;
  conBajas: boolean;
}

/** `?pagina=N`, y `&buscar=…` y `&bajas=si` solo si hacen falta. */
function rutaDeLaLista({ pagina, buscar, conBajas }: Filtro): string {
  const partes = [`pagina=${String(pagina)}`];
  if (buscar !== "") partes.push(`buscar=${encodeURIComponent(buscar)}`);
  if (conBajas) partes.push("bajas=si");
  return `/alumnos?${partes.join("&")}`;
}

export function useAlumnos(filtro: Filtro) {
  return useConsultaDelOrigen({
    queryKey: [...ALUMNOS, filtro],
    queryFn: (origen) => consultar(rutaDeLaLista(filtro), paginaDeAlumnos, origen),
    placeholderData: (anterior) => anterior,
  });
}

/**
 * Después de cualquier cambio se vuelve a pedir la lista, también si falló: si otra persona
 * cambió la ficha en el medio, la lista trae la versión nueva para volver a editarla.
 */
function useCambioDeAlumnos<Datos, Resultado>(
  cambiar: (datos: Datos, origen: Origen) => Promise<Resultado>,
) {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: cambiar,
    onSettled: () => cliente.invalidateQueries({ queryKey: ALUMNOS }),
  });
}

export const useCrearAlumno = () =>
  useCambioDeAlumnos((ficha: FichaDeAlumno, origen) =>
    enviarYLeer("POST", "/alumnos", alumnoCreado, ficha, origen),
  );

export const useEditarAlumno = () =>
  useCambioDeAlumnos(({ id, ...cambio }: EdicionDeAlumno & { id: string }, origen) =>
    enviarYLeer("PUT", `/alumnos/${id}`, alumnoEditado, cambio, origen),
  );

export const useDarDeBaja = () =>
  useCambioDeAlumnos((id: string, origen) =>
    enviar("PUT", `/alumnos/${id}/baja`, undefined, origen),
  );

export const useReactivar = () =>
  useCambioDeAlumnos((id: string, origen) =>
    enviar("DELETE", `/alumnos/${id}/baja`, undefined, origen),
  );

/** Un alumno por su id: la ficha que queda abierta después del alta. */
export function useAlumno(id: string) {
  return useConsultaDelOrigen({
    queryKey: [...ALUMNOS, "uno", id],
    queryFn: (origen) => consultar(`/alumnos/${id}`, alumno, origen),
  });
}

/**
 * Los integrantes activos del equipo para elegir el profe. Recorre todas las páginas (la API las
 * da de a 50): la primera dice cuántas hay y las demás se piden juntas. Solo con personas.editar.
 */
async function todosLosProfes(origen: Origen) {
  const pagina = (numero: number) =>
    consultar(`/alumnos/profes?pagina=${String(numero)}`, paginaDeProfes, origen);
  const primera = await pagina(1);
  const cuantas = Math.ceil(primera.total / Math.max(primera.porPagina, 1));
  const resto = await Promise.all(
    Array.from({ length: Math.max(cuantas - 1, 0) }, (_, i) => pagina(i + 2)),
  );
  return [primera, ...resto].flatMap((p) => p.elementos);
}

export function useProfes(activo: boolean) {
  return useConsultaDelOrigen({
    queryKey: [...ALUMNOS, "profes"],
    queryFn: todosLosProfes,
    enabled: activo,
  });
}

const salud = (id: string) => [...ALUMNOS, "salud", id];

/** Los antecedentes y patologías del alumno: solo con personas.ver-salud (0019). */
export function useSalud(id: string, activo: boolean) {
  return useConsultaDelOrigen({
    queryKey: salud(id),
    queryFn: (origen) => consultar(`/alumnos/${id}/salud`, saludDeAlumno, origen),
    enabled: activo,
  });
}

/** Guarda con la versión que se vio (0013) y vuelve a pedirlos, también si falló. */
export function useGuardarSalud(id: string) {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: (datos: SaludDeAlumno, origen) =>
      enviarYLeer("PUT", `/alumnos/${id}/salud`, saludGuardada, datos, origen),
    onSettled: () => cliente.invalidateQueries({ queryKey: salud(id) }),
  });
}
