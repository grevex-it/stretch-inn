// Cliente de TanStack Query del panel. Si cualquier pedido responde que la sesión terminó, el
// panel vuelve al login sin que cada pantalla lo tenga que manejar.
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ErrorDeApi } from "./api.ts";

import { CLAVE_DE_SESION, confirmarCambioRemoto, esConsultaDeNegocio } from "./recarga-sesion.ts";

export { CLAVE_DE_SESION } from "./recarga-sesion.ts";

/** Borra todo lo pedido con la sesión que había, también lo que esté en camino. */
function olvidarDatos(cliente: QueryClient): void {
  cliente.removeQueries({ predicate: esConsultaDeNegocio });
}

/**
 * Quita los cambios en pausa para que la reconexión no los reanude. Los que ya salieron
 * conservan su origen, aun si la respuesta llega después del desmontaje.
 */
export function descartarCambios(cliente: QueryClient): void {
  cliente.getMutationCache().clear();
}

/** Sin sesión: se olvidan los datos del centro y la sesión queda en null (muestra el login). */
export function olvidarSesion(cliente: QueryClient): void {
  void cliente.cancelQueries({ queryKey: CLAVE_DE_SESION });
  olvidarDatos(cliente);
  descartarCambios(cliente);
  cliente.setQueryData(CLAVE_DE_SESION, null);
}

export function crearClienteDeConsultas({ reintentar = true } = {}): QueryClient {
  const alFallar = (error: Error) => {
    if (!(error instanceof ErrorDeApi) || error.origen?.vigente?.() === false) return;
    if (error.estado === 401) olvidarSesion(cliente);
    // En otra pestaña entraron de nuevo: al releer la sesión, la puerta lo avisa.
    if (
      error.estado === 412 &&
      (error.codigo === "centro-cambiado" || error.codigo === "sesion-cambiada")
    ) {
      void confirmarCambioRemoto(cliente);
    }
  };
  const cliente: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: alFallar }),
    mutationCache: new MutationCache({ onError: alFallar }),
    defaultOptions: {
      queries: {
        // Un 4xx no se arregla reintentando; un corte de red, a veces sí.
        retry: (intentos, error) =>
          reintentar && intentos < 2 && !(error instanceof ErrorDeApi && error.estado >= 400),
        refetchOnWindowFocus: true,
      },
    },
  });
  return cliente;
}
