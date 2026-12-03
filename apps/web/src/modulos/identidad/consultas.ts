// Datos del equipo del centro (ver docs/decisiones/0017). Todo pasa por la API con TanStack Query.
import { useConsultaDelOrigen, useMutacionDelOrigen } from "../../base/origen.ts";
import {
  altaHecha,
  claveGenerada,
  paginaDeEquipo,
  paginaDeRoles,
  type PedidoDeAlta,
} from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { consultar, enviar, enviarYLeer, type Origen } from "../../base/api.ts";

/** Toda consulta del equipo cuelga de esta clave: un cambio las vuelve a pedir todas. */
export const EQUIPO = ["equipo"] as const;

export function useEquipo(pagina: number) {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, pagina],
    queryFn: (origen) => consultar(`/equipo?pagina=${String(pagina)}`, paginaDeEquipo, origen),
    placeholderData: (anterior) => anterior,
  });
}

/** Los roles para dar en un alta. Una página alcanza mientras un centro no tenga más de 50. */
export function useRoles() {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, "roles"],
    queryFn: (origen) => consultar("/equipo/roles?pagina=1", paginaDeRoles, origen),
  });
}

/** Después de cualquier cambio se vuelve a pedir la lista. */
function useCambioDelEquipo<Datos, Resultado>(
  cambiar: (datos: Datos, origen: Origen) => Promise<Resultado>,
) {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: cambiar,
    onSuccess: () => cliente.invalidateQueries({ queryKey: EQUIPO }),
  });
}

export const useDarDeAlta = () =>
  useCambioDelEquipo((datos: PedidoDeAlta, origen) =>
    enviarYLeer("POST", "/equipo", altaHecha, datos, origen),
  );

export const useNuevaClave = () =>
  useCambioDelEquipo((usuarioId: string, origen) =>
    enviarYLeer("POST", `/equipo/${usuarioId}/clave`, claveGenerada, undefined, origen),
  );

export const useBloquear = () =>
  useCambioDelEquipo((usuarioId: string, origen) =>
    enviar("PUT", `/equipo/${usuarioId}/bloqueo`, undefined, origen),
  );

export const useReactivar = () =>
  useCambioDelEquipo((usuarioId: string, origen) =>
    enviar("DELETE", `/equipo/${usuarioId}/bloqueo`, undefined, origen),
  );
