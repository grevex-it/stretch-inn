// Dos centros con la misma fecha visible, permisos y nombre de sede.
import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CLAVE_DE_SESION, crearClienteDeConsultas } from "../src/base/consultas.ts";
import {
  abrirAsistencia,
  alumnos,
  fila,
  marcaElegida,
  opcion,
  pastilla,
  PLANILLA,
  planilla,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";
import { CENTRO, enCentro, NORTE, OTRO_CENTRO } from "./render.tsx";
import { retener } from "./retener.ts";

const SESION = "GET /api/sesion";
const LECTURA = `GET ${PLANILLA}?pagina=1`;
const GUARDADO = `PUT ${PLANILLA}`;
const permisos = ["asistencia.ver", "agenda.ver", ...TOMA];
const sede = [{ id: NORTE, nombre: "Norte" }];
const enA = enCentro(sede, { permisos, centros: 2 });
const enB = enCentro(sede, { permisos, centros: 2, centroId: OTRO_CENTRO });
const noDisponible = { estado: 503 };
const desfasado = {
  estado: 412,
  cuerpo: { error: { codigo: "centro-cambiado", mensaje: "Cambió el centro." } },
};
const origenDe = (init?: RequestInit) => new Headers(init?.headers).get("x-centro-origen");
const guardar = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar planilla" });

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

function volverALaPestana() {
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

async function asentar() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 50));
  });
}

async function esperarA() {
  await vi.waitFor(() => {
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Centro" }).value).toBe(CENTRO);
  });
}

async function abrirPlanilla(usuario: Awaited<ReturnType<typeof abrirAsistencia>>["usuario"]) {
  await screen.findByText("Stretching");
  await usuario.click(verPlanilla());
}

async function conMarcaPendiente() {
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const { usuario, servidor } = await abrirAsistencia(TOMA, planilla(alumnos(1)), { cliente });
  servidor.responder(SESION, enA);
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  const envios = () => servidor.pedidos.filter((p) => p.clave === GUARDADO);
  const lecturas = () => servidor.pedidos.filter((p) => p.clave === LECTURA);
  return { cliente, usuario, servidor, envios, lecturas };
}

it("al reconectar antes de detectar B, un guardado pausado solo puede salir con A", async () => {
  const { usuario, servidor, envios } = await conMarcaPendiente();
  act(() => {
    onlineManager.setOnline(false);
  });
  await usuario.click(guardar());
  expect(envios()).toEqual([]);

  servidor.responder(SESION, noDisponible);
  servidor.responder(GUARDADO, (_cuerpo, init) =>
    origenDe(init) === CENTRO ? desfasado : { estado: 204 },
  );
  act(() => {
    onlineManager.setOnline(true);
  });
  await vi.waitFor(() => {
    expect(envios().map((p) => origenDe(p.init))).toEqual([CENTRO]);
  });
  await screen.findByRole("button", { name: "Reintentar" });
  expect(screen.queryByRole("radio")).toBeNull();

  servidor.responder(SESION, enB);
  servidor.responder(LECTURA, planilla(alumnos(1, "ausente")));
  await usuario.click(screen.getByRole("button", { name: "Reintentar" }));
  await abrirPlanilla(usuario);
  const li = await fila("Alumno 1");
  expect(pastilla(li).textContent).toBe("Ausente");
  expect(guardar().disabled).toBe(true);
  expect(envios()).toHaveLength(1);
});

it("al reconectar después de detectar B descarta el guardado en pausa", async () => {
  const { cliente, usuario, servidor, envios, lecturas } = await conMarcaPendiente();
  act(() => {
    onlineManager.setOnline(false);
  });
  await usuario.click(guardar());
  expect(envios()).toEqual([]);
  servidor.responder(SESION, enB);
  servidor.responder(LECTURA, planilla(alumnos(1, "ausente")));
  act(() => {
    cliente.setQueryData(CLAVE_DE_SESION, enB.cuerpo);
  });
  await screen.findByText(/Se descartaron los cambios pendientes/);
  act(() => {
    onlineManager.setOnline(true);
  });
  await abrirPlanilla(usuario);
  const li = await fila("Alumno 1");
  expect(pastilla(li).textContent).toBe("Ausente");
  expect(guardar().disabled).toBe(true);
  expect(envios()).toEqual([]);
  expect(lecturas().map((p) => origenDe(p.init))).toEqual([CENTRO, OTRO_CENTRO]);
});

it.each([204, 412])(
  "un guardado de A que responde %s tarde no toca la planilla del montaje nuevo",
  async (estado) => {
    const { cliente, usuario, servidor, envios, lecturas } = await conMarcaPendiente();
    servidor.responder(GUARDADO, estado === 412 ? desfasado : { estado });
    const soltar = retener(GUARDADO, 1);
    await usuario.click(guardar());
    await vi.waitFor(() => {
      expect(envios()).toHaveLength(1);
    });
    expect(pastilla(await fila("Alumno 1")).textContent).toBe("Presente");

    servidor.responder(SESION, enB);
    servidor.responder(LECTURA, planilla(alumnos(1, "ausente")));
    volverALaPestana();
    await screen.findByText(/Se descartaron los cambios pendientes/);
    await abrirPlanilla(usuario);
    expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
    expect(guardar().disabled).toBe(true);

    if (estado === 204) {
      servidor.responder(SESION, enA);
      servidor.responder(LECTURA, planilla(alumnos(1)));
      volverALaPestana();
      await esperarA();
      await abrirPlanilla(usuario);
      expect(pastilla(await fila("Alumno 1")).textContent).toBe("Sin marcar");
    }
    const anteriores = lecturas().length;
    servidor.responder(SESION, noDisponible);
    act(soltar);
    await asentar();
    expect(pastilla(await fila("Alumno 1")).textContent).toBe(
      estado === 204 ? "Sin marcar" : "Ausente",
    );
    expect(screen.queryByText("Planilla guardada.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
    expect(lecturas()).toHaveLength(anteriores);
    expect(origenDe(envios()[0]?.init)).toBe(CENTRO);
    expect(cliente.getMutationCache().getAll()).toHaveLength(0);
  },
);

it("un 503 de fondo con A estable conserva marcas, error y formulario", async () => {
  const { usuario, servidor, envios, lecturas } = await conMarcaPendiente();
  const motivo = "Todavía falta para esta clase.";
  servidor.responder(GUARDADO, {
    estado: 409,
    cuerpo: { error: { codigo: "todavia-no-empieza", mensaje: motivo } },
  });
  await usuario.click(guardar());
  await screen.findByText(motivo);
  servidor.responder(SESION, noDisponible);
  volverALaPestana();
  await asentar();
  expect(screen.getByText(motivo)).toBeDefined();
  expect(marcaElegida(await fila("Alumno 1"))).toBe("Presente");
  expect(guardar().disabled).toBe(false);
  expect(origenDe(envios()[0]?.init)).toBe(CENTRO);
  expect(lecturas().every((p) => origenDe(p.init) === CENTRO)).toBe(true);

  servidor.responder(SESION, enB);
  servidor.responder(LECTURA, planilla(alumnos(1, "ausente")));
  volverALaPestana();
  await screen.findByText(/Se descartaron los cambios pendientes/);
  await abrirPlanilla(usuario);
  expect(screen.queryByText(motivo)).toBeNull();
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  servidor.responder(SESION, enA);
  servidor.responder(LECTURA, planilla(alumnos(1)));
  volverALaPestana();
  await esperarA();
  await abrirPlanilla(usuario);
  expect(screen.queryByText(motivo)).toBeNull();
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Sin marcar");
  expect(guardar().disabled).toBe(true);
});
