// Asistencia con el diseño de 0028: la planilla cuenta presentes, ausentes y sin marcar, con lo
// que todavía no se guardó.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import {
  alumnos,
  PLANILLA,
  planilla,
  rutaDeFechas,
  sesionDeAsistencia,
} from "./asistencia-datos.ts";
import { montarPanel } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const DIA = fechaLocal("America/Argentina/Buenos_Aires");

it("cuenta presentes, ausentes y sin marcar, y suma lo que se marca", async () => {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(["asistencia.tomar"]),
    [`GET ${rutaDeFechas()}`]: pagina([
      {
        id: PLANILLA.split("/").at(-1),
        claseId: "00000000-0000-4000-8000-0000000000c1",
        nombre: "Stretching",
        cupo: 12,
        inscriptos: 4,
        fecha: DIA,
        empiezaEn: `${DIA}T23:00:00.000Z`,
        terminaEn: `${DIA}T23:30:00.000Z`,
        cancelada: false,
        profeId: null,
        profe: null,
      },
    ]),
    [`GET ${PLANILLA}?pagina=1`]: planilla([
      ...alumnos(2, "presente"),
      ...alumnos(1, "ausente", 3),
      ...alumnos(1, null, 4),
    ]),
  });
  const usuario = montarPanel();
  const clases = await screen.findByRole("list", { name: "Clases de hoy" });
  await usuario.click(within(clases).getByRole("link", { name: /asistencia de Stretching/i }));
  const resumen = await screen.findByRole("group", { name: "Resumen de la planilla" });
  expect(within(resumen).getByText("2 presentes")).toBeDefined();
  expect(within(resumen).getByText("1 ausente")).toBeDefined();
  expect(within(resumen).getByText("1 sin marcar")).toBeDefined();
  await usuario.click(screen.getByRole("button", { name: "Marcar presente a Alumno 4" }));
  expect(within(resumen).getByText("3 presentes")).toBeDefined();
  expect(within(resumen).getByText("0 sin marcar")).toBeDefined();
  // La barra del diseño: cuántos de la página ya tienen marca.
  expect(within(resumen).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("4");
});

it("cada alumno tiene presente y ausente a la vista, como en el diseño (0028)", async () => {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(["asistencia.tomar"]),
    [`GET ${rutaDeFechas()}`]: pagina([
      {
        id: PLANILLA.split("/").at(-1),
        claseId: "00000000-0000-4000-8000-0000000000c1",
        nombre: "Stretching",
        cupo: 12,
        inscriptos: 2,
        fecha: DIA,
        empiezaEn: `${DIA}T23:00:00.000Z`,
        terminaEn: `${DIA}T23:30:00.000Z`,
        cancelada: false,
        profeId: null,
        profe: null,
      },
    ]),
    [`GET ${PLANILLA}?pagina=1`]: planilla([...alumnos(1, "presente"), ...alumnos(1, null, 2)]),
  });
  const usuario = montarPanel();
  const clases = await screen.findByRole("list", { name: "Clases de hoy" });
  await usuario.click(within(clases).getByRole("link", { name: /asistencia de Stretching/i }));
  const marcada = await screen.findByRole("group", { name: "Asistencia de Alumno 1" });
  const presente = within(marcada).getByRole("button", { name: "Marcar presente a Alumno 1" });
  const ausente = within(marcada).getByRole("button", { name: "Marcar ausente a Alumno 1" });
  expect(presente.getAttribute("aria-pressed")).toBe("true");
  expect(ausente.getAttribute("aria-pressed")).toBe("false");
  const sinMarcar = screen.getByRole("group", { name: "Asistencia de Alumno 2" });
  await usuario.click(within(sinMarcar).getByRole("button", { name: "Marcar ausente a Alumno 2" }));
  expect(
    within(sinMarcar)
      .getByRole("button", { name: "Marcar ausente a Alumno 2" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});
