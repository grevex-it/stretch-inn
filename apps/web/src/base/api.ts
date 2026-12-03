// Cliente de la API: el único lugar del panel que hace fetch. Las pantallas lo usan a través de
// TanStack Query (ver AGENTS.md). Las respuestas se validan con @app/contratos.
import { ENCABEZADO_DE_CENTRO, ENCABEZADO_DE_SESION, SIN_CENTRO } from "@app/contratos";
import type { z } from "zod";

/** La API vive en el mismo origen, bajo /api: así la cookie de sesión viaja sola (0017). */
const BASE = "/api";

/** Un error que se le puede mostrar al usuario: el mensaje ya viene en sus palabras. */
export class ErrorDeApi extends Error {
  readonly estado: number;
  readonly codigo: string;
  readonly origen: Origen | undefined;

  constructor(estado: number, codigo: string, mensaje: string, origen?: Origen) {
    super(mensaje);
    this.name = "ErrorDeApi";
    this.estado = estado;
    this.codigo = codigo;
    this.origen = origen;
  }
}

const SIN_CONEXION = "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.";
const ALGO_FALLO = "Algo falló. Probá de nuevo en un rato.";

export interface Origen {
  readonly sesionId: string;
  readonly centroId: string | null;
  readonly vigente?: () => boolean;
  readonly esperarConfirmacion?: () => Promise<void>;
}

function verificarOrigen(origen?: Origen) {
  if (origen?.vigente?.() === false) {
    throw new ErrorDeApi(409, "origen-descartado", "El pedido quedó en el centro anterior.");
  }
}

async function pedido(
  metodo: string,
  ruta: string,
  cuerpo?: unknown,
  origen?: Origen,
  signal?: AbortSignal,
): Promise<Response> {
  verificarOrigen(origen);
  const encabezados: Record<string, string> = {};
  const init: RequestInit = { method: metodo, credentials: "same-origin", headers: encabezados };
  if (signal !== undefined) init.signal = signal;
  if (origen !== undefined) {
    encabezados[ENCABEZADO_DE_SESION] = origen.sesionId;
    encabezados[ENCABEZADO_DE_CENTRO] = origen.centroId ?? SIN_CENTRO;
  }
  if (cuerpo !== undefined) {
    encabezados["content-type"] = "application/json";
    init.body = JSON.stringify(cuerpo);
  }
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, init);
  } catch {
    verificarOrigen(origen);
    throw new ErrorDeApi(0, "sin-conexion", SIN_CONEXION);
  }
  const error = respuesta.ok ? undefined : await errorDe(respuesta, origen);
  if (metodo === "GET" || error !== undefined) verificarOrigen(origen);
  if (error !== undefined) throw error;
  return respuesta;
}

/** La API responde `{ error: { codigo, mensaje } }`; si no, un mensaje genérico. */
async function errorDe(respuesta: Response, origen?: Origen): Promise<ErrorDeApi> {
  const cuerpo: unknown = await respuesta.json().catch(() => undefined);
  if (typeof cuerpo === "object" && cuerpo !== null && "error" in cuerpo) {
    const { error } = cuerpo;
    if (typeof error === "object" && error !== null && "codigo" in error && "mensaje" in error) {
      return new ErrorDeApi(respuesta.status, String(error.codigo), String(error.mensaje), origen);
    }
  }
  return new ErrorDeApi(respuesta.status, "error", ALGO_FALLO, origen);
}

/** Una respuesta que no cumple el contrato es un error, no un dato a medias. */
async function leer<T>(respuesta: Response, esquema: z.ZodType<T>): Promise<T> {
  const resultado = esquema.safeParse(await respuesta.json().catch(() => undefined));
  if (!resultado.success) {
    throw new ErrorDeApi(respuesta.status, "respuesta-invalida", ALGO_FALLO);
  }
  return resultado.data;
}

/** GET validado con el contrato. */
export async function consultar<T>(
  ruta: string,
  esquema: z.ZodType<T>,
  origen?: Origen,
  signal?: AbortSignal,
): Promise<T> {
  const datos = await leer(await pedido("GET", ruta, undefined, origen, signal), esquema);
  verificarOrigen(origen);
  return datos;
}

/** Una escritura que ya salió conserva su resultado mientras se confirma el montaje. */
async function confirmarEscritura(origen?: Origen): Promise<void> {
  await origen?.esperarConfirmacion?.();
  verificarOrigen(origen);
}

/** POST o PUT cuya respuesta hace falta (una clave temporal, por ejemplo), validada. */
export async function enviarYLeer<T>(
  metodo: "POST" | "PUT",
  ruta: string,
  esquema: z.ZodType<T>,
  cuerpo?: unknown,
  origen?: Origen,
): Promise<T> {
  const datos = await leer(await pedido(metodo, ruta, cuerpo, origen), esquema);
  await confirmarEscritura(origen);
  return datos;
}

/** POST, PUT o DELETE. La respuesta se ignora: las pantallas vuelven a consultar lo que cambió. */
export async function enviar(
  metodo: "POST" | "PUT" | "DELETE",
  ruta: string,
  cuerpo?: unknown,
  origen?: Origen,
): Promise<void> {
  await pedido(metodo, ruta, cuerpo, origen);
  await confirmarEscritura(origen);
}
