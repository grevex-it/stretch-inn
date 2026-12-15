// Las filas de «Alumnos hoy» se despliegan con tres alumnos a la vista y «Ver N más» para el resto.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const FECHA = "00000000-0000-4000-8000-0000000000f1";

afterEach(() => {
  vi.unstubAllGlobals();
});

const falta = (n: number) => ({
  alumnoId: `00000000-0000-4000-8000-0000000000a${String(n)}`,
  nombre: `Alumno${String(n)}`,
  apellido: `Apellido${String(n)}`,
  fechaId: FECHA,
  viajeHasta: null,
});

function montar(cuantos: number) {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET ${rutaDeFechas()}`]: pagina([]),
    [`GET /api/asistencia/dia?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: {
        faltan: { total: cuantos, elementos: Array.from({ length: cuantos }, (_, i) => falta(i)) },
        recuperan: { total: 0, elementos: [] },
      },
    },
  });
  return montarPanel();
}

async function abrirFaltan() {
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  fireEvent.click(await within(alumnos).findByRole("button", { name: /Faltan hoy/ }));
  return alumnos;
}

const nombres = (region: HTMLElement) =>
  within(region)
    .getAllByRole("listitem")
    .map((item) => item.firstElementChild?.textContent);

describe("Alumnos hoy: tres a la vista y «Ver más»", () => {
  it("al desplegar una fila se ven tres y «Ver 2 más» muestra el resto", async () => {
    montar(5);
    const alumnos = await abrirFaltan();
    expect(nombres(alumnos)).toEqual([
      "Apellido0, Alumno0",
      "Apellido1, Alumno1",
      "Apellido2, Alumno2",
    ]);
    fireEvent.click(within(alumnos).getByRole("button", { name: "Ver 2 más" }));
    expect(nombres(alumnos)).toHaveLength(5);
    fireEvent.click(within(alumnos).getByRole("button", { name: "Ver menos" }));
    expect(nombres(alumnos)).toHaveLength(3);
  });

  it("con tres o menos no hay botón", async () => {
    montar(3);
    const alumnos = await abrirFaltan();
    expect(nombres(alumnos)).toHaveLength(3);
    expect(within(alumnos).queryByRole("button", { name: /Ver \d+ más|Ver menos/ })).toBeNull();
  });
});
