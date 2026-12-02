// La planilla en lote: Presente o Ausente por alumno y un solo «Guardar planilla», que manda en un
// pedido lo marcado. Quien no se marcó queda «Sin marcar».
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  fila,
  idDeAlumno,
  opcion,
  pastilla,
  PLANILLA,
  planilla,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const guardar = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar planilla" });

it("marcar 10 alumnos y guardar manda un solo PUT con las 10 marcas", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(10)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());

  for (let numero = 1; numero <= 10; numero++) {
    const li = await fila(`Alumno ${String(numero)}`);
    await usuario.click(opcion(li, numero <= 8 ? "Presente" : "Ausente"));
  }
  expect(servidor.pedidos.filter((p) => p.clave.startsWith("PUT"))).toHaveLength(0);
  await usuario.click(guardar());

  expect(await screen.findByText("Planilla guardada.")).toBeDefined();
  const puts = servidor.pedidos.filter((p) => p.clave === `PUT ${PLANILLA}`);
  expect(puts).toHaveLength(1);
  expect(puts[0]?.cuerpo).toEqual({
    marcas: Array.from({ length: 10 }, (_, i) => ({
      alumnoId: idDeAlumno(i + 1),
      estado: i < 8 ? "presente" : "ausente",
    })),
  });
});

it("quien no se marcó queda «Sin marcar» y no viaja en el pedido", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(2)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());

  const sinTocar = await fila("Alumno 2");
  expect(opcion(sinTocar, "Presente").checked).toBe(false);
  expect(opcion(sinTocar, "Ausente").checked).toBe(false);
  expect(pastilla(sinTocar).textContent).toBe("Sin marcar");
  expect(guardar().disabled).toBe(true);

  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  expect(servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`)?.cuerpo).toEqual({
    marcas: [{ alumnoId: idDeAlumno(1), estado: "presente" }],
  });
  expect(pastilla(sinTocar).textContent).toBe("Sin marcar");
});

it("solo manda lo que cambió respecto de lo guardado", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(2, "presente")));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());

  const primero = await fila("Alumno 1");
  expect(opcion(primero, "Presente").checked).toBe(true);
  await usuario.click(opcion(primero, "Ausente"));
  await usuario.click(opcion(primero, "Presente"));
  expect(guardar().disabled).toBe(true);

  await usuario.click(opcion(await fila("Alumno 2"), "Ausente"));
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  expect(servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`)?.cuerpo).toEqual({
    marcas: [{ alumnoId: idDeAlumno(2), estado: "ausente" }],
  });
});

it("las marcas sin guardar siguen al cambiar de página y salen juntas", async () => {
  const uno = planilla(alumnos(1), { porPagina: 1, total: 2 });
  const dos = planilla(alumnos(1, null, 2), { pagina: 2, porPagina: 1, total: 2 });
  const { servidor, usuario } = await abrirAsistencia(TOMA, uno);
  servidor.responder(`GET ${PLANILLA}?pagina=2`, dos);
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());

  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  await usuario.click(opcion(await fila("Alumno 2"), "Ausente"));
  await usuario.click(screen.getByRole("button", { name: "Anterior" }));
  expect(opcion(await fila("Alumno 1"), "Presente").checked).toBe(true);
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  expect(servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`)?.cuerpo).toEqual({
    marcas: [
      { alumnoId: idDeAlumno(1), estado: "presente" },
      { alumnoId: idDeAlumno(2), estado: "ausente" },
    ],
  });
});

it("sin asistencia.tomar o con la fecha cancelada no se puede marcar", async () => {
  const { usuario } = await abrirAsistencia([], planilla(alumnos(1)));
  await usuario.click(verPlanilla());

  await fila("Alumno 1");
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByRole("button", { name: "Guardar planilla" })).toBeNull();
});

it("una fecha cancelada no ofrece marcar", async () => {
  const cancelada = planilla(alumnos(1), { cancelada: true });
  const { usuario } = await abrirAsistencia(TOMA, cancelada, { cancelada: true });
  await usuario.click(verPlanilla());

  await fila("Alumno 1");
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByRole("button", { name: "Guardar planilla" })).toBeNull();
});
