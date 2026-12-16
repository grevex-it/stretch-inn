import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  fila,
  idDeAlumno,
  pastilla,
  PLANILLA,
  planilla,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("marca los presentes de una vez, respeta ausencias y guarda las excepciones en un solo PUT", async () => {
  const lista = [...alumnos(1, "ausente"), ...alumnos(3, null, 2)];
  const { servidor, usuario } = await abrirAsistencia(
    TOMA,
    planilla(lista, { porPagina: 4, total: 5 }),
  );
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  await usuario.click(
    within(await fila("Alumno 2")).getByRole("button", { name: /Marcar ausente/ }),
  );
  await usuario.click(screen.getByRole("button", { name: "Marcar página como presentes" }));

  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  expect(pastilla(await fila("Alumno 2")).textContent).toBe("Ausente");
  expect(pastilla(await fila("Alumno 3")).textContent).toBe("Presente");
  expect(within(await fila("Alumno 3")).getByText("Sin guardar")).toBeDefined();
  expect(servidor.pedidos.filter((p) => p.clave.startsWith("PUT"))).toHaveLength(0);
  await usuario.click(
    within(await fila("Alumno 4")).getByRole("button", { name: /Marcar ausente/ }),
  );
  await usuario.click(screen.getByRole("button", { name: "Guardar planilla" }));
  await screen.findByText("Planilla guardada.");
  expect(
    servidor.pedidos.filter((p) => p.clave === `PUT ${PLANILLA}`).map((p) => p.cuerpo),
  ).toEqual([
    {
      marcas: [
        { alumnoId: idDeAlumno(2), estado: "ausente" },
        { alumnoId: idDeAlumno(3), estado: "presente" },
        { alumnoId: idDeAlumno(4), estado: "ausente" },
      ],
    },
  ]);
});

it("permite deshacer el marcado de una página sin borrar una excepción posterior", async () => {
  const primera = planilla(alumnos(2), { porPagina: 2, total: 3 });
  const segunda = planilla(alumnos(1, null, 3), { pagina: 2, porPagina: 2, total: 3 });
  const { servidor, usuario } = await abrirAsistencia(TOMA, primera);
  servidor.responder(`GET ${PLANILLA}?pagina=2`, segunda);
  await usuario.click(verPlanilla());
  await usuario.click(screen.getByRole("button", { name: "Marcar página como presentes" }));
  await usuario.click(
    within(await fila("Alumno 1")).getByRole("button", { name: /Marcar ausente/ }),
  );
  await usuario.click(screen.getByRole("button", { name: "Deshacer marcado en lote" }));
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  expect(pastilla(await fila("Alumno 2")).textContent).toBe("Sin marcar");
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  expect(pastilla(await fila("Alumno 3")).textContent).toBe("Sin marcar");
});

it("guarda las faltas y completa solo los presentes sin marcar", async () => {
  const lista = [...alumnos(1, "ausente"), ...alumnos(3, null, 2)];
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(lista));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  await screen.findByRole("button", { name: "Guardar con el resto presente" });
  await usuario.click(
    within(await fila("Alumno 2")).getByRole("button", { name: /Marcar ausente/ }),
  );
  await usuario.click(screen.getByRole("button", { name: "Guardar con el resto presente" }));
  await screen.findByText("Planilla guardada.");
  expect(servidor.pedidos.filter((p) => p.clave.startsWith("PUT")).map((p) => p.cuerpo)).toEqual([
    {
      marcas: [
        { alumnoId: idDeAlumno(2), estado: "ausente" },
        { alumnoId: idDeAlumno(3), estado: "presente" },
        { alumnoId: idDeAlumno(4), estado: "presente" },
      ],
    },
  ]);
});

it("confirma toda la clase con un clic", async () => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(2)));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  await usuario.click(await screen.findByRole("button", { name: "Guardar todos presentes" }));
  await screen.findByText("Planilla guardada.");
  expect(servidor.pedidos.filter((p) => p.clave.startsWith("PUT")).map((p) => p.cuerpo)).toEqual([
    { marcas: [1, 2].map((n) => ({ alumnoId: idDeAlumno(n), estado: "presente" })) },
  ]);
});
it("pide revisar un aviso antes de confirmar al resto", async () => {
  const lista = alumnos(2).map((a, i) => (i === 0 ? { ...a, avisoId: idDeAlumno(9) } : a));
  const { usuario } = await abrirAsistencia(TOMA, planilla(lista));
  await usuario.click(verPlanilla());
  await screen.findByText("Revisá las ausencias con aviso.");
  expect(screen.queryByRole("button", { name: /Guardar todos|Guardar con el resto/ })).toBeNull();
});

it("comparte las marcas entre Sala y Lista sin guardar al cambiar de vista", async () => {
  const { usuario, servidor } = await abrirAsistencia(TOMA, planilla(alumnos(2)));
  await usuario.click(verPlanilla());
  await usuario.click(await screen.findByRole("button", { name: "Sala" }));
  await usuario.click(screen.getByRole("button", { name: /Alumno 1/ }));
  const panel = screen.getByRole("dialog");
  await usuario.click(within(panel).getByRole("button", { name: /Marcar ausente/ }));
  await usuario.click(within(panel).getByRole("button", { name: "Volver a la sala" }));
  await usuario.click(screen.getByRole("button", { name: "Lista" }));
  expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  expect(servidor.pedidos.filter((p) => p.clave.startsWith("PUT"))).toHaveLength(0);
});
