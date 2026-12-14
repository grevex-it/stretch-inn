// Hoy con lo de la fase 3 (0028): quién está de viaje y cuándo vuelve, qué alumnos tienen datos
// incompletos (celular o ficha médica), quién cumple años y lo que hay que pagar. Cada fila solo
// con su permiso.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { alumno, pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const CLASE = "00000000-0000-4000-8000-0000000000f1";
const JULIA = "00000000-0000-4000-8000-0000000000a1";
const ANA = "00000000-0000-4000-8000-0000000000a2";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T12:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const falta = (alumnoId: string, nombre: string, apellido: string, viajeHasta: string | null) => ({
  alumnoId,
  nombre,
  apellido,
  fechaId: CLASE,
  viajeHasta,
});

function montarHoy(permisos: string[]) {
  const sinCelular = { ...alumno(JULIA, "Joaquín", "Acosta"), telefono: null };
  const sinFicha = { ...alumno(ANA, "Francisco", "Arce"), fichaMedicaFirmada: false };
  const conTodo = { ...alumno(ANA, "Mara", "Bravo"), telefono: null, fichaMedicaFirmada: false };
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(permisos),
    [`GET ${rutaDeFechas()}`]: pagina([]),
    [`GET /api/asistencia/dia?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: {
        faltan: {
          total: 2,
          elementos: [
            falta(JULIA, "Julia", "Duarte", "2026-12-15"),
            falta(ANA, "Ana", "Pérez", null),
          ],
        },
        recuperan: { total: 0, elementos: [] },
      },
    },
    [`GET /api/alumnos?cumplen=${DIA.slice(5)}&pagina=1`]: pagina([alumno(ANA, "Lola", "Campos")]),
    "GET /api/alumnos?incompletos=si&pagina=1": pagina(
      [sinCelular, sinFicha, conTodo].map((a) => ({ ...a, fichaMedicaFirmada: a === sinCelular })),
    ),
    [`GET /api/gastos/vencimientos?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 2,
        aPagar: 364_100,
        elementos: [
          {
            id: "00000000-0000-4000-8000-0000000000b1",
            sedeId: NORTE,
            concepto: "Alquiler del salón",
            monto: 350_000,
            venceEl: "2026-12-10",
            categoria: "alquiler",
            anterior: { monto: 350_000, venceEl: "2026-11-10" },
          },
          {
            id: "00000000-0000-4000-8000-0000000000b2",
            sedeId: NORTE,
            concepto: "Agua",
            monto: 14_100,
            venceEl: "2026-12-15",
            categoria: "servicios",
            anterior: { monto: 13_000, venceEl: "2026-11-15" },
          },
        ],
      },
    },
  });
  return montarPanel();
}

const texto = (elemento: Element) => elemento.textContent.replace(/\s/g, " ");

it("«De viaje» dice quién está de viaje y cuándo vuelve, y «Faltan hoy» lo marca", async () => {
  montarHoy([]);
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  const viaje = await within(alumnos).findByRole("button", { name: /De viaje/ });
  expect(texto(viaje)).toContain("Julia Duarte, vuelve el 15/12");
  fireEvent.click(viaje);
  expect(within(alumnos).getByText("vuelve el 15/12")).toBeDefined();
  fireEvent.click(within(alumnos).getByRole("button", { name: /Faltan hoy/ }));
  expect(within(alumnos).getByText(/· de viaje/)).toBeDefined();
});

it("con personas.ver, «Faltan datos» lista qué le falta a cada alumno", async () => {
  montarHoy(["personas.ver"]);
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  const datos = await within(alumnos).findByRole("button", { name: /Faltan datos/ });
  expect(texto(datos)).toContain("3 alumnos con datos incompletos");
  fireEvent.click(datos);
  expect(within(alumnos).getByText("celular")).toBeDefined();
  expect(within(alumnos).getByText("ficha médica")).toBeDefined();
  expect(within(alumnos).getByText("celular y ficha médica")).toBeDefined();
});

it("sin personas.ver no pide los incompletos", async () => {
  montarHoy([]);
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  await within(alumnos).findByRole("button", { name: /De viaje/ });
  expect(within(alumnos).queryByRole("button", { name: /Faltan datos/ })).toBeNull();
});

it("con gastos.ver, «Para pagar» con lo que suma y cómo viene cada vencimiento", async () => {
  montarHoy(["gastos.ver"]);
  const hacer = await screen.findByRole("region", { name: "Para hacer hoy" });
  const pagar = await within(hacer).findByRole("button", { name: /Para pagar/ });
  expect(texto(pagar)).toContain("2 vencimientos · el agua aumentó");
  expect(texto(pagar)).toContain("$ 364.100");
  fireEvent.click(pagar);
  expect(within(hacer).getByText("vence 10/12 · igual que nov.")).toBeDefined();
  expect(within(hacer).getByText("vence 15/12 · ↑ 8% vs nov.")).toBeDefined();
});

it("con personas.ver, «Cumpleaños» dice quién cumple hoy", async () => {
  montarHoy(["personas.ver"]);
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  const cumple = await within(alumnos).findByRole("button", { name: /Cumpleaños/ });
  expect(texto(cumple)).toContain("Lola Campos cumple hoy");
});

it("sin personas.ver no muestra «Cumpleaños»", async () => {
  montarHoy([]);
  const alumnos = await screen.findByRole("region", { name: "Alumnos hoy" });
  await within(alumnos).findByRole("button", { name: /De viaje/ });
  expect(within(alumnos).queryByRole("button", { name: /Cumpleaños/ })).toBeNull();
});
