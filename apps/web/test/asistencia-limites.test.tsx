// Casos límite de la planilla en lote: lo marcado de alguien que deja de estar, y el máximo de
// marcas por pedido que pone el contrato.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  fila,
  idDeAlumno,
  opcion,
  PLANILLA,
  planilla,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";
import type { Respuesta } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const RESERVA = "00000000-0000-4000-8000-0000000000b1";
const guardar = () => screen.getByRole<HTMLButtonElement>("button", { name: "Guardar planilla" });

/** La planilla de un inscripto, con o sin alguien que recupera. */
function conQuienRecupera(recupera: boolean): Respuesta {
  const base = planilla(alumnos(1));
  const elementos = recupera
    ? alumnos(1, null, 2).map((alumno) => ({ ...alumno, recuperacionId: RESERVA }))
    : [];
  const recuperan = { pagina: 1, porPagina: 50, total: elementos.length, elementos };
  return { estado: 200, cuerpo: { ...(base.cuerpo as object), recuperan } };
}

it("al anular una recuperación se olvida lo marcado de esa persona", async () => {
  const permisos = [...TOMA, "asistencia.recuperar"];
  const { servidor, usuario } = await abrirAsistencia(permisos, conQuienRecupera(true));
  servidor.responder(`DELETE /api/asistencia/recuperaciones/${RESERVA}`, () => {
    servidor.responder(`GET ${PLANILLA}?pagina=1`, conQuienRecupera(false));
    return { estado: 204 };
  });
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());

  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  const recupera = await fila("Alumno 2");
  await usuario.click(opcion(recupera, "Presente"));
  await usuario.click(within(recupera).getByText("Anular recuperación"));
  await usuario.click(within(recupera).getByRole("button", { name: "Confirmar anulación" }));
  await vi.waitFor(() => {
    expect(screen.queryByText("Alumno 2")).toBeNull();
  });
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  expect(servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`)?.cuerpo).toEqual({
    marcas: [{ alumnoId: idDeAlumno(1), estado: "presente" }],
  });
});

it("al llegar a 100 marcas no deja sumar otra, y quitando una vuelve a dejar", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(101)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  const ultimo = await fila("Alumno 101");
  // Clic directo: marcar 100 como una persona haría el test lentísimo.
  const presentes = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
    (radio) => radio.closest("label")?.textContent === "Presente",
  );
  for (const radio of presentes.slice(0, 100)) fireEvent.click(radio);

  const limite = /Se pueden guardar hasta 100 alumnos por vez/;
  expect(screen.getByText(limite)).toBeDefined();
  expect(opcion(ultimo, "Presente").disabled).toBe(true);
  expect(opcion(ultimo, "Ausente").disabled).toBe(true);
  // Lo ya marcado se puede seguir cambiando.
  const primero = await fila("Alumno 1");
  expect(opcion(primero, "Ausente").disabled).toBe(false);

  fireEvent.click(within(primero).getByRole("button", { name: "Quitar marca" }));
  expect(screen.queryByText(limite)).toBeNull();
  await usuario.click(opcion(ultimo, "Presente"));
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  const put = servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`);
  expect((put?.cuerpo as { marcas: unknown[] }).marcas).toHaveLength(100);
});
