// Hamacas (0028, «grilla horario × hamacas con estados»): las clases del día de la sede, cada una
// con sus hamacas numeradas y, en cada una, quién viene, quién avisó, quién recupera o «Libre».
import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");
const UNO = "00000000-0000-4000-8000-0000000000a1";
const DOS = "00000000-0000-4000-8000-0000000000a2";
const TRES = "00000000-0000-4000-8000-0000000000a3";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T12:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const siguiente = new Date(Date.parse(`${DIA}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

function clase(
  fechaId: string,
  nombre: string,
  hora: string,
  lugares: unknown[],
  cancelada = false,
) {
  return {
    fechaId,
    nombre,
    cupo: 4,
    empiezaEn: `${DIA}T${hora}:00.000Z`,
    terminaEn: `${DIA}T${hora}:00.000Z`,
    cancelada,
    lugares,
  };
}

function montar() {
  const servidor = servidorFalso({
    "GET /api/sesion": sesionDeAsistencia([]),
    [`GET /api/asistencia/grilla?sede=${NORTE}&fecha=${DIA}`]: {
      estado: 200,
      cuerpo: {
        clases: [
          clase(UNO, "Hamacas", "20:00", [
            { alumnoId: UNO, nombre: "Ana", apellido: "Pérez", estado: "viene" },
            { alumnoId: DOS, nombre: "Julia", apellido: "Duarte", estado: "aviso" },
            { alumnoId: TRES, nombre: "Bea", apellido: "Gómez", estado: "recupera" },
          ]),
          clase(DOS, "Movilidad", "22:00", [], true),
        ],
      },
    },
    [`GET /api/asistencia/grilla?sede=${NORTE}&fecha=${siguiente}`]: {
      estado: 200,
      cuerpo: { clases: [] },
    },
  });
  return { servidor, usuario: montarPanel() };
}

it("cada clase con sus hamacas numeradas y el estado de cada una", async () => {
  const { usuario } = montar();
  await usuario.click(await screen.findByRole("link", { name: "Hamacas" }));
  const grilla = await screen.findByRole("list", { name: "Hamacas de las 17:00 · Hamacas" });
  const hamacas = within(grilla).getAllByRole("listitem");
  expect(hamacas.map((h) => h.textContent.replace(/\s+/g, " ").trim())).toEqual([
    "1 Pérez, Ana Viene",
    "2 Duarte, Julia Avisó · libre",
    "3 Gómez, Bea Recupera",
    "4 Libre",
  ]);
  expect(screen.getByText("2 de 4 · 2 libres")).toBeDefined();
});

it("una clase cancelada lo dice y no muestra sus hamacas", async () => {
  const { usuario } = montar();
  await usuario.click(await screen.findByRole("link", { name: "Hamacas" }));
  await screen.findByRole("list", { name: "Hamacas de las 17:00 · Hamacas" });
  expect(screen.getByText("Cancelada")).toBeDefined();
  expect(screen.queryByRole("list", { name: /Movilidad/ })).toBeNull();
});

it("con las flechas se pasa de día", async () => {
  const { usuario } = montar();
  await usuario.click(await screen.findByRole("link", { name: "Hamacas" }));
  await screen.findByRole("list", { name: "Hamacas de las 17:00 · Hamacas" });
  await usuario.click(screen.getByRole("button", { name: "Día siguiente" }));
  expect(await screen.findByText("No hay clases este día.")).toBeDefined();
});
