// Si falla una recarga de la sesión no se sabe que haya cambiado: el panel sigue como estaba, con
// lo escrito y con lo que quedó por salir.
import { onlineManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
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
import { enCentro, montarPanel, SESION, SIN_SESION } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const SESION_BIEN = enCentro(DOS_SEDES, { permisos: GESTIONA });
const CAIDA = { estado: 503 };
const sinPanel = () => screen.queryByRole("heading", { name: "No pudimos abrir el panel" });

/** Deja que lo que ya respondió llegue a la pantalla. */
const asentar = () => act(() => new Promise((resolver) => setTimeout(resolver, 50)));

function volverALaPestana() {
  act(() => {
    window.dispatchEvent(new Event("visibilitychange"));
  });
}

async function altaEscrita() {
  const servidor = servidorFalso({
    "GET /api/sesion": SESION_BIEN,
    "GET /api/equipo?pagina=1": pagina([integrante(ANA, "Ana")]),
    "GET /api/equipo/roles?pagina=1": ROLES,
    "POST /api/equipo": { estado: 201, cuerpo: { usuarioId: ANA, claveTemporal: null } },
  });
  const usuario = montarPanel();
  await abrirEquipo(usuario);
  await screen.findByRole("row", { name: /Ana/ });
  await usuario.click(screen.getByRole("button", { name: "Sumar persona" }));
  await usuario.type(screen.getByLabelText("Nombre"), "Caro");
  await usuario.type(screen.getByLabelText("Email"), "caro@ejemplo.com");
  await usuario.selectOptions(screen.getByLabelText("Rol"), RECEPCION);
  await usuario.click(screen.getByRole("checkbox", { name: "Norte" }));
  const altas = () =>
    servidor.pedidos
      .filter((p) => p.clave === "POST /api/equipo")
      .map((p) => new Headers(p.init?.headers).get("x-sesion"));
  return { servidor, usuario, altas };
}

it("una recarga fallida de la sesión no desmonta el panel ni pierde lo escrito", async () => {
  const { servidor } = await altaEscrita();

  servidor.responder("GET /api/sesion", CAIDA);
  volverALaPestana();
  await asentar();

  expect(sinPanel()).toBeNull();
  expect(screen.getByDisplayValue("Caro")).toBeDefined();
});

it("un guardado en pausa no se descarta si falla una recarga que ya venía en camino", async () => {
  const { servidor, usuario, altas } = await altaEscrita();
  servidor.responder("GET /api/sesion", CAIDA);
  const soltar = retener("GET /api/sesion");
  const lecturas = () => servidor.pedidos.filter((p) => p.clave === "GET /api/sesion").length;
  const antes = lecturas();
  volverALaPestana();
  // La relectura tiene que haber salido antes de cortar: sin conexión no saldría.
  await vi.waitFor(() => {
    expect(lecturas()).toBe(antes + 1);
  });
  act(() => {
    onlineManager.setOnline(false);
  });
  await usuario.click(screen.getByRole("button", { name: "Sumar" }));
  expect(altas()).toEqual([]);

  act(soltar);
  await asentar();
  expect(sinPanel()).toBeNull();

  servidor.responder("GET /api/sesion", SESION_BIEN);
  act(() => {
    onlineManager.setOnline(true);
  });
  expect(await screen.findByText(/Caro ya tenía cuenta/)).toBeDefined();
  expect(altas()).toEqual([SESION]);
});

it("sin sesión en pantalla, una recarga fallida se avisa y se puede reintentar", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": SIN_SESION,
    "POST /api/sesion": { estado: 200, cuerpo: { debeCambiarClave: false, centros: [] } },
  });
  const usuario = montarPanel();
  await usuario.type(await screen.findByLabelText("Email"), "ana@ejemplo.com");
  await usuario.type(screen.getByLabelText("Contraseña"), "una clave larga");
  servidor.responder("GET /api/sesion", CAIDA);
  await usuario.click(screen.getByRole("button", { name: "Entrar" }));

  expect(await screen.findByRole("heading", { name: "No pudimos abrir el panel" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeDefined();
});
