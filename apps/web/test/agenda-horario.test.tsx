// Agenda en la compu (0028): el horario fijo de la sede como grilla día × hora, con la ocupación de
// cada clase, y al costado el panel de la clase elegida con sus inscriptos fijos.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const MOV_MAR = "00000000-0000-4000-8000-0000000000a1";
const MOV_MIE = "00000000-0000-4000-8000-0000000000a2";
const PILATES = "00000000-0000-4000-8000-0000000000a3";
const ANA = "00000000-0000-4000-8000-0000000000b1";

function clase(id: string, nombre: string, dia: number, hora: string, inscriptos: number) {
  const datos = { id, sedeId: NORTE, nombre, dia, hora, duracionMinutos: 60, cupo: 8 };
  return { ...datos, profeId: null, inscriptos, activa: true, version: 1 };
}

function montar(permisos = ["agenda.ver", "agenda.gestionar", "agenda.inscribir"]) {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos }),
    [`GET /api/agenda/sedes/${NORTE}/camas`]: { estado: 200, cuerpo: { camas: 8 } },
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 3,
        elementos: [
          clase(MOV_MAR, "Movilidad", 2, "08:00", 8),
          clase(MOV_MIE, "Movilidad", 3, "08:00", 5),
          clase(PILATES, "Pilates mat", 1, "10:00", 6),
        ],
      },
    },
    [`GET /api/agenda/clases/${MOV_MAR}/inscriptos?pagina=1`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 1,
        elementos: [
          {
            id: ANA,
            alumnoId: "00000000-0000-4000-8000-0000000000c1",
            nombre: "Ana",
            apellido: "Gómez",
            telefono: null,
            activo: true,
            creadaEn: "2026-11-01T12:00:00.000Z",
          },
        ],
      },
    },
    [`DELETE /api/agenda/inscripciones/${ANA}`]: { estado: 204 },
  });
  const usuario = montarPanel();
  return { servidor, usuario };
}

async function abrirAgenda(usuario: ReturnType<typeof montarPanel>) {
  await usuario.click(await screen.findByRole("link", { name: "Clases" }));
  return screen.findByRole("grid", { name: "Horario fijo" });
}

it("muestra el horario fijo como grilla día × hora con la ocupación de cada clase", async () => {
  const { usuario } = montar();
  const grilla = await abrirAgenda(usuario);
  const dias = within(grilla)
    .getAllByRole("columnheader")
    .map((d) => d.textContent);
  expect(dias).toEqual(["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]);
  const horas = within(grilla)
    .getAllByRole("rowheader")
    .map((h) => h.textContent);
  expect(horas).toEqual(["08:00", "10:00"]);
  const llena = within(grilla).getByRole("button", {
    name: "Movilidad, martes 08:00: 8 de 8, llena",
  });
  expect(llena.textContent).toContain("8/8 · llena");
  expect(
    within(grilla).getByRole("button", { name: "Movilidad, miércoles 08:00: 5 de 8" }),
  ).toBeDefined();
  // El resumen es la leyenda: cada cuenta con su color, al lado del título de la página.
  const titulo = screen.getByRole("heading", { level: 1, name: "Horarios fijos" });
  const resumen = await screen.findByRole("list", { name: "Resumen del horario" });
  expect(titulo.parentElement?.contains(resumen)).toBe(true);
  const partes = within(resumen)
    .getAllByRole("listitem")
    .map((parte) => parte.textContent);
  expect(partes).toEqual(["2 con lugar", "1 llena", "3 clases", "8 camas"]);
});

it("al tocar una clase muestra su panel con el horario, el estado y los inscriptos fijos", async () => {
  const { usuario } = montar();
  const grilla = await abrirAgenda(usuario);
  const movilidad = within(grilla).getByRole("button", { name: /Movilidad, martes/ });
  await usuario.click(movilidad);
  expect(movilidad.getAttribute("aria-pressed")).toBe("true");
  const panel = screen.getByRole("region", { name: "Movilidad" });
  expect(within(panel).getByText("Todos los martes · 08:00 · 60 min")).toBeDefined();
  expect(within(panel).getByText("Llena · 8 de 8")).toBeDefined();
  expect(await within(panel).findByText("Inscriptos fijos (1)")).toBeDefined();
  expect(within(panel).getByText("Ana Gómez")).toBeDefined();
  expect(within(panel).getByRole("button", { name: "Editar clase" })).toBeDefined();
  expect(within(panel).getByRole("button", { name: "Dar de baja la clase" })).toBeDefined();
});

it("la ✕ de un inscripto pide confirmación y lo saca de la clase", async () => {
  const { servidor, usuario } = montar();
  const grilla = await abrirAgenda(usuario);
  await usuario.click(within(grilla).getByRole("button", { name: /Movilidad, martes/ }));
  const panel = screen.getByRole("region", { name: "Movilidad" });
  await usuario.click(await within(panel).findByRole("button", { name: "Sacar a Ana Gómez" }));
  expect(within(panel).getByText("¿Sacar a Ana Gómez de la clase?")).toBeDefined();
  await usuario.click(within(panel).getByRole("button", { name: "Sí, sacar" }));
  await vi.waitFor(() => {
    expect(
      servidor.pedidos.some((p) => p.clave === `DELETE /api/agenda/inscripciones/${ANA}`),
    ).toBe(true);
  });
});

it("un hueco ofrece crear la clase ese día y a esa hora", async () => {
  const { usuario } = montar();
  const grilla = await abrirAgenda(usuario);
  await usuario.click(
    within(grilla).getByRole("button", { name: "Nueva clase el lunes a las 08:00" }),
  );
  const panel = screen.getByRole("region", { name: "Nueva clase" });
  expect(within(panel).getByLabelText<HTMLSelectElement>("Día").value).toBe("1");
  expect(within(panel).getByLabelText<HTMLInputElement>("Hora").value).toBe("08:00");
});

it("sin agenda.gestionar los huecos quedan vacíos y no se edita", async () => {
  const { usuario } = montar(["agenda.ver"]);
  const grilla = await abrirAgenda(usuario);
  expect(within(grilla).queryByRole("button", { name: /Nueva clase/ })).toBeNull();
  await usuario.click(within(grilla).getByRole("button", { name: /Movilidad, martes/ }));
  const panel = screen.getByRole("region", { name: "Movilidad" });
  expect(within(panel).queryByRole("button", { name: "Editar clase" })).toBeNull();
});
