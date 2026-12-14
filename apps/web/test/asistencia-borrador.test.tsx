// Lo marcado sin guardar es un borrador: se ve como tal, se puede quitar y no se pierde al cambiar
// de fecha, al paginar las fechas ni si falla una recarga. De otra sesión, en cambio, no queda nada.
import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { CLAVE_DE_SESION, crearClienteDeConsultas } from "../src/base/consultas.ts";
import {
  rutaDelDia,
  abrirAsistencia,
  alumnos,
  demorarElGuardado,
  fila,
  marcaElegida,
  opcion,
  pastilla,
  planilla,
  PLANILLA,
  rutaDeFechas,
  sesionDeAsistencia,
  tarjeta,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";
import { pagina } from "./alumnos-datos.ts";
import { SESION } from "./render.tsx";
import { retener } from "./retener.ts";
import type { Respuesta } from "./servidor-falso.ts";

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const guardar = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar planilla" });
const MOTIVO = "Todavía falta para esta clase: la asistencia se toma desde una hora antes.";
const RECHAZO = { error: { codigo: "todavia-no-empieza", mensaje: MOTIVO } };

function volverALaPestana() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

async function marcarPresente(usuario: UserEvent) {
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
}

async function sigueMarcadoSinGuardar(estadoPrincipal = "Presente") {
  const li = await fila("Alumno 1");
  expect(marcaElegida(li)).toBe("Presente");
  expect(within(li).getByText("Sin guardar")).toBeDefined();
  expect(pastilla(li).textContent).toBe(estadoPrincipal);
}

it("una marca sin guardar se ve como tal y se puede quitar", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  await sigueMarcadoSinGuardar();

  const li = await fila("Alumno 1");
  await usuario.click(within(li).getByRole("button", { name: "Quitar marca" }));

  expect(marcaElegida(li)).toBe("Sin marcar");
  expect(within(li).queryByText("Sin guardar")).toBeNull();
  expect(guardar().disabled).toBe(true);
});

it("si falla el guardado, lo elegido queda señalado como sin guardar", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 409, cuerpo: RECHAZO });
  await marcarPresente(usuario);
  await usuario.click(guardar());

  await screen.findByText(MOTIVO);
  await sigueMarcadoSinGuardar("Sin marcar");
});

it("no se pierde al ver otra fecha y volver, y la tarjeta avisa que falta guardar", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);

  await usuario.click(verPlanilla("Flexibilidad"));
  expect(within(tarjeta("Stretching")).getByText("1 marca sin guardar")).toBeDefined();
  await usuario.click(verPlanilla("Stretching"));

  await sigueMarcadoSinGuardar();
});

it("no se pierde al pasar de día y volver", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  servidor.responder(`GET ${rutaDelDia(1)}`, pagina([]));
  await marcarPresente(usuario);

  await usuario.click(screen.getByRole("button", { name: "Día siguiente" }));
  await screen.findByText("No hay clases este día.");
  await usuario.click(screen.getByRole("button", { name: "Día anterior" }));

  await sigueMarcadoSinGuardar();
});

/** Marca, y después la recarga de las fechas contesta con `respuesta`. */
async function marcarYFallarLasFechas(respuesta: Respuesta) {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await marcarPresente(usuario);
  const fechas: unknown = await (await fetch(rutaDeFechas())).json();
  servidor.responder(`GET ${rutaDeFechas()}`, respuesta);
  volverALaPestana();
  const reintentar = await screen.findByRole("button", { name: "Reintentar" });
  servidor.responder(`GET ${rutaDeFechas()}`, { estado: 200, cuerpo: fechas });
  return { usuario, reintentar };
}

it("no se pierde si falla la recarga de las fechas, que siguen a la vista", async () => {
  const { usuario, reintentar } = await marcarYFallarLasFechas({ estado: 500 });
  await sigueMarcadoSinGuardar();

  await usuario.click(reintentar);
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  await sigueMarcadoSinGuardar();
});

