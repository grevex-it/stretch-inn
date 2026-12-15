// Clases de hoy: a la vista, la clase en curso (o la que sigue) y las dos siguientes. Las que ya
// pasaron y las que vienen después se muestran con un botón.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Una clase de una hora; `hora` en UTC (las 15 UTC son las 12 en Buenos Aires). */
function turno(hora: number) {
  const dos = (n: number) => String(n).padStart(2, "0");
  return {
    id: `00000000-0000-4000-8000-0000000000${dos(hora)}`,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre: `Clase ${dos(hora - 3)}`,
    cupo: 8,
    inscriptos: 4,
    fecha: DIA,
    empiezaEn: `${DIA}T${dos(hora)}:00:00.000Z`,
    terminaEn: `${DIA}T${dos(hora + 1)}:00:00.000Z`,
    cancelada: false,
    profeId: null,
    profe: null,
  };
}

/** Ocho clases: tres terminadas (8, 9 y 10), la de las 12 en curso y cuatro más. */
function montar(ahoraUtc: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T${ahoraUtc}.000Z`));
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET ${rutaDeFechas()}`]: pagina([11, 12, 13, 15, 16, 17, 18, 19].map(turno)),
    [`GET /api/asistencia/dia?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: { faltan: { total: 0, elementos: [] }, recuperan: { total: 0, elementos: [] } },
    },
  });
  return montarPanel();
}

async function clasesALaVista() {
  const lista = await screen.findByRole("list", { name: "Clases de hoy" });
  return within(lista)
    .getAllByRole("heading", { level: 3 })
    .map((titulo) => titulo.textContent);
}

describe("Clases de hoy: la próxima y las dos siguientes", () => {
  it("muestra la clase en curso y las dos siguientes", async () => {
    montar("15:30:00");
    expect(await clasesALaVista()).toEqual(["Clase 12", "Clase 13", "Clase 14"]);
  });

  it("las anteriores se ven con «Ver clases anteriores» y se vuelven a ocultar", async () => {
    montar("15:30:00");
    await clasesALaVista();
    const anteriores = screen.getByRole("button", { name: "Ver clases anteriores (3)" });
    expect(anteriores.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(anteriores);
    expect(await clasesALaVista()).toEqual([
      "Clase 08",
      "Clase 09",
      "Clase 10",
      "Clase 12",
      "Clase 13",
      "Clase 14",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Ocultar clases anteriores" }));
    expect(await clasesALaVista()).toEqual(["Clase 12", "Clase 13", "Clase 14"]);
  });

  it("las que siguen se ven con «Ver 2 clases más»", async () => {
    montar("15:30:00");
    await clasesALaVista();
    fireEvent.click(screen.getByRole("button", { name: "Ver 2 clases más" }));
    expect(await clasesALaVista()).toEqual([
      "Clase 12",
      "Clase 13",
      "Clase 14",
      "Clase 15",
      "Clase 16",
    ]);
    expect(screen.getByRole("button", { name: "Ocultar las siguientes" })).toBeDefined();
  });

  it("antes de la primera clase, sin botón de anteriores", async () => {
    montar("10:00:00");
    expect(await clasesALaVista()).toEqual(["Clase 08", "Clase 09", "Clase 10"]);
    expect(screen.queryByRole("button", { name: /clases anteriores/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ver 5 clases más" })).toBeDefined();
  });

  it("si ya terminaron todas, lo dice y ofrece verlas", async () => {
    montar("23:30:00");
    await screen.findByText("Ya terminaron las clases de hoy.");
    expect(screen.getByRole("button", { name: "Ver clases anteriores (8)" })).toBeDefined();
  });
});
