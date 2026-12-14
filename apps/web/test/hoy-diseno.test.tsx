// Hoy como el diseño (0028): el profe de cada clase, quiénes vienen, faltan y recuperan, y las
// cuotas sin pagar de la sede, cada lista en una fila que se despliega.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const MOVILIDAD = "00000000-0000-4000-8000-0000000000f1";
const HAMACAS = "00000000-0000-4000-8000-0000000000f2";
const ANA = "00000000-0000-4000-8000-0000000000a1";
const BEA = "00000000-0000-4000-8000-0000000000a2";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T12:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function turno(id: string, nombre: string, desde: string, inscriptos: number, profe: string) {
  return {
    id,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 8,
    inscriptos,
    fecha: DIA,
    empiezaEn: `${DIA}T${desde}:00.000Z`,
    terminaEn: `${DIA}T${desde.replace(/^\d\d/, (h) => String(Number(h) + 1))}:00.000Z`,
    cancelada: false,
    profeId: "00000000-0000-4000-8000-0000000000e1",
    profe,
  };
}

function montarHoy(permisos: string[] = ["abonos.ver"]) {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(permisos),
    [`GET ${rutaDeFechas()}`]: pagina([
      turno(MOVILIDAD, "Movilidad", "16:00", 7, "Lucía Campos"),
      turno(HAMACAS, "Hamacas", "20:00", 5, "Mateo Flores"),
    ]),
    [`GET /api/asistencia/dia?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: {
        faltan: {
          total: 1,
          elementos: [
            {
              alumnoId: ANA,
              nombre: "Ana",
              apellido: "Pérez",
              fechaId: MOVILIDAD,
              viajeHasta: null,
            },
          ],
        },
        recuperan: {
          total: 1,
          elementos: [
            { alumnoId: BEA, nombre: "Bea", apellido: "Gómez", fechaId: HAMACAS, viajeHasta: null },
          ],
        },
      },
    },
    [`GET /api/abonos/cuotas/impagas?sede=${NORTE}&pagina=1&vienen=${DIA}`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 1,
        adeudado: 32_000,
        elementos: [
          {
            id: "00000000-0000-4000-8000-0000000000b1",
            alumnoId: ANA,
            planId: "00000000-0000-4000-8000-0000000000b2",
            sedeId: NORTE,
            desde: "2026-11-01",
            clases: 8,
            monto: 32_000,
            alumno: { nombre: "Ana", apellido: "Pérez", activo: true },
          },
        ],
      },
    },
  });
  return montarPanel();
}

describe("Hoy como el diseño", () => {
  it("cada clase muestra quién la da", async () => {
    montarHoy();
    const clases = await screen.findByRole("list", { name: "Clases de hoy" });
    expect(within(clases).getByText("Lucía Campos")).toBeDefined();
    expect(within(clases).getByText("Mateo Flores")).toBeDefined();
  });

  it("el resumen cuenta quiénes vienen, faltan y recuperan", async () => {
    montarHoy();
    const resumen = await screen.findByRole("region", { name: "Resumen del día" });
    const dato = (nombre: string) => within(resumen).getByText(nombre).nextElementSibling;
    await within(resumen).findByText("Faltan");
    expect(dato("Vienen")?.textContent).toBe("12");
    expect(dato("Faltan")?.textContent).toBe("1");
    expect(dato("Recuperan")?.textContent).toBe("1");
  });

  it("«Faltan hoy» y «Recuperan hoy» se despliegan con cada alumno y su clase", async () => {
    montarHoy();
    const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
    const faltan = await within(alumnos).findByRole("button", { name: /Faltan hoy/ });
    expect(faltan.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(faltan);
    expect(faltan.getAttribute("aria-expanded")).toBe("true");
    expect(within(alumnos).getByText("Pérez, Ana")).toBeDefined();
    expect(within(alumnos).getByText("13:00 · Movilidad")).toBeDefined();
    fireEvent.click(within(alumnos).getByRole("button", { name: /Recuperan hoy/ }));
    expect(within(alumnos).getByText("Gómez, Bea")).toBeDefined();
    expect(within(alumnos).getByText("17:00 · Hamacas")).toBeDefined();
  });

  it("con abonos.ver, las cuotas sin pagar de la sede con lo que suman", async () => {
    montarHoy();
    const hacer = await screen.findByRole("region", { name: "Para hacer hoy" });
    const cobrar = await within(hacer).findByRole("button", { name: /Cobrar hoy/ });
    expect(cobrar.textContent.replace(/\s/g, " ")).toContain("$ 32.000");
    expect(cobrar.textContent.replace(/\s/g, " ")).toContain("1 alumno viene a clase y debe");
    fireEvent.click(cobrar);
    expect(within(hacer).getByText("Pérez, Ana")).toBeDefined();
  });

  it("sin abonos.ver no pide las cuotas ni muestra «Para hacer hoy»", async () => {
    montarHoy([]);
    await screen.findByRole("region", { name: "Alumnos hoy" });
    expect(screen.queryByRole("region", { name: "Para hacer hoy" })).toBeNull();
  });
});
