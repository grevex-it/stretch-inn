// La API resuelve la sesión de cada pedido y exige lo que declara la ruta (0007 y 0017).
import { describe, expect, it, vi } from "vitest";
import type { SesionDelPedido } from "@app/plataforma";
import { appDePrueba, conCookie, PANEL, sesionCon, conOrigen } from "./ayudas.ts";

function conRutas(sesiones: Record<string, SesionDelPedido> = {}) {
  const prueba = appDePrueba({ sesiones });
  const { app } = prueba;
  app.get("/caja", { config: { permiso: "caja.ver" } }, () => ({ ok: true }));
  app.post("/caja", { config: { permiso: "caja.ver" } }, () => ({ ok: true }));
  app.get("/sesion", { config: { soloSesion: true } }, () => ({ ok: true }));
  app.put("/clave", { config: { soloSesion: true, aunConClaveTemporal: true } }, () => ({
    ok: true,
  }));
  app.post("/entrar", { config: { publica: true } }, () => ({ ok: true }));
  return prueba;
}

const error = (codigo: string) => ({ error: expect.objectContaining({ codigo }) as unknown });

describe("sesión", () => {
  it("sin cookie, una ruta con permiso responde 401", async () => {
    const respuesta = await conRutas().app.inject({ url: "/caja" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(error("sin-sesion"));
  });

  it("con una cookie que no resuelve sesión (vencida o revocada) también 401", async () => {
    const { app, tokensPedidos } = conRutas();
    const respuesta = await app.inject({ url: "/caja", headers: conCookie("viejo") });
    expect(respuesta.statusCode).toBe(401);
    expect(tokensPedidos).toEqual(["viejo"]);
  });

  it("con el permiso en alguna sede del contexto, pasa", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"]) });
    const respuesta = await app.inject({ url: "/caja", headers: conOrigen("t") });
    expect(respuesta.statusCode).toBe(200);
  });

  it("sin el permiso responde 403", async () => {
    const { app } = conRutas({ t: sesionCon(["agenda.ver"]) });
    const respuesta = await app.inject({ url: "/caja", headers: conOrigen("t") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(error("sin-permiso"));
  });

  it("sin centro elegido, una ruta con permiso responde 403; una de solo sesión pasa", async () => {
    const { app } = conRutas({ t: sesionCon(null) });
    const caja = await app.inject({ url: "/caja", headers: conOrigen("t", "sin-centro") });
    expect(caja.statusCode).toBe(403);
    expect(caja.json()).toEqual(error("sin-centro"));
    const centros = await app.inject({ url: "/sesion", headers: conOrigen("t") });
    expect(centros.statusCode).toBe(200);
  });

  it("con la clave temporal solo puede usar las rutas que lo permiten", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"], { debeCambiarClave: true }) });
    const caja = await app.inject({ url: "/caja", headers: conOrigen("t") });
    expect(caja.statusCode).toBe(403);
    expect(caja.json()).toEqual(error("debe-cambiar-clave"));
    const clave = await app.inject({
      method: "PUT",
      url: "/clave",
      headers: { ...conOrigen("t"), origin: PANEL },
    });
    expect(clave.statusCode).toBe(200);
  });

  it("una ruta pública no busca sesión", async () => {
    const { app, tokensPedidos } = conRutas();
    const respuesta = await app.inject({
      method: "POST",
      url: "/entrar",
      headers: { origin: PANEL },
    });
    expect(respuesta.statusCode).toBe(200);
    expect(tokensPedidos).toEqual([]);
  });
});

describe("Origin en los pedidos que cambian datos", () => {
  it("rechaza un POST desde otro sitio, aunque la ruta sea pública", async () => {
    const { app } = conRutas();
    const respuesta = await app.inject({
      method: "POST",
      url: "/entrar",
      headers: { origin: "https://otro.com" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(error("origen-invalido"));
  });

  it("rechaza un POST sin Origin", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"]) });
    const respuesta = await app.inject({ method: "POST", url: "/caja", headers: conOrigen("t") });
    expect(respuesta.statusCode).toBe(403);
  });

  it("acepta un POST desde el panel y un GET sin Origin", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"]) });
    const post = await app.inject({
      method: "POST",
      url: "/caja",
      headers: { ...conOrigen("t"), origin: PANEL },
    });
    expect(post.statusCode).toBe(200);
    const get = await app.inject({ url: "/caja", headers: conOrigen("t") });
    expect(get.statusCode).toBe(200);
  });
});

describe("la sesión de la pestaña en las escrituras", () => {
  /** Rutas que anotan si llegaron a correr. */
  function conEscrituras(permisos: Parameters<typeof sesionCon>[0] = ["caja.ver"]) {
    const { app } = appDePrueba({ sesiones: { t: sesionCon(permisos) } });
    const corrio = vi.fn(() => ({ ok: true }));
    for (const method of ["POST", "PUT", "DELETE"] as const) {
      app.route({ method, url: "/caja", config: { permiso: "caja.ver" }, handler: corrio });
    }
    const escribir = (method: "POST" | "PUT" | "DELETE", extra: Record<string, string> = {}) =>
      app.inject({
        method,
        url: "/caja",
        headers: { ...conCookie("t"), origin: PANEL, ...extra },
      });
    return { app, corrio, escribir };
  }

  it.each(["POST", "PUT", "DELETE"] as const)(
    "un %s que indica otra sesión responde 412 y la ruta no corre",
    async (method) => {
      const { corrio, escribir } = conEscrituras();
      const respuesta = await escribir(method, { "x-sesion": "sesion-de-antes" });
      expect(respuesta.statusCode).toBe(412);
      expect(respuesta.json()).toEqual({
        error: {
          codigo: "sesion-cambiada",
          mensaje: "La sesión cambió en otra pestaña: no se guardó nada.",
        },
      });
      expect(corrio).not.toHaveBeenCalled();
    },
  );

  it.each(["POST", "PUT", "DELETE"] as const)(
    "un %s que no indica la sesión responde 428 y la ruta no corre",
    async (method) => {
      const { corrio, escribir } = conEscrituras();
      const respuesta = await escribir(method);
      expect(respuesta.statusCode).toBe(428);
      expect(respuesta.json()).toEqual({
        error: { codigo: "sesion-sin-indicar", mensaje: "Recargá la página para seguir." },
      });
      expect(corrio).not.toHaveBeenCalled();
    },
  );

  it("con otra sesión y sin el permiso responde 412, no 403: primero que se entere del cambio", async () => {
    const { escribir } = conEscrituras(["agenda.ver"]);
    const respuesta = await escribir("POST", { "x-sesion": "sesion-de-antes" });
    expect(respuesta.statusCode).toBe(412);
    expect(respuesta.json()).toEqual(error("sesion-cambiada"));
  });

  it("GET /sesion y el login no piden precondiciones", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"]) });
    for (const method of ["GET", "HEAD"] as const) {
      const lectura = await app.inject({ method, url: "/sesion", headers: conCookie("t") });
      expect(lectura.statusCode).toBe(200);
    }
    const login = await app.inject({
      method: "POST",
      url: "/entrar",
      headers: { ...conCookie("t"), origin: PANEL },
    });
    expect(login.statusCode).toBe(200);
  });

  it.each(["POST", "PUT", "DELETE"] as const)(
    "%s de A se rechaza antes del permiso si la sesión está en B",
    async (method) => {
      const { escribir, corrio } = conEscrituras(["agenda.ver"]);
      const respuesta = await escribir(method, { "x-sesion": "sesion-1", "x-centro-origen": "A" });
      expect(respuesta.statusCode).toBe(412);
      expect(respuesta.json()).toEqual(error("centro-cambiado"));
      expect(corrio).not.toHaveBeenCalled();
    },
  );

  it("sin origen explícito responde 428; sin-centro vale para una escritura de sesión", async () => {
    const { escribir, corrio } = conEscrituras();
    const falta = await escribir("PUT", { "x-sesion": "sesion-1" });
    expect(falta.statusCode).toBe(428);
    expect(falta.json()).toEqual(error("centro-sin-indicar"));
    expect(corrio).not.toHaveBeenCalled();
    const { app } = conRutas({ t: sesionCon(null) });
    const inicial = await app.inject({
      method: "PUT",
      url: "/clave",
      headers: {
        ...conOrigen("t", "sin-centro"),
        origin: PANEL,
      },
    });
    expect(inicial.statusCode).toBe(200);
  });

  it("una lectura desfasada exige sesión y centro antes del permiso", async () => {
    const { app } = conRutas({ t: sesionCon(["caja.ver"]) });
    const otroCentro = await app.inject({ url: "/caja", headers: conOrigen("t", "A") });
    expect(otroCentro.statusCode).toBe(412);
    expect(otroCentro.json()).toEqual(error("centro-cambiado"));
    const otraSesion = await app.inject({
      url: "/caja",
      headers: {
        ...conOrigen("t", "A"),
        "x-sesion": "otra",
      },
    });
    expect(otraSesion.statusCode).toBe(412);
    expect(otraSesion.json()).toEqual(error("sesion-cambiada"));
  });

  it("antes van la sesión vencida (401) y el Origin ajeno (403)", async () => {
    const { app, escribir } = conEscrituras();
    const sinCookie = await app.inject({
      method: "POST",
      url: "/caja",
      headers: { origin: PANEL, "x-sesion": "sesion-de-antes" },
    });
    expect(sinCookie.statusCode).toBe(401);
    const ajeno = await escribir("POST", { origin: "https://otro.com", "x-sesion": "sesion-1" });
    expect(ajeno.statusCode).toBe(403);
    expect(ajeno.json()).toEqual(error("origen-invalido"));
  });
});

describe("declaración de la ruta", () => {
  it("soloSesion cuenta como declaración", async () => {
    const { app } = appDePrueba();
    app.get("/yo", { config: { soloSesion: true } }, () => "ok");
    await expect(app.ready()).resolves.toBeDefined();
  });

  it("una ruta que no existe sigue respondiendo 404, sin pedir sesión", async () => {
    const respuesta = await appDePrueba().app.inject({ url: "/no-existe" });
    expect(respuesta.statusCode).toBe(404);
  });
});

describe("IP del pedido (límite de intentos de login)", () => {
  function conIp(detrasDeProxy: boolean) {
    const { app } = appDePrueba({ detrasDeProxy });
    app.get("/ip", { config: { publica: true } }, (pedido) => ({ ip: pedido.ip }));
    return app;
  }

  it("detrás del proxy usa la IP que agregó el proxy, no la que inventa el cliente", async () => {
    const respuesta = await conIp(true).inject({
      url: "/ip",
      remoteAddress: "10.0.0.1",
      headers: { "x-forwarded-for": "6.6.6.6, 200.1.2.3" },
    });
    expect(respuesta.json()).toEqual({ ip: "200.1.2.3" });
  });

  it("sin proxy ignora X-Forwarded-For", async () => {
    const respuesta = await conIp(false).inject({
      url: "/ip",
      remoteAddress: "200.1.2.3",
      headers: { "x-forwarded-for": "6.6.6.6" },
    });
    expect(respuesta.json()).toEqual({ ip: "200.1.2.3" });
  });
});
