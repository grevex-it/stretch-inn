// Cliente de la API: el único lugar del panel que hace fetch. Las pantallas lo usan a través de
// TanStack Query (ver AGENTS.md). Las respuestas se validan con @app/contratos.
import { ENCABEZADO_DE_SESION } from "@app/contratos";
import type { z } from "zod";

/** La API vive en el mismo origen, bajo /api: así la cookie de sesión viaja sola (0017). */
const BASE = "/api";

/** Un error que se le puede mostrar al usuario: el mensaje ya viene en sus palabras. */
export class ErrorDeApi extends Error {
  readonly estado: number;
  readonly codigo: string;

  constructor(estado: number, codigo: string, mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeApi";
    this.estado = estado;
    this.codigo = codigo;
  }
}

const SIN_CONEXION = "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.";
const ALGO_FALLO = "Algo falló. Probá de nuevo en un rato.";

let sesionDelPanel: string | undefined;

/**
 * La sesión que está mostrando esta pestaña: los cambios la nombran y la API los rechaza si la
 * cookie ya es de otra (0017). La fija solo `Puerta`.
 */
export function fijarSesionDelPanel(sesionId: string | undefined): void {
  sesionDelPanel = sesionId;
}

async function pedido(metodo: string, ruta: string, cuerpo?: unknown): Promise<Response> {
  const encabezados: Record<string, string> = {};
  const init: RequestInit = { method: metodo, credentials: "same-origin", headers: encabezados };
  if (metodo !== "GET" && sesionDelPanel !== undefined) {
    encabezados[ENCABEZADO_DE_SESION] = sesionDelPanel;
  }
  if (cuerpo !== undefined) {
    encabezados["content-type"] = "application/json";
    init.body = JSON.stringify(cuerpo);
  }
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, init);
  } catch {
    throw new ErrorDeApi(0, "sin-conexion", SIN_CONEXION);
  }
  if (!respuesta.ok) throw await errorDe(respuesta);
  return respuesta;
}

/** La API responde `{ error: { codigo, mensaje } }`; si no, un mensaje genérico. */
async function errorDe(respuesta: Response): Promise<ErrorDeApi> {
  const cuerpo: unknown = await respuesta.json().catch(() => undefined);
  if (typeof cuerpo === "object" && cuerpo !== null && "error" in cuerpo) {
    const { error } = cuerpo;
    if (typeof error === "object" && error !== null && "codigo" in error && "mensaje" in error) {
      return new ErrorDeApi(respuesta.status, String(error.codigo), String(error.mensaje));
    }
  }
  return new ErrorDeApi(respuesta.status, "error", ALGO_FALLO);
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
export async function consultar<T>(ruta: string, esquema: z.ZodType<T>): Promise<T> {
  return leer(await pedido("GET", ruta), esquema);
}

/** POST o PUT cuya respuesta hace falta (una clave temporal, por ejemplo), validada. */
export async function enviarYLeer<T>(
  metodo: "POST" | "PUT",
  ruta: string,
  esquema: z.ZodType<T>,
  cuerpo?: unknown,
): Promise<T> {
  return leer(await pedido(metodo, ruta, cuerpo), esquema);
}

/** POST, PUT o DELETE. La respuesta se ignora: las pantallas vuelven a consultar lo que cambió. */
export async function enviar(
  metodo: "POST" | "PUT" | "DELETE",
  ruta: string,
  cuerpo?: unknown,
): Promise<void> {
  await pedido(metodo, ruta, cuerpo);
}
