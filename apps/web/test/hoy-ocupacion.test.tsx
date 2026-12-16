// Los cupos se muestran en cada clase.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T12:30:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function turno(n: number, nombre: string, desde: number, inscriptos: number, cancelada = false) {
  const hora = (h: number) => `${DIA}T${String(h).padStart(2, "0")}:00:00.000Z`;
  return {
    id: `00000000-0000-4000-8000-0000000000f${String(n)}`,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 8,
    inscriptos,
    fecha: DIA,
    empiezaEn: hora(desde),
    terminaEn: hora(desde + 1),
    cancelada,
    profeId: null,
    profe: null,
  };
}

function montarHoy() {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET ${rutaDeFechas()}`]: pagina([
      turno(1, "Movilidad", 11, 5),
      turno(2, "Hamacas", 12, 7),
      turno(3, "Pilates", 15, 2, true),
      turno(4, "Movilidad", 20, 8),
    ]),
    [`GET /api/asistencia/dia?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: { faltan: { total: 0, elementos: [] }, recuperan: { total: 0, elementos: [] } },
    },
  });
  return montarPanel();
}

describe("Hoy: cupos en las clases", () => {
  it("muestra los cupos junto al horario sin repetir el gráfico", async () => {
    montarHoy();
    const lista = await screen.findByRole("list", { name: "Clases de hoy" });
    expect(within(lista).getByRole("img", { name: "7 de 8 lugares" })).toBeDefined();
    expect(screen.queryByRole("region", { name: "Ocupación del día" })).toBeNull();
  });
});
