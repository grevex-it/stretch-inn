// La cookie es una sola para todas las pestañas (0017): si en otra entran de nuevo, esta descarta
// lo que tenía en pantalla y en memoria, para no mezclar datos ni guardar a nombre de otra persona.
import { onlineManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { CLAVE_DE_SESION, crearClienteDeConsultas } from "../src/base/consultas.ts";
import {
  abrirEquipo,
  ANA,
  DOS_SEDES,
  GESTIONA,
  integrante,
  pagina,
  RECEPCION,
  ROLES,
} from "./equipo-datos.ts";
import { CENTRO, enCentro, montarPanel, OTRO_CENTRO, SESION, SIN_SESION, SUR } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso, type Respuesta } from "./servidor-falso.ts";

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const OTRA = "8b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f68";
const LISTA = "GET /api/equipo?pagina=1";
const deLaSesion = (sesionId: string) => enCentro(DOS_SEDES, { permisos: GESTIONA, sesionId });

function conEquipo(extra: Record<string, Respuesta> = {}) {
  return servidorFalso({
    "GET /api/sesion": deLaSesion(SESION),
    [LISTA]: pagina([integrante(ANA, "Ana")]),
    "GET /api/equipo/roles?pagina=1": ROLES,
    ...extra,
  });
}

/** Como volver a la pestaña: se relee lo que está a la vista, también la sesión. */
function volverALaPestana() {
  act(() => {
    window.dispatchEvent(new Event("visibilitychange"));
  });
}

/** Entra a Equipo y deja un alta a medio escribir, con las filas ya cargadas. */
async function empezarUnAlta(cliente = crearClienteDeConsultas({ reintentar: false })) {
  const usuario = montarPanel(cliente);
  await abrirEquipo(usuario);
  await screen.findByRole("row", { name: /Ana/ });
  await usuario.click(screen.getByRole("button", { name: "Sumar persona" }));
  await usuario.type(screen.getByLabelText("Nombre"), "Caro");
  return usuario;
}

async function seguir(usuario: UserEvent) {
  await usuario.click(screen.getByRole("button", { name: "Seguir" }));
}

const tarjeta = () => screen.findByRole("heading", { name: "La sesión cambió" });
const sinTarjeta = () => screen.queryByRole("heading", { name: "La sesión cambió" });

it("al volver con otra sesión lo avisa y, al seguir, no queda nada de la anterior", async () => {
  const servidor = conEquipo();
  const usuario = await empezarUnAlta();

  servidor.responder("GET /api/sesion", deLaSesion(OTRA));
  volverALaPestana();

  expect(await tarjeta()).toBeDefined();
  expect(
    screen.getByText(
      "Se entró de nuevo en otra pestaña de este navegador. Para no mezclar datos, descartamos lo que no estaba guardado en esta.",
    ),
  ).toBeDefined();
  expect(screen.queryByDisplayValue("Caro")).toBeNull();
  expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();

  const soltar = retener(LISTA);
  await seguir(usuario);
  expect(await screen.findByText("Cargando…")).toBeDefined();
  expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();
  await usuario.click(screen.getByRole("button", { name: "Sumar persona" }));
  expect(screen.getByLabelText<HTMLInputElement>("Nombre").value).toBe("");
  act(soltar);
  expect(await screen.findByRole("row", { name: /Ana/ })).toBeDefined();
});

it("un guardado que la API rechaza por otra sesión no se repite y descarta lo escrito", async () => {
  const servidor = conEquipo({
    "POST /api/equipo": {
      estado: 412,
      cuerpo: {
        error: {
          codigo: "sesion-cambiada",
          mensaje: "La sesión cambió en otra pestaña: no se guardó nada.",
        },
      },
    },
  });
  const usuario = await empezarUnAlta();
  await usuario.type(screen.getByLabelText("Email"), "caro@ejemplo.com");
  await usuario.selectOptions(screen.getByLabelText("Rol"), RECEPCION);
  await usuario.click(screen.getByRole("checkbox", { name: "Norte" }));

  servidor.responder("GET /api/sesion", deLaSesion(OTRA));
  await usuario.click(screen.getByRole("button", { name: "Sumar" }));

  expect(await tarjeta()).toBeDefined();
  const altas = servidor.pedidos.filter((p) => p.clave === "POST /api/equipo");
  expect(altas.map((p) => new Headers(p.init?.headers).get("x-sesion"))).toEqual([SESION]);
  await seguir(usuario);
  expect(await screen.findByRole("heading", { level: 1, name: "Equipo" })).toBeDefined();
  expect(screen.queryByDisplayValue("Caro")).toBeNull();
});

