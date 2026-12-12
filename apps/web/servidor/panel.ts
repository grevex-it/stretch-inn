// Servidor del panel en producción: sirve lo que compila Vite y pasa /api a la API por la red
// privada. Así el panel y la API comparten el origen y la cookie de sesión viaja sola (0017),
// como hace el proxy de Vite en desarrollo.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import {
  createServer,
  request,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { extname, join, resolve, sep } from "node:path";

export interface OpcionesDelPanel {
  /** Carpeta con el panel compilado (`dist`). */
  carpeta: string;
  /** URL base de la API, por ejemplo `http://api.railway.internal:3000`. */
  urlApi: string;
}

const PREFIJO_API = "/api";

const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

export function crearServidorDelPanel(opciones: OpcionesDelPanel): Server {
  const carpeta = resolve(opciones.carpeta);
  const api = new URL(opciones.urlApi);
  return createServer((pedido, respuesta) => {
    const ruta = pedido.url ?? "/";
    if (ruta === PREFIJO_API || ruta.startsWith(`${PREFIJO_API}/`)) {
      pasarALaApi(pedido, respuesta, api, ruta.slice(PREFIJO_API.length) || "/");
      return;
    }
    void servirArchivo(carpeta, ruta, respuesta);
  });
}

function pasarALaApi(
  pedido: IncomingMessage,
  respuesta: ServerResponse,
  api: URL,
  ruta: string,
): void {
  // Los encabezados viajan tal cual, incluido X-Forwarded-For: la API confía solo en el salto
  // del panel y toma de ahí la IP del cliente (límite de intentos de login).
  const encabezados = { ...pedido.headers, host: api.host };
  const haciaLaApi = request(
    {
      protocol: api.protocol,
      hostname: api.hostname,
      port: api.port,
      method: pedido.method,
      path: ruta,
      headers: encabezados,
    },
    (desdeLaApi) => {
      respuesta.writeHead(desdeLaApi.statusCode ?? 502, desdeLaApi.headers);
      desdeLaApi.pipe(respuesta);
    },
  );
  haciaLaApi.on("error", () => {
    if (!respuesta.headersSent) respuesta.writeHead(502, { "content-type": "text/plain" });
    respuesta.end("La API no responde.");
  });
  pedido.pipe(haciaLaApi);
}

async function servirArchivo(
  carpeta: string,
  url: string,
  respuesta: ServerResponse,
): Promise<void> {
  const archivo = await ubicar(carpeta, url);
  if (archivo === undefined) {
    respuesta.writeHead(404, { "content-type": "text/plain" });
    respuesta.end("No existe.");
    return;
  }
  const extension = extname(archivo);
  // Lo de assets/ lleva un hash en el nombre: no cambia nunca. index.html se revalida siempre.
  const cache = archivo.startsWith(join(carpeta, "assets") + sep)
    ? "public, max-age=31536000, immutable"
    : "no-cache";
  respuesta.writeHead(200, {
    "content-type": TIPOS[extension] ?? "application/octet-stream",
    "cache-control": cache,
    "x-content-type-options": "nosniff",
  });
  createReadStream(archivo).pipe(respuesta);
}

/**
 * El archivo que corresponde a la URL, sin salir de la carpeta. Una ruta sin extensión es una
 * pantalla del panel (la resuelve el router en el navegador): se sirve index.html.
 */
async function ubicar(carpeta: string, url: string): Promise<string | undefined> {
  let ruta: string;
  try {
    ruta = decodeURIComponent(new URL(url, "http://panel").pathname);
  } catch {
    return undefined;
  }
  const archivo = resolve(carpeta, `.${ruta}`);
  if (archivo !== carpeta && !archivo.startsWith(carpeta + sep)) return undefined;
  if (await esArchivo(archivo)) return archivo;
  if (extname(ruta) !== "") return undefined;
  return join(carpeta, "index.html");
}

async function esArchivo(ruta: string): Promise<boolean> {
  try {
    return (await stat(ruta)).isFile();
  } catch {
    return false;
  }
}
