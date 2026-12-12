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
});