it("si la sesión termina y entra otra persona acá, no avisa ni muestra datos de la anterior", async () => {
  const servidor = conEquipo();
  const usuario = montarPanel();
  await abrirEquipo(usuario);
  await screen.findByRole("row", { name: /Ana/ });
  await usuario.click(screen.getByRole("link", { name: "Inicio" }));
  await screen.findByRole("heading", { name: "Te damos la bienvenida" });

  servidor.responder("GET /api/sesion", SIN_SESION);
  volverALaPestana();
  await screen.findByRole("button", { name: "Entrar" });

  servidor.responder("POST /api/sesion", () => {
    servidor.responder("GET /api/sesion", deLaSesion(OTRA));
    return { estado: 200, cuerpo: { debeCambiarClave: false, centros: [] } };
  });
  await usuario.type(screen.getByLabelText("Email"), "bea@ejemplo.com");
  await usuario.type(screen.getByLabelText("Contraseña"), "una clave larga");
  await usuario.click(screen.getByRole("button", { name: "Entrar" }));
  await screen.findByRole("heading", { name: "Te damos la bienvenida" });
  expect(sinTarjeta()).toBeNull();

  retener(LISTA);
  await abrirEquipo(usuario);
  expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();
});

it("la misma sesión con otra sede, elegida en otra pestaña, no descarta nada", async () => {
  const servidor = conEquipo();
  await empezarUnAlta();

  servidor.responder(
    "GET /api/sesion",
    enCentro(DOS_SEDES, { permisos: GESTIONA, sedeActiva: SUR }),
  );
  volverALaPestana();

  await vi.waitFor(() => {
    expect(screen.getByLabelText<HTMLSelectElement>("Sede").value).toBe(SUR);
  });
  expect(sinTarjeta()).toBeNull();
  expect(screen.getByDisplayValue("Caro")).toBeDefined();
});

/** Deja un alta tocada sin conexión: queda en pausa, para salir cuando vuelva. */
async function altaEnPausa() {
  const servidor = conEquipo({ "POST /api/equipo": { estado: 201, cuerpo: {} } });
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const usuario = await empezarUnAlta(cliente);
  await usuario.type(screen.getByLabelText("Email"), "caro@ejemplo.com");
  await usuario.selectOptions(screen.getByLabelText("Rol"), RECEPCION);
  await usuario.click(screen.getByRole("checkbox", { name: "Norte" }));
  act(() => {
    onlineManager.setOnline(false);
  });
  await usuario.click(screen.getByRole("button", { name: "Sumar" }));
  const enviadas = () =>
    servidor.pedidos
      .filter((p) => p.clave === "POST /api/equipo")
      .map((p) => new Headers(p.init?.headers).get("x-sesion"));
  expect(enviadas()).toEqual([]);
  /** El panel se entera de cuál es la sesión ahora. */
  const pasaA = (cuerpo: unknown) => {
    act(() => {
      cliente.setQueryData(CLAVE_DE_SESION, cuerpo);
    });
  };
  const volverLaConexion = () =>
    act(async () => {
      onlineManager.setOnline(true);
      await new Promise((resolver) => setTimeout(resolver, 50));
    });
  return { usuario, enviadas, pasaA, volverLaConexion };
}

it("un guardado en pausa no sale después de «Seguir», en nombre de la sesión nueva", async () => {
  const { usuario, enviadas, pasaA, volverLaConexion } = await altaEnPausa();

  pasaA(deLaSesion(OTRA).cuerpo);
  await tarjeta();
  await seguir(usuario);
  await volverLaConexion();

  expect(enviadas()).toEqual([]);
});

