// La planilla aparece dentro de la tarjeta de su fecha y toma el foco; las fechas se leen en
// dd/mm/aaaa y cada estado se nombra con una palabra y su par de color (0018).
import { screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  fila,
  pastilla,
  planilla,
  tarjeta,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("la planilla aparece dentro de la tarjeta tocada, con el foco en su título", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await usuario.click(verPlanilla("Stretching"));
  const alumno = await fila("Alumno 1");

  expect(tarjeta("Stretching").contains(alumno)).toBe(true);
  expect(tarjeta("Flexibilidad").contains(alumno)).toBe(false);
  const titulo = within(tarjeta("Stretching")).getByRole("heading", { level: 2 });
  expect(titulo.textContent).toContain("Planilla de Stretching");
  expect(document.activeElement).toBe(titulo);
});

it("las fechas se leen en dd/mm/aaaa, en la tarjeta y en la planilla", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await usuario.click(verPlanilla());
  await fila("Alumno 1");

  const titulo = screen.getByRole("heading", { level: 2 });
  expect(titulo.textContent).toBe("Planilla de Stretching · 02/12/2026");
  expect(tarjeta("Stretching").textContent).toContain("02/12/2026");
  expect(tarjeta("Flexibilidad").textContent).toContain("03/12/2026");
  expect(document.body.textContent).not.toMatch(/2026-12-0[23]/);
});

const ESTILOS = readFileSync(
  join(import.meta.dirname, "../src/modulos/asistencia/Asistencia.module.css"),
  "utf8",
);

/** Lo que declara la regla propia de una clase del módulo. */
function reglaDe(clase: string) {
  return new RegExp(`^\\.${clase} \\{([^}]*)\\}`, "m").exec(ESTILOS)?.[1] ?? "";
}

it.each([
  { estado: "presente" as const, palabra: "Presente", clase: "presente", par: "ok" },
  { estado: "ausente" as const, palabra: "Ausente", clase: "ausente", par: "ausencia" },
  { estado: null, palabra: "Sin marcar", clase: "sin-marcar", par: "neutro" },
])("«$palabra» lleva su pastilla con el par $par", async ({ estado, palabra, clase, par }) => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1, estado)));
  await usuario.click(verPlanilla());

  const encontrada = pastilla(await fila("Alumno 1"));
  expect(encontrada.textContent).toBe(palabra);
  expect(encontrada.classList.contains(clase)).toBe(true);
  expect(reglaDe(clase)).toContain(`color: var(--si-${par}-texto);`);
  expect(reglaDe(clase)).toContain(`background: var(--si-${par}-fondo);`);
});
