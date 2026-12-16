// Gastos con el diseño de 0028: la lista del período agrupada por día.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const hoy = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Argentina/Buenos_Aires",
}).format(new Date());
const desde = hoy.slice(0, 8) + "01";
const ultimo = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0));
const hasta = ultimo.toISOString().slice(0, 10);
const ruta = `GET /api/gastos?sede=${NORTE}&desde=${desde}&hasta=${hasta}&pagina=1`;

function gasto(numero: number, fecha: string, descripcion: string) {
  return {
    id: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`,
    sedeId: NORTE,
    fecha,
    monto: 10_000,
    categoria: "insumos",
    medio: "efectivo",
    descripcion,
    registradoEn: `${fecha}T12:00:00Z`,
    anuladoEn: null,
    motivoAnulacion: null,
  };
}

it("agrupa los gastos por día, del más nuevo al más viejo", async () => {
  const [anio, mes] = hoy.split("-");
  const elementos = [
    gasto(1, `${anio}-${mes}-02`, "Lavandina"),
    gasto(2, `${anio}-${mes}-02`, "Toallas"),
    gasto(3, `${anio}-${mes}-01`, "Luz"),
  ];
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["gastos.ver"] }),
    [ruta]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 3, elementos, gastado: 30_000 },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  const dos = await screen.findByRole("list", { name: `Gastos del 02/${mes}/${anio}` });
  expect(within(dos).getAllByRole("listitem")).toHaveLength(2);
  const uno = screen.getByRole("list", { name: `Gastos del 01/${mes}/${anio}` });
  expect(within(uno).getByText("Luz")).toBeDefined();
});

it("cada día dice cuánto se gastó, y cada gasto su categoría y su medio (0028)", async () => {
  const [anio, mes] = hoy.split("-");
  const elementos = [
    gasto(1, `${anio}-${mes}-02`, "Lavandina"),
    gasto(2, `${anio}-${mes}-02`, "Toallas"),
  ];
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["gastos.ver"] }),
    [ruta]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 2, elementos, gastado: 20_000 },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  const dia = await screen.findByRole("region", { name: new RegExp(`02/${mes}/${anio}`) });
  expect(within(dia).getAllByText("$ 20.000").length).toBeGreaterThan(0);
  const lavandina = within(dia).getAllByRole("listitem")[0];
  expect(lavandina?.textContent).toContain("Insumos");
  expect(within(lavandina as HTMLElement).getByRole("img", { name: "Efectivo" })).toBeDefined();
});
