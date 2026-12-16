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
function montar(ahoraUtc: string, cantidad = 8) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T${ahoraUtc}.000Z`));
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET ${rutaDeFechas()}`]: pagina(
      [11, 12, 13, 15, 16, 17, 18, 19].slice(0, cantidad).map(turno),
    ),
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

describe("Resumen de clases de hoy", () => {
  it("muestra la actual y cuatro siguientes, despliega el día y vuelve al resumen", async () => {
    montar("15:30:00");
    expect(await clasesALaVista()).toEqual([
      "Clase 12",
      "Clase 13",
      "Clase 14",
      "Clase 15",
      "Clase 16",
    ]);
    const boton = screen.getByRole("button", { name: "Ver las 8 clases de hoy" });
    expect(boton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(boton);
    expect(await clasesALaVista()).toEqual([
      "Clase 08",
      "Clase 09",
      "Clase 10",
      "Clase 12",
      "Clase 13",
      "Clase 14",
      "Clase 15",
      "Clase 16",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Ver menos" }));
    expect(await clasesALaVista()).toHaveLength(5);
  });
  it("antes de empezar muestra las cinco primeras", async () => {
    montar("10:00:00");
    expect(await clasesALaVista()).toEqual([
      "Clase 08",
      "Clase 09",
      "Clase 10",
      "Clase 12",
      "Clase 13",
    ]);
  });
  it("al terminar muestra las cinco últimas y permite consultar todas", async () => {
    montar("23:30:00");
    expect(await clasesALaVista()).toEqual([
      "Clase 12",
      "Clase 13",
      "Clase 14",
      "Clase 15",
      "Clase 16",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Ver las 8 clases de hoy" }));
    expect(await clasesALaVista()).toHaveLength(8);
  });
});

it("resume clases y asistencia prevista de la sede", async () => {
  montar("15:30:00");
  await clasesALaVista();
  expect((await screen.findByText("Vienen")).nextElementSibling?.textContent).toBe("32");
  expect(within(screen.getByRole("main")).getByText("Clases").nextElementSibling?.textContent).toBe(
    "8",
  );
  expect(screen.queryByText("A cobrar")).toBeNull();
});

it("con cinco clases se ven todas sin desplegar", async () => {
  montar("15:30:00", 5);
  expect(await clasesALaVista()).toHaveLength(5);
  expect(screen.queryByRole("button", { name: /Ver las/ })).toBeNull();
});
