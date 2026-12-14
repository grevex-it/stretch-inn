// «Ocupación» de Reportes (0028): con una sede y agenda.ver, la grilla horario × día con los
// inscriptos fijos sobre el cupo de cada clase, el promedio de la semana, los horarios siempre
// llenos y el que tiene más lugares libres.
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pagina } from "./alumnos-datos.ts";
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

function montar(permisos: string[]) {
  const parametros = new URLSearchParams({ desde: "2026-12-01", hasta: HOY, sedes: NORTE });
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos }),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: { caja: [], gastos: [], cuotas: [], asistencia: [], ocupacion: [], alumnos: null },
    },
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: pagina([
      clase(1, "17:00", "Hamacas", 8),
      clase(3, "17:00", "Hamacas", 8),
      clase(1, "20:00", "Movilidad", 2),
      clase(3, "20:00", "Movilidad", 4),
    ]),
  });
  return montarPanel();
}

it("con agenda.ver, Ocupación muestra la grilla y lo que conviene mirar", async () => {
  const usuario = montar(["reportes.ver", "agenda.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("tab", { name: "Ocupación" }));
  const tabla = await screen.findByRole("table", { name: "Ocupación de la semana" });
  const columnas = within(tabla)
    .getAllByRole("columnheader")
    .map((c) => c.textContent);
  expect(columnas).toEqual(["Horario", "Lun", "Mié", "Prom."]);
  const filas = within(tabla).getAllByRole("row").slice(1);
  const celdas = (fila: HTMLElement) =>
    [...within(fila).getAllByRole("rowheader"), ...within(fila).getAllByRole("cell")]
      .map((c) => c.textContent.replace(/\s+/g, " ").trim())
      .join(" ");
  expect(filas.map(celdas)).toEqual(["17:00 Hamacas 8/8 8/8 100%", "20:00 Movilidad 2/8 4/8 38%"]);
  const panel = screen.getByRole("tabpanel", { name: "Ocupación" });
  expect(within(panel).getByText("69% ocupado")).toBeDefined();
  expect(within(panel).getByText("22 de 32 lugares")).toBeDefined();
  const llenos = within(panel).getByText("Siempre llenos").parentElement;
  expect(llenos?.textContent).toContain("17:00");
  expect(llenos?.textContent).toContain("Conviene sumar un horario");
  expect(within(panel).getByText("20:00 · Movilidad")).toBeDefined();
  expect(within(panel).getByText("10 lugares libres por semana")).toBeDefined();
});

it("sin agenda.ver no hay pestaña Ocupación", async () => {
  const usuario = montar(["reportes.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await screen.findByRole("tab", { name: "Resumen" });
  expect(screen.queryByRole("tab", { name: "Ocupación" })).toBeNull();
});
