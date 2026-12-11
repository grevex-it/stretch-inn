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
});

describe("ficha", () => {
  it("se abre como ventana encima de la lista y se cierra con Escape", async () => {
    const usuario = montar();
    await abrirAlumnos(usuario);
    const ana = await screen.findByRole("row", { name: /Pérez, Ana/ });
    await usuario.click(within(ana).getByRole("button", { name: "Editar" }));
    const ventana = await screen.findByRole("dialog", { name: "Editar a Ana Pérez" });
    expect(ventana.getAttribute("aria-modal")).toBe("true");
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
