// El Resumen de Reportes como el diseño (0028): pestañas y mes en una fila, sin elegir sede en la
// página (manda la del menú), tarjetas con su detalle y, debajo, Deudores y Ocupación por horario.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pagina } from "./alumnos-datos.ts";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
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

let siguiente = 0;
const clase = (dia: number, hora: string, nombre: string, inscriptos: number) => ({
  id: `00000000-0000-4000-8000-${String(++siguiente).padStart(12, "0")}`,
  sedeId: NORTE,
  profeId: null,
  activa: true,
  nombre,
  dia,
  hora,
  duracionMinutos: 60,
  cupo: 8,
  inscriptos,
  version: 1,
});

const reporte = {
  caja: [{ sedeId: NORTE, cobrado: 1_000, porMedio: { efectivo: 1_000 }, pagos: 1, anulados: 0 }],
  gastos: [{ sedeId: NORTE, gastado: 100, porCategoria: { otros: 100 }, gastos: 1, anulados: 0 }],
  cuotas: [
    { sedeId: NORTE, generadas: 3, generado: 90, impagas: 2, adeudado: 59_500, alumnosConDeuda: 2 },
  ],
  asistencia: [],
  ocupacion: [],
  alumnos: { altas: 4, bajas: 1, activos: 40 },
};

const CLASES_DE_PRUEBA = [
  clase(1, "17:00", "Hamacas", 8),
  clase(3, "17:00", "Hamacas", 8),
  clase(1, "20:00", "Movilidad", 2),
  clase(3, "20:00", "Movilidad", 4),
];

function montar(permisos: string[], horas?: number[]) {
  const clases = horas
    ? horas.map((h) => clase(1, `${String(h).padStart(2, "0")}:00`, "Movilidad", 4))
    : CLASES_DE_PRUEBA;
  const parametros = new URLSearchParams({ desde: "2026-12-01", hasta: HOY, sedes: NORTE });
  servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos, sedeActiva: NORTE },
    ),
    [`GET /api/reportes?${parametros}`]: { estado: 200, cuerpo: reporte },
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
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: pagina(clases),
  });
  return montarPanel();
}

const resumen = () => screen.findByRole("tabpanel", { name: "Resumen" });
const texto = (elemento: HTMLElement) => elemento.textContent.replace(/\s+/g, " ").trim();

it("la sede es la del menú: la página no tiene su propio selector", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await resumen();
  expect(screen.getAllByRole("combobox", { name: "Sede" })).toHaveLength(1);
});

it("las tarjetas dicen cuotas al día, quiénes deben y el balance con lo cobrado y gastado", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const panel = await resumen();
  const tarjeta = (nombre: string) =>
    texto(within(panel).getByRole("button", { name: `${nombre}: ver reporte` }));
  expect(tarjeta("Alumnos activos")).toContain("4 nuevos este mes");
  expect(tarjeta("Cuotas al día")).toMatch(/38 2 deben/);
  expect(tarjeta("Resultado")).toContain("$ 900");
  expect(tarjeta("Ingresos")).toContain("$ 1.000");
  expect(tarjeta("Gastos")).toContain("$ 100");
});

it("con abonos.ver, el resumen lista los deudores y lleva a Cobranza", async () => {
  const usuario = montar(["reportes.ver", "abonos.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const deudores = await within(await resumen()).findByRole("region", { name: "Deudores" });
  expect(within(deudores).getByText("$ 59.500")).toBeDefined();
  const filas = await within(deudores).findAllByRole("listitem");
  expect(filas.map(texto)).toEqual([
    expect.stringMatching(/^MC Correa, Milena 21 d \$ 32\.000$/),
    expect.stringMatching(/^LC Campos, Lola 4 d \$ 27\.500$/),
  ]);
  await usuario.click(within(deudores).getByRole("button", { name: "Ver los 2" }));
  expect(screen.getByRole("tab", { name: "Finanzas" }).getAttribute("aria-selected")).toBe("true");
});

it("con agenda.ver, el resumen muestra la ocupación por horario y lleva a Ocupación", async () => {
  const usuario = montar(["reportes.ver", "agenda.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const panel = await resumen();
  const ocupacion = await within(panel).findByRole("region", { name: "Ocupación por horario" });
  const filas = await within(ocupacion).findAllByRole("listitem");
  expect(filas.map(texto)).toEqual(["17:00 Hamacas 8/8", "20:00 Movilidad 3/8"]);
  for (const nombre of ["Lleno", "Buena", "Con lugares"]) {
    expect(within(ocupacion).getByText(nombre)).toBeDefined();
  }
  await usuario.click(within(ocupacion).getByRole("button", { name: "69%: ver ocupación" }));
  expect(screen.getByRole("tab", { name: "Clases" }).getAttribute("aria-selected")).toBe("true");
});

it("sin abonos.ver ni agenda.ver no aparecen los paneles", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const panel = await resumen();
  expect(within(panel).queryByRole("region", { name: "Deudores" })).toBeNull();
  expect(within(panel).queryByRole("region", { name: "Ocupación por horario" })).toBeNull();
});

it("ocupación por horario muestra los primeros seis horarios del día", async () => {
  const usuario = montar(["reportes.ver", "agenda.ver"], [8, 9, 10, 11, 12, 13, 14]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const panel = await resumen();
  const ocupacion = await within(panel).findByRole("region", { name: "Ocupación por horario" });
  const filas = await within(ocupacion).findAllByRole("listitem");
  expect(filas.map((f) => texto(f).slice(0, 5))).toEqual([
    "08:00",
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
  ]);
});

it("agrupa los indicadores y permite consultar el desglose sin salir del resumen", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  const panel = within(await resumen());
  const banda = panel.getByRole("group", { name: "Indicadores del mes" });
  expect(within(banda).getAllByRole("button")).toHaveLength(3);
  const desplegable = panel.getByText("Gastos por categoría");
  expect(desplegable.closest("details")?.open).toBe(false);
  await usuario.click(desplegable);
  expect(desplegable.closest("details")?.open).toBe(true);
  expect(panel.getByText("otros")).toBeDefined();
});

it("Finanzas agrupa el balance y separa las cuotas al cierre de la deuda actual", async () => {
  const usuario = montar(["reportes.ver", "abonos.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Finanzas" }));
  const balance = await screen.findByRole("group", { name: "Balance del período" });
  expect(texto(balance)).toContain("$ 900");
  expect(texto(screen.getByRole("region", { name: "Cuotas" }))).toContain("Impagas al cierre");
  expect(await screen.findByRole("region", { name: "Deudores" })).toBeDefined();
});
