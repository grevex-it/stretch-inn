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
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(lista));
  servidor.responder(`PUT ${PLANILLA}`, { estado: 204 });
  await usuario.click(verPlanilla());
  await usuario.click(
    within(await fila("Alumno 2")).getByRole("button", { name: /Marcar ausente/ }),
  );
  await usuario.click(screen.getByRole("button", { name: "Marcar todos presentes" }));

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
