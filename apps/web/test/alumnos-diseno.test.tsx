// Alumnos con el diseño de 0028: la lista con profe y aviso de celular faltante, y la ficha como
// ventana encima de la lista.
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirAlumnos, alumno, ANA, BEA, EDITA, pagina, UNA_SEDE } from "./alumnos-datos.ts";
import { enCentro, montarPanel } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const CON_PROFE = { ...alumno(ANA, "Ana", "Pérez"), profeNombre: "Lucía Campos" };
const SIN_CELULAR = { ...alumno(BEA, "Bea", "Zapata"), telefono: null };

function montar() {
  servidorFalso({
    "GET /api/sesion": enCentro(UNA_SEDE, { permisos: EDITA }),
    "GET /api/alumnos?pagina=1": pagina([CON_PROFE, SIN_CELULAR]),
  });
  return montarPanel();
}

describe("lista", () => {
  it("muestra el profe de cada alumno y avisa cuando falta el celular", async () => {
    const usuario = montar();
    await abrirAlumnos(usuario);
    const ana = await screen.findByRole("row", { name: /Pérez, Ana/ });
    expect(within(ana).getByText("Lucía Campos")).toBeDefined();
    const bea = screen.getByRole("row", { name: /Zapata, Bea/ });
    expect(within(bea).getByText("Falta")).toBeDefined();
    expect(screen.getByRole("columnheader", { name: "Profe" })).toBeDefined();
  });

  it("separa por la inicial del apellido y la fila entera abre la ficha (0028)", async () => {
    const usuario = montar();
    await abrirAlumnos(usuario);
    const ana = await screen.findByRole("row", { name: /Pérez, Ana/ });
    expect(within(ana).getByText("P")).toBeDefined();
    expect(within(screen.getByRole("row", { name: /Zapata, Bea/ })).getByText("Z")).toBeDefined();
    expect(screen.queryByRole("columnheader", { name: "Estado" })).toBeNull();
    await usuario.click(within(ana).getByRole("button", { name: "Abrir la ficha de Ana Pérez" }));
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("buscar y sumar van arriba, en una sola fila, como en el diseño", async () => {
    const usuario = montar();
    await abrirAlumnos(usuario);
    const buscar = await screen.findByRole("searchbox", { name: "Buscar" });
    expect(buscar.getAttribute("placeholder")).toBe(
      "Buscar entre 2 alumnos por nombre, DNI o teléfono",
    );
    expect(screen.getByRole("button", { name: "Sumar alumno" }).textContent).toBe("");
  });
});
