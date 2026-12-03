// Roles a medida, catálogo y permisos de cada persona (ver docs/decisiones/0007). Todo pasa por la
// API con TanStack Query; cualquier cambio vuelve a pedir lo del equipo.
import { useConsultaDelOrigen, useMutacionDelOrigen } from "../../base/origen.ts";
import {
  catalogoDePermisos,
  fichaDeRol,
  paginaDeRoles,
  permisosDeIntegrante,
  rolCreado,
  rolEditado,
  type PedidoDeAjuste,
  type PedidoDeAsignacion,
} from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { consultar, enviar, enviarYLeer, type Origen } from "../../base/api.ts";
import { EQUIPO } from "./consultas.ts";

export function useCatalogo() {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, "catalogo"],
    queryFn: (origen) => consultar("/equipo/catalogo", catalogoDePermisos, origen),
    staleTime: Infinity,
  });
}

export function useListaDeRoles(pagina: number) {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, "roles", pagina],
    queryFn: (origen) => consultar(`/equipo/roles?pagina=${String(pagina)}`, paginaDeRoles, origen),
    placeholderData: (anterior) => anterior,
  });
}

export function useFichaDeRol(rolId: string | undefined) {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, "rol", rolId],
    queryFn: (origen) => consultar(`/equipo/roles/${rolId ?? ""}`, fichaDeRol, origen),
    enabled: rolId !== undefined,
  });
}

export function usePermisosDe(usuarioId: string) {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, usuarioId, "permisos"],
    queryFn: (origen) => consultar(`/equipo/${usuarioId}/permisos`, permisosDeIntegrante, origen),
  });
}

function useCambio<Datos>(cambiar: (datos: Datos, origen: Origen) => Promise<unknown>) {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: cambiar,
    onSuccess: () => cliente.invalidateQueries({ queryKey: EQUIPO }),
  });
}

/** Sin id crea el rol; con id y versión, lo edita (409 si alguien lo cambió mientras tanto). */
export interface RolAGuardar {
  id?: string;
  version?: number;
  nombre: string;
  permisos: string[];
}

export const useGuardarRol = () =>
  useCambio(({ id, version, ...rol }: RolAGuardar, origen) =>
    id === undefined || version === undefined
      ? enviarYLeer("POST", "/equipo/roles", rolCreado, rol, origen)
      : enviarYLeer("PUT", `/equipo/roles/${id}`, rolEditado, { ...rol, version }, origen),
  );

export const useBorrarRol = () =>
  useCambio((rolId: string, origen) =>
    enviar("DELETE", `/equipo/roles/${rolId}`, undefined, origen),
  );

export const useAsignar = (usuarioId: string) =>
  useCambio((asignacion: PedidoDeAsignacion, origen) =>
    enviar("POST", `/equipo/${usuarioId}/asignaciones`, asignacion, origen),
  );

export const useQuitarAsignacion = (usuarioId: string) =>
  useCambio(({ sedeId, rolId }: PedidoDeAsignacion, origen) =>
    enviar("DELETE", `/equipo/${usuarioId}/asignaciones/${sedeId}/${rolId}`, undefined, origen),
  );

export const useAjustar = (usuarioId: string) =>
  useCambio((ajuste: PedidoDeAjuste, origen) =>
    enviar("PUT", `/equipo/${usuarioId}/ajustes`, ajuste, origen),
  );

export const useQuitarAjuste = (usuarioId: string) =>
  useCambio(({ sedeId, permiso }: Omit<PedidoDeAjuste, "tipo">, origen) =>
    enviar("DELETE", `/equipo/${usuarioId}/ajustes/${sedeId}/${permiso}`, undefined, origen),
  );
