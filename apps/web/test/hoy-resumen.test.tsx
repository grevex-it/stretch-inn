// Hoy con el diseño de 0028: resumen del día, estado de cada clase y ocupación.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { rutaDeFechas, sesionDeAsistencia } from "./asistencia-datos.ts";
import { montarPanel } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const DIA = fechaLocal("America/Argentina/Buenos_Aires");

beforeEach(() => {
  // 14:00 en Buenos Aires (17:00 UTC): una clase terminó, otra está en curso y otra sigue.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DIA}T17:00:00.000Z`));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

let siguiente = 0;
function turno(
  nombre: string,
  desde: string,
  hasta: string,
  inscriptos: number,
  cancelada = false,
) {
  siguiente += 1;
  return {
    id: `00000000-0000-4000-8000-${String(siguiente).padStart(12, "0")}`,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 8,
    inscriptos,
    fecha: DIA,
    empiezaEn: `${DIA}T${desde}:00.000Z`,
    terminaEn: `${DIA}T${hasta}:00.000Z`,
    cancelada,
    profeId: null,
    profe: null,
  };
}

function montarHoy() {
  servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(["asistencia.tomar"]),
    [`GET ${rutaDeFechas()}`]: pagina([
      turno("Movilidad temprano", "11:00", "12:00", 5),
      turno("Movilidad", "16:00", "17:30", 7),
      turno("Hamacas intermedio", "20:00", "21:00", 8),
      turno("Hamacas inicial", "21:30", "22:30", 3, true),
    ]),
  });
  return montarPanel();
}

describe("resumen del día", () => {
  it("cuenta las clases sin las canceladas y los lugares ocupados", async () => {
    montarHoy();
    const resumen = await screen.findByRole("region", { name: "Resumen del día" });
    expect(await within(resumen).findByText("3")).toBeDefined();
    expect(within(resumen).getByText("Clases")).toBeDefined();
    expect(within(resumen).getByText("20 de 24")).toBeDefined();
    expect(within(resumen).getByText("Lugares ocupados")).toBeDefined();
  });
});

describe("clases de hoy", () => {
  it("marca cuál terminó, cuál está ahora, cuál sigue y cuál se canceló", async () => {
    montarHoy();
    await screen.findByRole("list", { name: "Clases de hoy" });
    // La terminada queda oculta hasta tocar «Ver clases anteriores».
    fireEvent.click(screen.getByRole("button", { name: /Ver clases anteriores/ }));
    const clases = screen.getByRole("list", { name: "Clases de hoy" });
    const fila = (nombre: string) => {
      const encontrada = within(clases)
        .getAllByRole("listitem")
        .find((item) => within(item).queryByRole("heading", { name: nombre }) !== null);
      if (encontrada === undefined) throw new Error(`No está la clase ${nombre}`);
      return encontrada;
    };
    expect(within(fila("Movilidad temprano")).getByText("Terminada")).toBeDefined();
    expect(within(fila("Movilidad")).getByText("Ahora")).toBeDefined();
    expect(within(fila("Hamacas intermedio")).getByText("Sigue")).toBeDefined();
    expect(within(fila("Hamacas inicial")).getByText("Cancelada")).toBeDefined();
  });

  it("muestra la ocupación de cada clase como lugares de cupo", async () => {
    montarHoy();
    const clases = await screen.findByRole("list", { name: "Clases de hoy" });
    expect(within(clases).getByRole("img", { name: "7 de 8 lugares" })).toBeDefined();
    expect(within(clases).getByRole("img", { name: "8 de 8 lugares" })).toBeDefined();
  });
});
