// Caja con el diseño de 0028: el total del día en una tarjeta, los movimientos en una tabla y
// flechas para pasar de día.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const HOY = fechaLocal("America/Argentina/Buenos_Aires");
const AYER = new Date(Date.parse(`${HOY}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const ruta = (dia: string) => `GET /api/caja/pagos?sede=${NORTE}&dia=${dia}&pagina=1`;

function pago(id: string, monto: number, medio: string, anulado = false) {
  return {
    id,
    sedeId: NORTE,
    alumnoId: "00000000-0000-4000-8000-0000000000aa",
    cuotaId: "00000000-0000-4000-8000-0000000000cc",
    monto,
    medio,
    registradoEn: `${HOY}T15:00:00.000Z`,
    anuladoEn: anulado ? `${HOY}T16:00:00.000Z` : null,
    motivoAnulacion: anulado ? "Cargado dos veces" : null,
    alumno: "Ana Pérez",
  };
}

it("muestra el total, los movimientos en tabla y pasa al día anterior", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["caja.ver"] }),
    [ruta(HOY)]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 2,
        cobrado: 28_000,
        porMedio: { efectivo: 21_000, transferencia: 7_000 },
        elementos: [
          pago("00000000-0000-4000-8000-000000000001", 28_000, "efectivo"),
          pago("00000000-0000-4000-8000-000000000002", 32_000, "transferencia", true),
        ],
      },
    },
    [ruta(AYER)]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 0,
        cobrado: 0,
        porMedio: { efectivo: 0, transferencia: 0 },
        elementos: [],
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Caja del día" })).toBeDefined();
  const total = await screen.findByRole("region", { name: "Total cobrado" });
  expect(within(total).getByText(/28\.000/)).toBeDefined();
  // Como en el diseño: una tarjeta por medio, con su parte del total.
  const efectivo = screen.getByRole("region", { name: "Efectivo" });
  expect(within(efectivo).getByText(/21\.000/)).toBeDefined();
  expect(within(efectivo).getByText("75 %")).toBeDefined();
  const transferencia = screen.getByRole("region", { name: "Transferencia" });
  expect(within(transferencia).getByText("25 %")).toBeDefined();
  const movimientos = screen.getByRole("table", { name: "Movimientos" });
  expect(within(movimientos).getAllByRole("row")).toHaveLength(3);
  expect(within(movimientos).getByText("Anulado")).toBeDefined();
  expect(within(movimientos).getByRole("columnheader", { name: "Alumno" })).toBeDefined();
  expect(within(movimientos).getAllByText("Ana Pérez")).toHaveLength(2);
  const buscar = screen.getByRole("searchbox", { name: "Buscar alumno o importe" });
  await usuario.type(buscar, "perez 32.000");
  expect(screen.getAllByText("Ana Pérez")).toHaveLength(1);
  const filtro = screen.getByLabelText("Filtrar por medio o estado");
  await usuario.selectOptions(filtro, "efectivo");
  expect(screen.getByText(/No hay movimientos que coincidan/)).toBeDefined();
  expect(within(total).getByText(/28\.000/)).toBeDefined();
  await usuario.selectOptions(filtro, "anulado");
  expect(screen.getByText("Anulado")).toBeDefined();
  await usuario.clear(buscar);
  await usuario.selectOptions(filtro, "");
  expect(screen.getAllByText("Ana Pérez")).toHaveLength(2);
  await usuario.click(screen.getByRole("button", { name: "Día anterior" }));
  await vi.waitFor(() => {
    expect(servidor.pedidos.some((p) => p.clave === ruta(AYER))).toBe(true);
  });
});

it("resta los gastos de la misma sede y día al calcular el saldo de Caja", async () => {
  const base = { pagina: 1, porPagina: 50, total: 0, elementos: [] };
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["caja.ver", "gastos.ver"],
    }),
    [ruta(HOY)]: {
      estado: 200,
      cuerpo: { ...base, cobrado: 28000, porMedio: { efectivo: 28000, transferencia: 0 } },
    },
    [`GET /api/gastos?sede=${NORTE}&desde=${HOY}&hasta=${HOY}&pagina=1`]: {
      estado: 200,
      cuerpo: { ...base, gastado: 9000 },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  expect((await screen.findByText(/Saldo del día/)).textContent).toContain("19.000");
});
