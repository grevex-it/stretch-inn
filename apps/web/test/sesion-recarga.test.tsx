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
import { CENTRO, enCentro, montarPanel, OTRO_CENTRO, SESION, SIN_SESION, SUR } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const SESION_BIEN = enCentro(DOS_SEDES, { permisos: GESTIONA, centros: 2 });
const EN_B = enCentro(DOS_SEDES, { permisos: GESTIONA, centros: 2, centroId: OTRO_CENTRO });
const PUT = "PUT /api/sesion/centro";
const LISTA = "GET /api/equipo?pagina=1";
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

it.each(["confirmado", "sin respuesta"] as const)(
  "bloquea el panel al cambiar de centro con PUT %s, hasta confirmar por GET",
  async (resultado) => {
    const { usuario, servidor } = await altaEscrita();
    const soltarLecturaVieja = retener("GET /api/sesion", 1);
    const cuenta = (clave: string) => servidor.pedidos.filter((p) => p.clave === clave).length;
    const lecturas = cuenta("GET /api/sesion");
    volverALaPestana();
    await vi.waitFor(() => {
      expect(cuenta("GET /api/sesion")).toBe(lecturas + 1);
    });

    servidor.responder(PUT, () => {
      servidor.responder("GET /api/sesion", CAIDA);
      if (resultado === "sin respuesta") throw new TypeError("Se perdió la respuesta");
      return { estado: 204 };
    });
    const soltarSelector = retener(PUT);
    await usuario.selectOptions(screen.getByLabelText("Centro"), OTRO_CENTRO);
    expect(screen.queryByRole("heading", { name: "Equipo" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Centro" })).toBeNull();
    const pedidosDeNegocio = cuenta(LISTA);
    act(soltarLecturaVieja);
    act(soltarSelector);
    await screen.findByRole("button", { name: "Reintentar" });
    volverALaPestana();
    await asentar();
    expect(screen.queryByRole("heading", { name: "Equipo" })).toBeNull();
    expect(cuenta(LISTA)).toBe(pedidosDeNegocio);
    expect(cuenta("POST /api/equipo")).toBe(0);
    const put = servidor.pedidos.find((p) => p.clave === PUT);
    expect(new Headers(put?.init?.headers).get("x-centro-origen")).toBe(CENTRO);
    expect(put?.cuerpo).toEqual({ centroId: OTRO_CENTRO });

    servidor.responder("GET /api/sesion", EN_B);
    servidor.responder(LISTA, pagina([integrante(ANA, "Bea")]));
    await usuario.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("row", { name: /Bea/ });
    expect(screen.queryByDisplayValue("Caro")).toBeNull();
    expect(screen.queryByRole("row", { name: /Ana/ })).toBeNull();
    expect(cuenta(PUT)).toBe(1);
  },
);

it.each([
  { etiqueta: "Centro", put: PUT, destino: OTRO_CENTRO, codigo: "centro-ajeno" },
  { etiqueta: "Sede", put: "PUT /api/sesion/sede", destino: SUR, codigo: "sede-ajena" },
])(
  "un rechazo definitivo de $etiqueta con el contexto confirmado conserva el formulario",
  async ({ etiqueta, put, destino, codigo }) => {
    const { usuario, servidor } = await altaEscrita();
    servidor.responder(put, {
      estado: 403,
      cuerpo: { error: { codigo, mensaje: "No tenés acceso." } },
    });
    const antes = servidor.pedidos.filter((p) => p.clave === "GET /api/sesion").length;
    await usuario.selectOptions(screen.getByLabelText(etiqueta), destino);
    await screen.findByText("No tenés acceso.");
    expect(servidor.pedidos.filter((p) => p.clave === "GET /api/sesion")).toHaveLength(antes + 1);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Nombre" }).value).toBe("Caro");
  },
);

it.each(["A", "B"] as const)(
  "una clave recibida durante la confirmación solo se muestra si se conserva el montaje (%s)",
  async (centro) => {
    const { usuario, servidor, altas } = await altaEscrita();
    const claveTemporal = "Clave temporal del alta";
    const ALTA = "POST /api/equipo";
    servidor.responder(ALTA, { estado: 201, cuerpo: { usuarioId: ANA, claveTemporal } });
    const soltarAlta = retener(ALTA, 1);
    await usuario.click(screen.getByRole("button", { name: "Sumar" }));
    await vi.waitFor(() => {
      expect(altas()).toEqual([SESION]);
    });

    servidor.responder(PUT, {
      estado: 403,
      cuerpo: { error: { codigo: "centro-ajeno", mensaje: "No tenés acceso." } },
    });
    servidor.responder("GET /api/sesion", CAIDA);
    await usuario.selectOptions(screen.getByLabelText("Centro"), OTRO_CENTRO);
    await screen.findByRole("button", { name: "Reintentar" });

    const cuentaListas = () => servidor.pedidos.filter((p) => p.clave === LISTA).length;
    const antes = cuentaListas();
    act(soltarAlta);
    await asentar();
    expect(cuentaListas()).toBe(antes);
    expect(screen.queryByText(claveTemporal)).toBeNull();

    servidor.responder("GET /api/sesion", centro === "A" ? SESION_BIEN : EN_B);
    await usuario.click(screen.getByRole("button", { name: "Reintentar" }));
    if (centro === "A") {
      await screen.findByText(claveTemporal);
      expect(screen.queryByText("El pedido quedó en el centro anterior.")).toBeNull();
      expect(cuentaListas()).toBeGreaterThan(antes);
    } else {
      await screen.findByText(/Se descartaron los cambios pendientes/);
      expect(screen.queryByText(claveTemporal)).toBeNull();
      expect(screen.queryByDisplayValue("Caro")).toBeNull();
    }
    expect(altas()).toEqual([SESION]);
  },
);
