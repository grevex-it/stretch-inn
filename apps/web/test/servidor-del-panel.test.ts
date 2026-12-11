// @vitest-environment node
// El servidor del panel en producción: sirve lo compilado y pasa /api a la API (0017).
import { createServer, request, type IncomingMessage, type Server } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { crearServidorDelPanel } from "../servidor/panel.ts";

interface PedidoRecibido {
  metodo: string | undefined;
  url: string | undefined;
  cookie: string | undefined;
  origen: string | undefined;
  reenviadoPor: string | undefined;
  cuerpo: string;
}

let carpeta: string;
let api: Server;
let panel: Server;
const recibidos: PedidoRecibido[] = [];

function escuchar(servidor: Server): Promise<string> {
  return new Promise((resolver) => {
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = servidor.address() as AddressInfo;
      resolver(`http://127.0.0.1:${port}`);
    });
  });
}

function cerrar(servidor: Server): Promise<void> {
  return new Promise((resolver) =>
    servidor.close(() => {
      resolver();
    }),
  );
}

async function leer(pedido: IncomingMessage): Promise<string> {
  let texto = "";
  for await (const parte of pedido) texto += String(parte);
  return texto;
}

function pedirCrudo(url: string, ruta: string): Promise<{ estado: number; texto: string }> {
  return new Promise((resolver, rechazar) => {
    const { hostname, port } = new URL(url);
    const pedido = request({ hostname, port, path: ruta }, (respuesta) => {
      void leer(respuesta).then((texto) => {
        resolver({ estado: respuesta.statusCode ?? 0, texto });
      });
    });
    pedido.on("error", rechazar);
    pedido.end();
  });
}

async function levantarPanel(urlApi: string): Promise<string> {
  panel = crearServidorDelPanel({ carpeta, urlApi });
  return escuchar(panel);
}

beforeEach(async () => {
  recibidos.length = 0;
  carpeta = await mkdtemp(join(tmpdir(), "panel-"));
  await mkdir(join(carpeta, "assets"));
  await writeFile(join(carpeta, "index.html"), "<!doctype html><title>Panel</title>");
  await writeFile(join(carpeta, "assets", "app-abc123.js"), "console.log(1);");
  api = createServer((pedido, respuesta) => {
    void leer(pedido).then((cuerpo) => {
      recibidos.push({
        metodo: pedido.method,
        url: pedido.url,
        cookie: pedido.headers.cookie,
        origen: pedido.headers.origin,
        reenviadoPor: pedido.headers["x-forwarded-for"] as string | undefined,
        cuerpo,
      });
      respuesta.writeHead(201, {
        "content-type": "application/json",
        "set-cookie": "sesion=nueva",
      });
      respuesta.end(JSON.stringify({ ok: true }));
    });
  });
});

afterEach(async () => {
  await cerrar(panel);
  if (api.listening) await cerrar(api);
  await rm(carpeta, { recursive: true, force: true });
});

describe("servidor del panel", () => {
  it("sirve el panel en la raíz y en cualquier ruta de la aplicación", async () => {
    const url = await levantarPanel(await escuchar(api));
    for (const ruta of ["/", "/alumnos", "/equipo/roles"]) {
      const respuesta = await fetch(`${url}${ruta}`);
      expect(respuesta.status).toBe(200);
      expect(respuesta.headers.get("content-type")).toContain("text/html");
      expect(respuesta.headers.get("cache-control")).toBe("no-cache");
      expect(await respuesta.text()).toContain("<title>Panel</title>");
    }
  });

  it("sirve los archivos compilados con su tipo y caché larga", async () => {
    const url = await levantarPanel(await escuchar(api));
    const respuesta = await fetch(`${url}/assets/app-abc123.js`);
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("content-type")).toContain("text/javascript");
    expect(respuesta.headers.get("cache-control")).toContain("immutable");
    expect(await respuesta.text()).toBe("console.log(1);");
  });

  it("un archivo que no existe da 404 y no el panel", async () => {
    const url = await levantarPanel(await escuchar(api));
    expect((await fetch(`${url}/assets/no-existe.js`)).status).toBe(404);
  });

  it("no sirve nada fuera de la carpeta compilada", async () => {
    const url = await levantarPanel(await escuchar(api));
    const nombre = `${basename(carpeta)}-secreto.txt`;
    await writeFile(join(carpeta, "..", nombre), "secreto");
    try {
      // Sin fetch: fetch normaliza el «..» antes de mandar el pedido.
      const rutas = [
        `/../${nombre}`,
        `/%2e%2e/${nombre}`,
        `/..%2f${nombre}`,
        `/assets/..%2f..%2f${nombre}`,
      ];
      for (const ruta of rutas) {
        const { estado, texto } = await pedirCrudo(url, ruta);
        expect(estado).toBe(404);
        expect(texto).not.toContain("secreto");
      }
    } finally {
      await rm(join(carpeta, "..", nombre));
    }
  });

  it("pasa /api a la API sin el prefijo, con el cuerpo, la cookie y el origen", async () => {
    const url = await levantarPanel(await escuchar(api));
    const respuesta = await fetch(`${url}/api/sesion?recordar=1`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "sesion=vieja",
        origin: "https://panel.ejemplo",
        "x-forwarded-for": "203.0.113.7",
      },
      body: JSON.stringify({ email: "a@b.c" }),
    });
    expect(respuesta.status).toBe(201);
    expect(respuesta.headers.get("set-cookie")).toBe("sesion=nueva");
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(recibidos).toEqual([
      {
        metodo: "POST",
        url: "/sesion?recordar=1",
        cookie: "sesion=vieja",
        origen: "https://panel.ejemplo",
        // La IP que agregó el proxy de Railway llega tal cual: la API confía solo en el panel.
        reenviadoPor: "203.0.113.7",
        cuerpo: JSON.stringify({ email: "a@b.c" }),
      },
    ]);
  });

  it("si la API no responde, contesta 502", async () => {
    const urlApi = await escuchar(api);
    await cerrar(api);
    const url = await levantarPanel(urlApi);
    const respuesta = await fetch(`${url}/api/sesion`);
    expect(respuesta.status).toBe(502);
  });
});