it("si la API rechaza las fechas no queda nada a la vista, y lo marcado vuelve con ellas", async () => {
  const mensaje = "No tenés permiso para ver la agenda.";
  const { usuario, reintentar } = await marcarYFallarLasFechas({
    estado: 403,
    cuerpo: { error: { codigo: "sin-permiso", mensaje } },
  });
  expect(screen.getByText(mensaje)).toBeDefined();
  expect(screen.queryByText("Stretching")).toBeNull();
  expect(screen.queryByText("Alumno 1")).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByRole("button", { name: "Guardar planilla" })).toBeNull();

  await usuario.click(reintentar);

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
  await sigueMarcadoSinGuardar("Sin marcar");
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

const OTRA_SESION = "8b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f68";
const tarjetaDeSesion = () => screen.findByRole("heading", { name: "La sesión cambió" });

async function marcarTres(usuario: UserEvent) {
  await usuario.click(verPlanilla());
  for (const numero of [1, 2, 3]) {
    await usuario.click(opcion(await fila(`Alumno ${String(numero)}`), "Presente"));
  }
}

/** Nada marcado, ni en pantalla ni pendiente de guardar. */
async function nadaMarcado() {
  for (const numero of [1, 2, 3]) {
    const li = await fila(`Alumno ${String(numero)}`);
    expect(pastilla(li).textContent).toBe("Sin marcar");
    expect(marcaElegida(li)).toBe("Sin marcar");
  }
  expect(screen.queryByText(/sin guardar/i)).toBeNull();
  expect(guardar().disabled).toBe(true);
}

it("al cambiar la sesión no vuelven las 3 marcas sin guardar de la anterior", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(3)));
  await marcarTres(usuario);
  await usuario.click(verPlanilla("Flexibilidad"));
  expect(within(tarjeta("Stretching")).getByText("3 marcas sin guardar")).toBeDefined();

  servidor.responder("GET /api/sesion", sesionDeAsistencia(TOMA, OTRA_SESION));
  volverALaPestana();
  await tarjetaDeSesion();
  const soltar = retener(`GET ${PLANILLA}?pagina=1`);
  await usuario.click(screen.getByRole("button", { name: "Seguir" }));

  await screen.findByText("Stretching");
  expect(screen.queryByText("3 marcas sin guardar")).toBeNull();
  await usuario.click(verPlanilla());
  // Tampoco quedan nombres guardados mientras la API no conteste a la sesión nueva.
  expect(screen.queryByText("Alumno 1")).toBeNull();
  act(soltar);
  await nadaMarcado();
});

it("un «Guardar planilla» rechazado por otra sesión (412) no deja nada guardado", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(3)));
  await marcarTres(usuario);
  const mensaje = "La sesión cambió en otra pestaña: no se guardó nada.";
  servidor.responder(`PUT ${PLANILLA}`, {
    estado: 412,
    cuerpo: { error: { codigo: "sesion-cambiada", mensaje } },
  });
  servidor.responder("GET /api/sesion", sesionDeAsistencia(TOMA, OTRA_SESION));

  await usuario.click(guardar());

  await tarjetaDeSesion();
  await usuario.click(screen.getByRole("button", { name: "Seguir" }));
  await screen.findByText("Stretching");
  await usuario.click(verPlanilla());
  await nadaMarcado();
  expect(screen.queryByText("Planilla guardada.")).toBeNull();
  // Salió un solo pedido, nombrando la sesión que estaba en pantalla, y no se repitió.
  const puts = servidor.pedidos.filter((p) => p.clave === `PUT ${PLANILLA}`);
  expect(puts.map((p) => new Headers(p.init?.headers).get("x-sesion"))).toEqual([SESION]);
});

it("un «Guardar planilla» en pausa sin conexión no sale con la sesión que entró después", async () => {
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(3)), { cliente });
  await marcarTres(usuario);
  act(() => {
    onlineManager.setOnline(false);
  });
  await usuario.click(guardar());
  const puts = () => servidor.pedidos.filter((p) => p.clave === `PUT ${PLANILLA}`);
  expect(puts()).toEqual([]);

  // El panel se entera de la sesión nueva con el guardado todavía en pausa.
  servidor.responder("GET /api/sesion", sesionDeAsistencia(TOMA, OTRA_SESION));
  act(() => {
    cliente.setQueryData(CLAVE_DE_SESION, sesionDeAsistencia(TOMA, OTRA_SESION).cuerpo);
  });
  await tarjetaDeSesion();
  await usuario.click(screen.getByRole("button", { name: "Seguir" }));
  await act(async () => {
    onlineManager.setOnline(true);
    await new Promise((resolver) => setTimeout(resolver, 50));
  });

  expect(puts()).toEqual([]);
  await usuario.click(verPlanilla());
  await nadaMarcado();
});
