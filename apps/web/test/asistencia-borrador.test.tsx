// Lo marcado sin guardar es un borrador: se ve como tal, se puede quitar y no se pierde al cambiar
// de fecha, al paginar las fechas ni si falla una recarga.
import { focusManager } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  demorarElGuardado,
  fila,
  opcion,
  pastilla,
  planilla,
  PLANILLA,
  rutaDeFechas,
  tarjeta,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.unstubAllGlobals();
});

const guardar = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar planilla" });
const MOTIVO = "Todavía falta para esta clase: la asistencia se toma desde una hora antes.";
const RECHAZO = { error: { codigo: "todavia-no-empieza", mensaje: MOTIVO } };

async function marcarPresente(usuario: UserEvent) {
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
}

async function sigueMarcadoSinGuardar() {
  const li = await fila("Alumno 1");
  expect(opcion(li, "Presente").checked).toBe(true);
  expect(within(li).getByText("Sin guardar")).toBeDefined();
  expect(pastilla(li).textContent).toBe("Sin marcar");
}

it("una marca sin guardar se ve como tal y se puede quitar", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  await sigueMarcadoSinGuardar();

  const li = await fila("Alumno 1");
  await usuario.click(within(li).getByRole("button", { name: "Quitar marca" }));

  expect(opcion(li, "Presente").checked).toBe(false);
  expect(opcion(li, "Ausente").checked).toBe(false);
  expect(within(li).queryByText("Sin guardar")).toBeNull();
  expect(guardar().disabled).toBe(true);
});

it("si falla el guardado, lo elegido queda señalado como sin guardar", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 409, cuerpo: RECHAZO });
  await marcarPresente(usuario);
  await usuario.click(guardar());

  await screen.findByText(MOTIVO);
  await sigueMarcadoSinGuardar();
});

it("no se pierde al ver otra fecha y volver, y la tarjeta avisa que falta guardar", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);

  await usuario.click(verPlanilla("Flexibilidad"));
  expect(within(tarjeta("Stretching")).getByText("1 marca sin guardar")).toBeDefined();
  await usuario.click(verPlanilla("Stretching"));

  await sigueMarcadoSinGuardar();
});

it("no se pierde al paginar las fechas", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)), {
    unaFechaPorPagina: true,
  });
  await marcarPresente(usuario);

  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  await screen.findByText("Flexibilidad");
  await usuario.click(screen.getByRole("button", { name: "Anterior" }));

  await sigueMarcadoSinGuardar();
});

it("no se pierde si falla la recarga de las fechas", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  const fechas: unknown = await (await fetch(rutaDeFechas())).json();

  servidor.responder(`GET ${rutaDeFechas()}`, { estado: 500 });
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await vi.waitFor(() => {
    expect(screen.queryByText("Stretching")).toBeNull();
  });
  servidor.responder(`GET ${rutaDeFechas()}`, { estado: 200, cuerpo: fechas });
  focusManager.setFocused(false);
  focusManager.setFocused(true);

  await sigueMarcadoSinGuardar();
});

it("si falla estando en otra fecha, al volver se ven el motivo y lo elegido", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  const api = demorarElGuardado();
  await usuario.click(guardar());
  await usuario.click(verPlanilla("Flexibilidad"));
  api.responder(409, RECHAZO);
  expect(await within(tarjeta("Stretching")).findByText("1 marca sin guardar")).toBeDefined();
  await usuario.click(verPlanilla("Stretching"));

  expect(await screen.findByText(MOTIVO)).toBeDefined();
  await sigueMarcadoSinGuardar();
});

it("si guarda estando en otra fecha, no queda nada pendiente", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  const api = demorarElGuardado();
  await usuario.click(guardar());
  await usuario.click(verPlanilla("Flexibilidad"));
  // La tarjeta no lo da por pendiente mientras se está guardando.
  expect(within(tarjeta("Stretching")).queryByText(/sin guardar/)).toBeNull();
  servidor.responder(`GET ${PLANILLA}?pagina=1`, planilla(alumnos(1, "presente")));
  api.responder(204);
  await usuario.click(verPlanilla("Stretching"));

  expect(await screen.findByText("Planilla guardada.")).toBeDefined();
  const li = await fila("Alumno 1");
  expect(pastilla(li).textContent).toBe("Presente");
  expect(within(li).queryByText("Sin guardar")).toBeNull();
  expect(guardar().disabled).toBe(true);
});
