// El viaje (0022): desde Asistencia se avisa de una vez que un alumno no viene en un período. Cada
// fecha de su horario fijo queda avisada y su lugar libre para recuperar.
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { alumno, pagina } from "./alumnos-datos.ts";
import { abrirAsistencia, alumnos, planilla } from "./asistencia-datos.ts";
import { NORTE } from "./render.tsx";
import type { Respuesta } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const JULIA = "00000000-0000-4000-8000-0000000000aa";
const VIAJE = `/api/asistencia/alumnos/${JULIA}/ausencias`;

async function abrirViaje(respuesta: Respuesta = { estado: 201, cuerpo: { avisos: 3 } }) {
  const { servidor, usuario } = await abrirAsistencia(
    ["asistencia.avisar", "personas.ver"],
    planilla(alumnos(1)),
  );
  servidor.responder(
    "GET /api/alumnos?buscar=Julia&pagina=1",
    pagina([alumno(JULIA, "Julia", "Duarte")]),
  );
  servidor.responder(`POST ${VIAJE}`, respuesta);
  await usuario.click(screen.getByRole("button", { name: "Avisar un viaje" }));
  await usuario.type(screen.getByRole("searchbox", { name: "Buscar alumno" }), "Julia");
  await usuario.click(await screen.findByRole("button", { name: "Julia Duarte" }));
  return { servidor, usuario };
}

it("avisa las fechas del período en la sede y dice cuántas", async () => {
  const { servidor, usuario } = await abrirViaje();
  await usuario.type(screen.getByLabelText("Desde"), "2026-12-07");
  await usuario.type(screen.getByLabelText("Hasta"), "2026-12-14");
  await usuario.click(screen.getByRole("button", { name: "Avisar viaje" }));

  expect(await screen.findByText("Listo: Julia Duarte no viene en 3 clases.")).toBeDefined();
  expect(servidor.pedidos.find((p) => p.clave === `POST ${VIAJE}`)?.cuerpo).toEqual({
    sedeId: NORTE,
    desde: "2026-12-07",
    hasta: "2026-12-14",
  });
});

it("si no tiene clases en ese período, lo dice y deja corregir las fechas", async () => {
  const { usuario } = await abrirViaje({
    estado: 422,
    cuerpo: {
      error: {
        codigo: "sin-fechas",
        mensaje: "En ese período no tiene clases de su horario fijo para avisar.",
      },
    },
  });
  await usuario.type(screen.getByLabelText("Desde"), "2026-12-07");
  await usuario.type(screen.getByLabelText("Hasta"), "2026-12-08");
  await usuario.click(screen.getByRole("button", { name: "Avisar viaje" }));
  expect(
    await screen.findByText("En ese período no tiene clases de su horario fijo para avisar."),
  ).toBeDefined();
  expect(screen.getByLabelText<HTMLInputElement>("Desde").value).toBe("2026-12-07");
});
