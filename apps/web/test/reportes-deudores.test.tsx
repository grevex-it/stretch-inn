// «Deudores» en Cobranza (0028): con una sede y abonos.ver, quién debe, hace cuántos días y cuánto,
// con el total arriba. Sin abonos.ver no se pide.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const HOY = "2026-12-14";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${HOY}T15:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const cuota = (id: string, apellido: string, nombre: string, desde: string, monto: number) => ({
  id: `00000000-0000-4000-8000-0000000000${id}`,
  alumnoId: `00000000-0000-4000-8000-0000000001${id}`,
  planId: "00000000-0000-4000-8000-0000000002aa",
  sedeId: NORTE,
  desde,
  clases: 4,
  monto,
  alumno: { nombre, apellido, activo: true },
});

function montar(permisos: string[]) {
  const parametros = new URLSearchParams({ desde: "2026-12-01", hasta: HOY, sedes: NORTE });
  servidorFalso({
    [`GET /api/reportes?desde=2026-11-01&hasta=2026-11-30&sedes=${NORTE}`]: {
      estado: 200,
      cuerpo: {
        caja: [],
        gastos: [],
        cuotas: [
          { sedeId: NORTE, generadas: 0, generado: 0, impagas: 0, adeudado: 0, alumnosConDeuda: 0 },
        ],
        asistencia: [],
        ocupacion: [],
        alumnos: null,
      },
    },
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos }),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        caja: [],
        gastos: [],
        cuotas: [
          {
            sedeId: NORTE,
            generadas: 3,
            generado: 90,
            impagas: 2,
            adeudado: 59_500,
            alumnosConDeuda: 2,
          },
        ],
        asistencia: [],
        ocupacion: [],
        alumnos: null,
      },
    },
    [`GET /api/abonos/cuotas/impagas?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 2,
        adeudado: 59_500,
        elementos: [
          cuota("c1", "Correa", "Milena", "2026-11-23", 32_000),
          cuota("c2", "Campos", "Lola", "2026-12-10", 27_500),
        ],
      },
    },
  });
  return montarPanel();
}

it("con abonos.ver, Cobranza lista los deudores con días de atraso y el total", async () => {
  const usuario = montar(["reportes.ver", "abonos.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Finanzas" }));
  const deudores = await screen.findByRole("region", { name: "Deudores" });
  expect(within(deudores).getByText("$ 59.500")).toBeDefined();
  const filas = within(deudores).getAllByRole("listitem");
  const [primera, segunda] = filas;
  if (!primera || !segunda) throw new Error("Faltan filas de deudores.");
  expect(filas.map((f) => f.textContent.replace(/\s/g, " "))).toEqual([
    expect.stringContaining("Correa, Milena"),
    expect.stringContaining("Campos, Lola"),
  ]);
  expect(within(primera).getByRole("img", { name: "Vencida hace 21 días" })).toBeDefined();
  expect(within(primera).getByText("$ 32.000")).toBeDefined();
  expect(within(segunda).getByRole("img", { name: "Vencida hace 4 días" })).toBeDefined();
});

it("sin abonos.ver, Cobranza no muestra deudores", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Finanzas" }));
  await screen.findByRole("tabpanel", { name: "Finanzas" });
  expect(screen.queryByRole("region", { name: "Deudores" })).toBeNull();
});

it("al volver a noviembre oculta las deudas actuales en resumen y finanzas", async () => {
  const usuario = montar(["reportes.ver", "abonos.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await screen.findByRole("region", { name: "Deudores" });
  await usuario.click(screen.getByRole("button", { name: "Mes anterior" }));
  await screen.findByText(/0 adeudado/);
  expect(screen.queryByRole("region", { name: "Deudores" })).toBeNull();
  await usuario.click(screen.getByRole("tab", { name: "Finanzas" }));
  await screen.findByRole("heading", { name: "Cuotas" });
  expect(screen.queryByRole("heading", { name: "Deudores" })).toBeNull();
});
