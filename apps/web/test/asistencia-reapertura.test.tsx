// Mientras se guarda, lo marcado manda sobre lo que conteste una consulta: reabrir la planilla no
// puede mostrar el estado de antes.
import { act, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  demorarElGuardado,
  fila,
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

const asentar = () => act(() => new Promise<void>((listo) => setTimeout(listo, 50)));

it("al reabrir antes de que responda el guardado se sigue viendo lo marcado", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  const api = demorarElGuardado();
  await usuario.click(screen.getByRole("button", { name: "Guardar planilla" }));
  const consultas = () => servidor.pedidos.filter((p) => p.clave === `GET ${PLANILLA}?pagina=1`);
  const antes = consultas().length;

  await usuario.click(verPlanilla("Flexibilidad"));
  // La API todavía no guardó: contesta como estaba.
  await usuario.click(verPlanilla("Stretching"));
  await vi.waitFor(() => {
    expect(consultas().length).toBeGreaterThan(antes);
  });
  await asentar();
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Presente");

  // Al terminar bien queda lo guardado, aunque la recarga falle.
  servidor.responder(`GET ${PLANILLA}?pagina=1`, { estado: 500 });
  api.responder(204);
  expect(await screen.findByText("Planilla guardada.")).toBeDefined();
  await asentar();
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Presente");
});
