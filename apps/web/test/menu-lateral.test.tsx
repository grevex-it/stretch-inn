// Menú lateral (0028): secciones agrupadas en Gestión y Finanzas. En pantallas angostas, pestañas
// abajo con los accesos más usados y «Más» para el resto, como en las apps del teléfono.
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const UNA_SEDE = [{ id: NORTE, nombre: "Norte" }];
const TODO = ["personas.ver", "agenda.ver", "asistencia.ver", "caja.ver", "reportes.ver"];

function nombres(lista: HTMLElement) {
  return within(lista)
    .getAllByRole("link")
    .map((enlace) => enlace.textContent);
}

describe("grupos del menú", () => {
  it("separa las secciones de gestión de las de finanzas", async () => {
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    montarPanel();
    const menu = await screen.findByRole("navigation", { name: "Secciones" });
    expect(nombres(within(menu).getByRole("list", { name: "Gestión" }))).toEqual([
      "Hoy",
      "Alumnos",
      "Agenda",
      "Asistencia",
      "Hamacas",
    ]);
    expect(nombres(within(menu).getByRole("list", { name: "Finanzas" }))).toEqual([
      "Caja",
      "Reportes",
    ]);
  });

  it("arriba va la marca en texto y abajo quién entró, con sus iniciales (0028)", async () => {
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    montarPanel();
    const salir = await screen.findByRole("button", { name: "Salir" });
    const barra = salir.closest("header") ?? document.body;
    expect(within(barra).getByText("Stretch Inn")).toBeDefined();
    expect(within(barra).getByText("bienestar postural")).toBeDefined();
    expect(within(barra).getByText("Admin Prueba")).toBeDefined();
    expect(within(barra).getByText("AP")).toBeDefined();
  });

  it("sin permisos de finanzas, ese grupo no aparece", async () => {
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: ["personas.ver"] }) });
    montarPanel();
    const menu = await screen.findByRole("navigation", { name: "Secciones" });
    expect(within(menu).queryByRole("list", { name: "Finanzas" })).toBeNull();
  });
});

/** Simula una pantalla angosta (celular o tablet) o ancha (compu). */
function pantalla(angosta: boolean) {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: angosta && consulta.includes("max-width"),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("pestañas abajo en pantallas angostas", () => {
  it("muestra los accesos más usados y «Más», como en las apps del teléfono", async () => {
    pantalla(true);
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    montarPanel();
    const accesos = await screen.findByRole("navigation", { name: "Accesos" });
    expect(nombres(accesos)).toEqual(["Hoy", "Alumnos", "Asistencia", "Caja"]);
    expect(within(accesos).getByRole("button", { name: "Más" })).toBeDefined();
  });

  it("solo muestra los accesos que tiene permiso para ver", async () => {
    pantalla(true);
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: ["personas.ver"] }) });
    montarPanel();
    const accesos = await screen.findByRole("navigation", { name: "Accesos" });
    expect(nombres(accesos)).toEqual(["Hoy", "Alumnos"]);
  });

  it("«Más» abre el resto de las secciones y elegir una lo cierra", async () => {
    pantalla(true);
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    const usuario = montarPanel();
    const accesos = await screen.findByRole("navigation", { name: "Accesos" });
    const mas = within(accesos).getByRole("button", { name: "Más" });
    expect(mas.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("navigation", { name: "Secciones" })).toBeNull();

    await usuario.click(mas);
    expect(mas.getAttribute("aria-expanded")).toBe("true");
    const secciones = screen.getByRole("navigation", { name: "Secciones" });

    await usuario.click(within(secciones).getByRole("link", { name: "Reportes" }));
    expect(mas.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("navigation", { name: "Secciones" })).toBeNull();
  });

  it("en pantalla ancha no hay pestañas: queda el menú lateral", async () => {
    pantalla(false);
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    montarPanel();
    expect(await screen.findByRole("navigation", { name: "Secciones" })).toBeDefined();
    expect(screen.queryByRole("navigation", { name: "Accesos" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Menú" })).toBeNull();
  });
});
