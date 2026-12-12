// Menú lateral (0028): secciones agrupadas en Gestión y Finanzas, y plegable en pantallas angostas.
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
    ]);
    expect(nombres(within(menu).getByRole("list", { name: "Finanzas" }))).toEqual([
      "Caja",
      "Reportes",
    ]);
  });

  it("sin permisos de finanzas, ese grupo no aparece", async () => {
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: ["personas.ver"] }) });
    montarPanel();
    const menu = await screen.findByRole("navigation", { name: "Secciones" });
    expect(within(menu).queryByRole("list", { name: "Finanzas" })).toBeNull();
  });
});

describe("menú plegable", () => {
  it("«Menú» lo abre y elegir una sección lo vuelve a cerrar", async () => {
    servidorFalso({ "GET /api/sesion": enCentro(UNA_SEDE, { permisos: TODO }) });
    const usuario = montarPanel();
    const boton = await screen.findByRole("button", { name: "Menú" });
    expect(boton.getAttribute("aria-expanded")).toBe("false");

    await usuario.click(boton);
    expect(boton.getAttribute("aria-expanded")).toBe("true");

    await usuario.click(screen.getByRole("link", { name: "Alumnos" }));
    expect(boton.getAttribute("aria-expanded")).toBe("false");
  });
});
