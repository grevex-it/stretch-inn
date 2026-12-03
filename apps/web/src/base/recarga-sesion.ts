// La transición es de la pestaña. Mientras se confirma, solo se puede pedir la sesión.
import { estadoDeSesion, type EstadoDeSesion } from "@app/contratos";
import { skipToken, useQuery, type QueryClient } from "@tanstack/react-query";
import { consultar, enviar, ErrorDeApi, type Origen } from "./api.ts";

export const CLAVE_DE_SESION = ["sesion"] as const;
const CLAVE_DE_TRANSICION = ["transicion-de-centro"] as const;

interface Transicion {
  fase: "lista" | "eligiendo" | "leyendo" | "fallo";
  revision: number;
  rechazo?: { origen: Origen; error: Error };
  falla?: Error;
}

const INICIAL: Transicion = { fase: "lista", revision: 0 };

export function transicionDe(cliente: QueryClient): Transicion {
  return cliente.getQueryData<Transicion>(CLAVE_DE_TRANSICION) ?? INICIAL;
}

/** Espera a que se confirme o se descarte el montaje, incluso si hay que reintentar el GET. */
export function esperarMontaje(
  cliente: QueryClient,
  activo: () => boolean,
  signal: AbortSignal,
): Promise<void> {
  const esperando = () => !signal.aborted && activo() && transicionDe(cliente).fase !== "lista";
  if (!esperando()) return Promise.resolve();
  return new Promise((resolver) => {
    const comprobar = () => {
      if (esperando()) return;
      dejarDeEscuchar();
      signal.removeEventListener("abort", comprobar);
      resolver();
    };
    const dejarDeEscuchar = cliente.getQueryCache().subscribe(comprobar);
    signal.addEventListener("abort", comprobar, { once: true });
  });
}

export function useTransicion(): Transicion {
  return (
    useQuery<Transicion>({
      queryKey: CLAVE_DE_TRANSICION,
      initialData: INICIAL,
      queryFn: skipToken,
    }).data ?? INICIAL
  );
}

export function perteneceA(origen: Origen, sesion: EstadoDeSesion | null | undefined) {
  return (
    origen.sesionId === sesion?.sesionId && origen.centroId === (sesion.centroActivo?.id ?? null)
  );
}

async function pedirSesion({ signal }: { signal: AbortSignal }): Promise<EstadoDeSesion | null> {
  try {
    return await consultar("/sesion", estadoDeSesion, undefined, signal);
  } catch (error) {
    if (error instanceof ErrorDeApi && error.estado === 401) return null;
    throw error;
  }
}

export const consultaDeSesion = { queryKey: CLAVE_DE_SESION, queryFn: pedirSesion };

function fijar(cliente: QueryClient, transicion: Transicion) {
  cliente.setQueryData(CLAVE_DE_TRANSICION, transicion);
}

export function esConsultaDeNegocio({ queryKey }: { queryKey: readonly unknown[] }) {
  return queryKey[0] !== CLAVE_DE_SESION[0] && queryKey[0] !== CLAVE_DE_TRANSICION[0];
}

async function bloquear(cliente: QueryClient, fase: "eligiendo" | "leyendo") {
  const { revision } = transicionDe(cliente);
  fijar(cliente, { fase, revision });
  // Cancela la generación anterior aunque su fetch ignore el abort.
  await cliente.cancelQueries({ queryKey: CLAVE_DE_SESION });
  await cliente.cancelQueries({ predicate: esConsultaDeNegocio });
}

async function confirmar(cliente: QueryClient) {
  const { revision, rechazo } = transicionDe(cliente);
  fijar(cliente, { fase: "leyendo", revision, ...(rechazo && { rechazo }) });
  try {
    const sesion = await cliente.query({
      ...consultaDeSesion,
      staleTime: 0,
      retry: false,
      networkMode: "always",
    });
    const conservaOrigen = rechazo !== undefined && perteneceA(rechazo.origen, sesion);
    fijar(cliente, {
      fase: "lista",
      revision: conservaOrigen ? revision : revision + 1,
      ...(conservaOrigen && { rechazo }),
    });
  } catch (error) {
    const falla = error instanceof Error ? error : new Error("No se pudo confirmar el centro.");
    fijar(cliente, { fase: "fallo", revision, falla, ...(rechazo && { rechazo }) });
  }
}

export async function reintentarConfirmacion(cliente: QueryClient) {
  if (transicionDe(cliente).fase === "fallo") await confirmar(cliente);
}

export async function confirmarCambioRemoto(cliente: QueryClient) {
  if (transicionDe(cliente).fase !== "lista") return;
  await bloquear(cliente, "leyendo");
  await confirmar(cliente);
}

export async function seleccionarCentro(cliente: QueryClient, origen: Origen, centroId: string) {
  if (origen.vigente?.() === false || transicionDe(cliente).fase !== "lista") return;
  await bloquear(cliente, "eligiendo");
  try {
    // Este PUT inició la transición; conserva el par de la pantalla que lo pidió.
    await enviar(
      "PUT",
      "/sesion/centro",
      { centroId },
      {
        sesionId: origen.sesionId,
        centroId: origen.centroId,
      },
    );
  } catch (error) {
    if (
      error instanceof ErrorDeApi &&
      error.estado >= 400 &&
      error.estado < 500 &&
      error.estado !== 412 &&
      error.estado !== 408
    ) {
      fijar(cliente, { ...transicionDe(cliente), rechazo: { origen, error } });
    }
  }
  await confirmar(cliente);
}
