// Asistencia como el diseño (0028): se elige el día con flechas y cada clase de ese día es una
// pestaña; la elegida muestra su planilla. Arranca en la clase en curso o en la que sigue.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso, type Respuesta } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const MANANA = new Date(Date.parse(`${DIA}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const MOVILIDAD = "00000000-0000-4000-8000-0000000000f1";
const HAMACAS = "00000000-0000-4000-8000-0000000000f2";
const PILATES = "00000000-0000-4000-8000-0000000000f3";
const OTRO_DIA = "00000000-0000-4000-8000-0000000000f4";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T15:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function clase(id: string, nombre: string, dia: string, horaUtc: number, inscriptos: number) {
  const hora = (h: number) => `${dia}T${String(h).padStart(2, "0")}:00:00.000Z`;
  return {
    id,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 8,
    inscriptos,
    fecha: dia,
    empiezaEn: hora(horaUtc),
    terminaEn: hora(horaUtc + 1),
    cancelada: id === PILATES,
    profeId: null,
    profe: null,
  };
}

function planillaDe(id: string, nombre: string, dia: string): Respuesta {
  const { claseId, cupo, empiezaEn, terminaEn, cancelada } = clase(id, nombre, dia, 16, 0);
  return {
    estado: 200,
    cuerpo: {
      fecha: {
        id,
        claseId,
        sedeId: NORTE,
        nombre,
        cupo,
        fecha: dia,
        empiezaEn,
        terminaEn,
        cancelada,
      },
      alumnos: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
      recuperan: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
      lugares: 0,
    },
  };
}

async function abrir() {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET /api/agenda/ocurrencias?sede=${NORTE}&desde=${DIA}&pagina=1`]: pagina([
      clase(MOVILIDAD, "Movilidad", DIA, 11, 5),
      clase(HAMACAS, "Hamacas", DIA, 16, 7),
      clase(PILATES, "Pilates", DIA, 21, 0),
      clase(OTRO_DIA, "Stretching", MANANA, 12, 3),
    ]),
    [`GET /api/agenda/ocurrencias?sede=${NORTE}&desde=${MANANA}&pagina=1`]: pagina([
      clase(OTRO_DIA, "Stretching", MANANA, 12, 3),
    ]),
    [`GET /api/asistencia/fechas/${MOVILIDAD}?pagina=1`]: planillaDe(MOVILIDAD, "Movilidad", DIA),
    [`GET /api/asistencia/fechas/${HAMACAS}?pagina=1`]: planillaDe(HAMACAS, "Hamacas", DIA),
    [`GET /api/asistencia/fechas/${OTRO_DIA}?pagina=1`]: planillaDe(OTRO_DIA, "Stretching", MANANA),
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Asistencia" }));
  return usuario;
}

const pestanas = async () =>
  within(await screen.findByRole("tablist", { name: "Clases del día" })).getAllByRole("tab");

describe("Asistencia: el día y una pestaña por clase", () => {
  it("una pestaña por clase del día, con su hora y su ocupación", async () => {
    await abrir();
    expect((await pestanas()).map((tab) => tab.getAttribute("aria-label"))).toEqual([
      "08:00 · Movilidad · 5 de 8 lugares",
      "13:00 · Hamacas · 7 de 8 lugares",
      "18:00 · Pilates · cancelada",
    ]);
    expect(screen.queryByText("Semana desde")).toBeNull();
  });

  it("arranca en la clase que sigue y muestra su planilla", async () => {
    await abrir();
    const elegida = (await pestanas()).find((tab) => tab.getAttribute("aria-selected") === "true");
    expect(elegida?.getAttribute("aria-label")).toBe("13:00 · Hamacas · 7 de 8 lugares");
    const panel = screen.getByRole("tabpanel");
    expect(
      await within(panel).findByRole("heading", { name: /Planilla de Hamacas/ }),
    ).toBeDefined();
  });

  it("tocar otra pestaña abre su planilla", async () => {
    const usuario = await abrir();
    const [movilidad] = await pestanas();
    if (!movilidad) throw new Error("Falta la pestaña de Movilidad.");
    await usuario.click(movilidad);
    expect(movilidad.getAttribute("aria-selected")).toBe("true");
    const panel = screen.getByRole("tabpanel");
    expect(
      await within(panel).findByRole("heading", { name: /Planilla de Movilidad/ }),
    ).toBeDefined();
  });

  it("con las flechas del teclado pasa a la pestaña de al lado y deja el foco ahí", async () => {
    const usuario = await abrir();
    const [movilidad, hamacas, pilates] = await pestanas();
    hamacas?.focus();
    await usuario.keyboard("{ArrowRight}");
    expect(pilates?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(pilates);
    await usuario.keyboard("{ArrowRight}");
    expect(movilidad?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(movilidad);
  });

  it("con «Día siguiente» muestra las clases de mañana", async () => {
    const usuario = await abrir();
    await pestanas();
    await usuario.click(screen.getByRole("button", { name: "Día siguiente" }));
    await screen.findByRole("tab", { name: /Stretching/ });
    expect((await pestanas()).map((tab) => tab.getAttribute("aria-label"))).toEqual([
      "09:00 · Stretching · 3 de 8 lugares",
    ]);
  });
});
