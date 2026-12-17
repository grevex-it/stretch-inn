import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => vi.unstubAllGlobals());
it("muestra resultados por sede y evita un saldo con alcances distintos", async () => {
  const hoy = fechaLocal("America/Argentina/Buenos_Aires");
  const parametros = new URLSearchParams({
    desde: hoy.slice(0, 8) + "01",
    hasta: hoy,
    sedes: [NORTE, SUR].join(","),
  });
  servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos: ["reportes.ver"] },
    ),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        caja: [{ sedeId: NORTE, cobrado: 500, porMedio: { efectivo: 500 }, pagos: 1, anulados: 0 }],
        gastos: [
          { sedeId: SUR, gastado: 100, porCategoria: { otros: 100 }, gastos: 1, anulados: 0 },
        ],
        cuotas: [],
        asistencia: [],
        ocupacion: [],
        alumnos: null,
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Finanzas" }));
  expect(await screen.findByText(/Norte:.*500/)).toBeDefined();
  expect(screen.getByText(/Sur:.*100/)).toBeDefined();
  expect(screen.queryByText("Saldo del período")).toBeNull();
  expect(screen.queryByText("Alumnos del centro")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Ocupación y cupos" })).toBeNull();
});

it("muestra ocupación por sede y la calcula sobre todos los cupos del período", async () => {
  const hoy = fechaLocal("America/Argentina/Buenos_Aires");
  const parametros = new URLSearchParams({
    desde: hoy.slice(0, 8) + "01",
    hasta: hoy,
    sedes: [NORTE, SUR].join(","),
  });
  const datos = { caja: [], gastos: [], cuotas: [], asistencia: [], alumnos: null };
  servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos: ["reportes.ver"] },
    ),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        ...datos,
        ocupacion: [
          { sedeId: NORTE, cupos: 10, ocupados: 9, libres: 1 },
          { sedeId: SUR, cupos: 30, ocupados: 3, libres: 27 },
        ],
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Clases" }));
  expect(await screen.findByRole("heading", { name: "Ocupación y cupos" })).toBeDefined();
  const indicadores = screen.getByRole("group", { name: "Cupos del período" });
  expect(indicadores.textContent).toMatch(/Cupos40Ocupados12Libres28Ocupación30\s?%/);
  const ayuda = screen.getByText("Cómo se calcula");
  await usuario.click(ayuda);
  expect(ayuda.closest("details")?.open).toBe(true);
  expect(screen.getByText(/Norte: 10 cupos · 9 ocupados · 1 libre · 90\s?%/)).toBeDefined();
  expect(screen.getByText(/Sur: 30 cupos · 3 ocupados · 27 libres · 10\s?%/)).toBeDefined();
  expect(screen.queryByText(/No tenés permisos/)).toBeNull();
});

it("con la sede del menú sin clases en el período, lo dice", async () => {
  const hoy = fechaLocal("America/Argentina/Buenos_Aires");
  const parametros = new URLSearchParams({ desde: hoy.slice(0, 8) + "01", hasta: hoy, sedes: SUR });
  servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos: ["reportes.ver"], sedeActiva: SUR },
    ),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        caja: [],
        gastos: [],
        cuotas: [],
        asistencia: [],
        ocupacion: [{ sedeId: SUR, cupos: 0, ocupados: 0, libres: 0 }],
        alumnos: null,
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Clases" }));
  expect(await screen.findByText("Sur: Sin clases computables en el período.")).toBeDefined();
});
