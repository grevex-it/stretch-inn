// Guardar la planilla es optimista (0013): los estados se ven antes de que responda la API y, si
// falla, vuelven a como estaban, con el motivo.
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  demorarElGuardado,
  fila,
  marcaElegida,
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

const guardar = () => screen.getByRole("button", { name: "Guardar planilla" });

it("muestra los estados nuevos mientras guarda y no deja enviar dos veces", async () => {
  const { usuario } = await abrirAsistencia(TOMA, planilla(alumnos(2)));
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  const api = demorarElGuardado();
  await usuario.click(guardar());

  const guardando = screen.getByRole<HTMLButtonElement>("button", { name: "Guardando…" });
  expect(guardando.disabled).toBe(true);
  await vi.waitFor(async () => {
    expect(pastilla(await fila("Alumno 1")).textContent).toBe("Presente");
  });
  expect(pastilla(await fila("Alumno 2")).textContent).toBe("Sin marcar");
  await usuario.click(guardando);
  expect(api.puts()).toBe(1);
});

it("si la API falla, vuelven los estados previos y se ve el motivo", async () => {
  const antes = [...alumnos(1, "ausente"), ...alumnos(1, null, 2)];
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(antes));
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  await usuario.click(opcion(await fila("Alumno 2"), "Presente"));
  // Tampoco se puede volver a consultar: lo que se ve sale solo de la vuelta atrás.
  servidor.responder(`GET ${PLANILLA}?pagina=1`, { estado: 500 });
  const api = demorarElGuardado();
  await usuario.click(guardar());
  await vi.waitFor(async () => {
    expect(pastilla(await fila("Alumno 2")).textContent).toBe("Presente");
  });

  const motivo = "Todavía falta para esta clase: la asistencia se toma desde una hora antes.";
  api.responder(409, { error: { codigo: "todavia-no-empieza", mensaje: motivo } });

  expect(await screen.findByText(motivo)).toBeDefined();
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  expect(pastilla(await fila("Alumno 2")).textContent).toBe("Sin marcar");
  // Lo elegido se conserva para reintentar con un solo toque.
  expect(marcaElegida(await fila("Alumno 2"))).toBe("Presente");
  expect(guardar()).toBeDefined();
});
