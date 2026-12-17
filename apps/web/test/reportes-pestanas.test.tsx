// Reportes con el diseño de 0028: un resumen con los números del período y una pestaña por tema,
// solo con los temas que trae el reporte.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("abre en el resumen y muestra cada tema en su pestaña", async () => {
  const hoy = fechaLocal("America/Argentina/Buenos_Aires");
  const parametros = new URLSearchParams({
    desde: hoy.slice(0, 8) + "01",
    hasta: hoy,
    sedes: NORTE,
  });
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["reportes.ver"] }),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        caja: [{ sedeId: NORTE, cobrado: 500, porMedio: { efectivo: 500 }, pagos: 1, anulados: 0 }],
        gastos: [
          { sedeId: NORTE, gastado: 100, porCategoria: { otros: 100 }, gastos: 1, anulados: 0 },
        ],
        cuotas: [],
        asistencia: [],
        ocupacion: [],
        alumnos: { altas: 2, bajas: 1, activos: 40 },
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const pestanas = await screen.findByRole("tablist", { name: "Secciones de reportes" });
  const nombres = within(pestanas)
    .getAllByRole("tab")
    .map((pestana) => pestana.textContent);
  expect(nombres).toEqual(["Resumen", "Finanzas", "Alumnos"]);
  const resumen = screen.getByRole("tabpanel", { name: "Resumen" });
  const resultado = within(resumen).getByRole("button", { name: "Resultado: ver reporte" });
  expect(resultado.textContent).toContain("400");
  expect(within(resumen).getByText("40")).toBeDefined();
  await usuario.click(within(pestanas).getByRole("tab", { name: "Finanzas" }));
  const finanzas = screen.getByRole("tabpanel", { name: "Finanzas" });
  const cobros = within(finanzas).getByRole("region", { name: "Cobros" });
  expect(within(cobros).getByText("Norte")).toBeDefined();
  expect(within(cobros).getByText(/500/)).toBeDefined();
});
