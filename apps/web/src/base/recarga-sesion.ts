// Al cambiar de contexto, la pestaña solo puede pedir la sesión hasta confirmar el cambio.
import { estadoDeSesion, type EstadoDeSesion } from "@app/contratos";
import { skipToken, useQuery, type QueryClient } from "@tanstack/react-query";
import { consultar, enviar, ErrorDeApi, type Origen } from "./api.ts";

export const CLAVE_DE_SESION = ["sesion"] as const;
const CLAVE_DE_TRANSICION = ["transicion-de-contexto"] as const;

export type AmbitoDeSeleccion = "centro" | "sede";

interface RechazoDelContexto {
  origen: Origen;
  sedeAnterior: string | undefined;
  error: Error;
}

interface Transicion {
  ambito: AmbitoDeSeleccion;
  fase: "lista" | "eligiendo" | "leyendo" | "fallo";
  revision: number;
  rechazo?: RechazoDelContexto;
  falla?: Error;
}

const INICIAL: Transicion = { ambito: "centro", fase: "lista", revision: 0 };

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

export function conservaContexto(
  { origen, sedeAnterior }: RechazoDelContexto,
  sesion: EstadoDeSesion | null | undefined,
): boolean {
  return (
    perteneceA(origen, sesion) &&
    (sedeAnterior === undefined || sedeAnterior === sesion?.centroActivo?.sedeActiva)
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

async function bloquear(
  cliente: QueryClient,
  fase: "eligiendo" | "leyendo",
  ambito: AmbitoDeSeleccion,
) {
  const { revision } = transicionDe(cliente);
  fijar(cliente, { ambito, fase, revision });
  // Cancela la generación anterior aunque su fetch ignore el abort.
  await cliente.cancelQueries({ queryKey: CLAVE_DE_SESION });
  await cliente.cancelQueries({ predicate: esConsultaDeNegocio });
}

async function confirmar(cliente: QueryClient) {
  const transicion = transicionDe(cliente);
  const { ambito, revision, rechazo } = transicion;
  fijar(cliente, { ...transicion, fase: "leyendo" });
  try {
    const sesion = await cliente.query({
      ...consultaDeSesion,
      staleTime: 0,
      retry: false,
      networkMode: "always",
    });
    const conservaMontaje = rechazo !== undefined && conservaContexto(rechazo, sesion);
    fijar(cliente, {
      ambito,
      fase: "lista",
      revision: conservaMontaje ? revision : revision + 1,
      ...(conservaMontaje && { rechazo }),
    });
  } catch (error) {
    const falla = error instanceof Error ? error : new Error("No se pudo confirmar la sesión.");
    fijar(cliente, { ...transicion, fase: "fallo", falla });
  }
}

export async function reintentarConfirmacion(cliente: QueryClient) {
  if (transicionDe(cliente).fase === "fallo") await confirmar(cliente);
}

export async function confirmarCambioRemoto(cliente: QueryClient) {
  if (transicionDe(cliente).fase !== "lista") return;
  await bloquear(cliente, "leyendo", "centro");
  await confirmar(cliente);
}

function rechazoDefinitivo(error: unknown): error is ErrorDeApi {
  return (
    error instanceof ErrorDeApi &&
    error.estado >= 400 &&
    error.estado < 500 &&
    error.estado !== 412 &&
    error.estado !== 408
  );
}

export async function seleccionarContexto(
  cliente: QueryClient,
  origen: Origen,
  ambito: AmbitoDeSeleccion,
  destino: string,
) {
  if (origen.vigente?.() === false || transicionDe(cliente).fase !== "lista") return;
  const anterior = cliente.getQueryData<EstadoDeSesion | null>(CLAVE_DE_SESION);
  const sedeAnterior = ambito === "sede" ? anterior?.centroActivo?.sedeActiva : undefined;
  const cuerpo = ambito === "sede" ? { sede: destino } : { centroId: destino };
  await bloquear(cliente, "eligiendo", ambito);
  try {
    // El selector conserva el origen de la pantalla que inició el cambio.
    await enviar("PUT", `/sesion/${ambito}`, cuerpo, {
      sesionId: origen.sesionId,
      centroId: origen.centroId,
    });
  } catch (error) {
    if (rechazoDefinitivo(error)) {
      fijar(cliente, { ...transicionDe(cliente), rechazo: { origen, sedeAnterior, error } });
    }
  }
  await confirmar(cliente);
}