it("tampoco sale si entre medio se pasó por el login y entró otra persona", async () => {
  const { enviadas, pasaA, volverLaConexion } = await altaEnPausa();

  pasaA(null);
  await screen.findByRole("button", { name: "Entrar" });
  pasaA(deLaSesion(OTRA).cuerpo);
  await screen.findByRole("heading", { level: 1, name: "Equipo" });
  await volverLaConexion();

  expect(enviadas()).toEqual([]);
});

it("con la misma sesión, el guardado en pausa sale al volver la conexión", async () => {
  const { enviadas, volverLaConexion } = await altaEnPausa();

  await volverLaConexion();

  expect(enviadas()).toEqual([SESION]);
});

const EN_A = enCentro(DOS_SEDES, { permisos: GESTIONA, centros: 2 });
const EN_B = enCentro(DOS_SEDES, { permisos: GESTIONA, centros: 2, centroId: OTRO_CENTRO });
const DESFASADO = {
  estado: 412,
  cuerpo: { error: { codigo: "centro-cambiado", mensaje: "Cambió el centro." } },
};

it.each(["guardar", "elegir", "consultar"] as const)(
  "si la otra pestaña cambió el centro, %s desde A bloquea hasta que se pueda leer B",
  async (accion) => {
    const servidor = conEquipo({ "GET /api/sesion": EN_A });
    const cliente = crearClienteDeConsultas({ reintentar: false });
    const usuario = await empezarUnAlta(cliente);
    await usuario.type(screen.getByLabelText("Email"), "caro@ejemplo.com");
    await usuario.selectOptions(screen.getByLabelText("Rol"), RECEPCION);
    await usuario.click(screen.getByRole("checkbox", { name: "Norte" }));

    // La cookie, los permisos y los nombres de sede son iguales en las dos vistas.
    servidor.responder("GET /api/sesion", { estado: 503 });
    const clave =
      accion === "guardar"
        ? "POST /api/equipo"
        : accion === "elegir"
          ? "PUT /api/sesion/centro"
          : LISTA;
    servidor.responder(clave, (_cuerpo, init) =>
      new Headers(init?.headers).get("x-centro-origen") === CENTRO
        ? DESFASADO
        : pagina([integrante(ANA, "Bea")]),
    );
    if (accion === "guardar") await usuario.click(screen.getByRole("button", { name: "Sumar" }));
    if (accion === "elegir")
      await usuario.selectOptions(screen.getByLabelText("Centro"), OTRO_CENTRO);
    if (accion === "consultar") {
      await act(() => cliente.refetchQueries({ predicate: (q) => q.queryKey[0] !== "sesion" }));
    }
    await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByRole("heading", { name: "Equipo" })).toBeNull();
    expect(screen.queryByRole("row", { name: /Bea/ })).toBeNull();

    servidor.responder("GET /api/sesion", EN_B);
    servidor.responder(LISTA, pagina([integrante(ANA, "Bea")]));
    await usuario.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("row", { name: /Bea/ });
    expect(screen.queryByDisplayValue("Caro")).toBeNull();
    expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();
    const lista = servidor.pedidos.findLast((p) => p.clave === LISTA);
    expect(new Headers(lista?.init?.headers).get("x-centro-origen")).toBe(OTRO_CENTRO);
  },
);

it("una recarga ordinaria con B remonta el equipo y elimina la caché de A", async () => {
  const servidor = conEquipo({ "GET /api/sesion": EN_A });
  const cliente = crearClienteDeConsultas({ reintentar: false });
  await empezarUnAlta(cliente);
  servidor.responder("GET /api/sesion", EN_B);
  servidor.responder(LISTA, (_cuerpo, init) =>
    new Headers(init?.headers).get("x-centro-origen") === OTRO_CENTRO
      ? pagina([integrante(ANA, "Bea")])
      : DESFASADO,
  );
  volverALaPestana();
  await screen.findByRole("row", { name: /Bea/ });
  expect(screen.queryByDisplayValue("Caro")).toBeNull();
  expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();
  expect(cliente.getQueriesData({ queryKey: ["equipo"] })).not.toContainEqual(
    expect.arrayContaining([expect.objectContaining({ elementos: [integrante(ANA, "Ana")] })]),
  );
});
