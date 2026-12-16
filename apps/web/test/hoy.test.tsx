import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import {
  alumnos,
  PLANILLA,
  planilla,
  rutaDeFechas,
  sesionDeAsistencia,
} from "./asistencia-datos.ts";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const OTRO_DIA = new Date(Date.parse(`${DIA}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const ID = PLANILLA.split("/").at(-1);

function turno(
  id: string | undefined,
  nombre: string,
  dia: string,
  hora: string,
  cancelada = false,
) {
  return {
    id,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 12,
    inscriptos: 10,
    fecha: dia,
    empiezaEn: `${dia}T${hora}:00.000Z`,
    terminaEn: `${dia}T23:30:00.000Z`,
    cancelada,
    profeId: null,
    profe: null,
  };
}

it("muestra solo las clases de hoy y abre directamente la planilla elegida", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T16:45:00.000Z`));
  const turnos = pagina([
    turno(ID, "Stretching", DIA, "16:30"),
    turno("00000000-0000-4000-8000-0000000000f2", "Cancelada de hoy", DIA, "19:30", true),
    turno("00000000-0000-4000-8000-0000000000f3", "Flexibilidad de mañana", OTRO_DIA, "17:30"),
  ]);
  const servidor = servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(["asistencia.tomar"]),
    [`GET ${rutaDeFechas()}`]: turnos,
    [`GET ${PLANILLA}?pagina=1`]: planilla(alumnos(1)),
  });
  const usuario = montarPanel();
  expect(await screen.findByRole("heading", { name: "Hoy" })).toBeDefined();
  const clases = await screen.findByRole("list", { name: "Clases de hoy" });
  expect(within(clases).getAllByRole("listitem")).toHaveLength(2);
  expect(within(clases).getByText("13:30")).toBeDefined();
  expect(within(clases).getByText("Cancelada", { exact: true })).toBeDefined();
  expect(within(clases).queryByText("Flexibilidad de mañana")).toBeNull();
  await usuario.click(within(clases).getByRole("link", { name: /asistencia de Stretching/i }));
  const titulo = await screen.findByRole("heading", { name: /Planilla de Stretching/ });
  expect(document.activeElement).toBe(titulo);
  expect(await screen.findByText("Alumno 1")).toBeDefined();
  expect(servidor.pedidos.filter((p) => p.clave === `GET ${rutaDeFechas()}`)).toHaveLength(1);
  await usuario.click(screen.getByRole("link", { name: "Volver a Hoy" }));
  expect(await screen.findByRole("heading", { name: "Hoy" })).toBeDefined();
});

it("en Todas mis sedes pide elegir una y no consulta horarios de otra sede", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos: ["agenda.ver", "asistencia.ver"] },
    ),
  });
  montarPanel();
  expect(await screen.findByText("Elegí una sede para ver sus clases de hoy.")).toBeDefined();
  expect(servidor.pedidos.some((p) => p.clave.includes("/agenda/ocurrencias"))).toBe(false);
});
