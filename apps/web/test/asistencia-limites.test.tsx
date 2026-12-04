// Casos límite de la planilla en lote: lo marcado de alguien que deja de estar, y el máximo de
// marcas por pedido que pone el contrato.
import { screen, within } from "@testing-library/react";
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
  const base = planilla(alumnos(50), { total: 51 });
  const elementos = alumnos(50, null, 51).map((alumno, i) => ({
    ...alumno,
    recuperacionId: idDeAlumno(1000 + i),
  }));
  const primera = {
    ...base,
    cuerpo: {
      ...(base.cuerpo as object),
      recuperan: { pagina: 1, porPagina: 50, total: 50, elementos },
    },
  };
  const segunda = planilla(alumnos(1, null, 101), { pagina: 2, total: 51 });
  const { servidor, usuario } = await abrirAsistencia(TOMA, primera);
  servidor.responder(`GET ${PLANILLA}?pagina=2`, segunda);
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  const marcarPagina = () =>
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Marcar página como presentes",
    });
  await usuario.click(await screen.findByRole("button", { name: "Marcar página como presentes" }));

  const limite = /Se pueden guardar hasta 100 alumnos por vez/;
  expect(screen.getByText(limite)).toBeDefined();
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  const ultimo = await fila("Alumno 101");
  expect(marcarPagina().disabled).toBe(true);
  expect(opcion(ultimo, "Presente").disabled).toBe(true);
  expect(opcion(ultimo, "Ausente").disabled).toBe(true);

  await usuario.click(screen.getByRole("button", { name: "Anterior" }));
  // Lo ya marcado se puede seguir cambiando.
  await usuario.click(opcion(await fila("Alumno 2"), "Ausente"));
  const primero = await fila("Alumno 1");
  await usuario.click(within(primero).getByRole("button", { name: "Quitar marca" }));
  expect(screen.queryByText(limite)).toBeNull();
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  await fila("Alumno 101");
  await usuario.click(marcarPagina());
  await usuario.click(guardar());
  await screen.findByText("Planilla guardada.");

  const put = servidor.pedidos.find((p) => p.clave === `PUT ${PLANILLA}`);
  const { marcas } = put?.cuerpo as { marcas: { alumnoId: string; estado: string }[] };
  expect(marcas).toHaveLength(100);
  expect(marcas.find((marca) => marca.alumnoId === idDeAlumno(1))).toBeUndefined();
  expect(marcas).toContainEqual({ alumnoId: idDeAlumno(2), estado: "ausente" });
  expect(marcas).toContainEqual({ alumnoId: idDeAlumno(101), estado: "presente" });
});
