// El campo común: su ayuda se lee junto con él. Se prueba en el cambio de la clave temporal.
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { montarPanel, SESION } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function abrirCambioDeClave() {
  servidorFalso({
    "GET /api/sesion": {
      estado: 200,
      cuerpo: { sesionId: SESION, debeCambiarClave: true, centros: [], centroActivo: null },
    },
  });
  montarPanel();
  await screen.findByLabelText("Contraseña nueva");
}

/** El texto que describe al campo para un lector de pantalla (aria-describedby). */
function descripcionDe(etiqueta: string): string | null {
  const id = screen.getByLabelText(etiqueta).getAttribute("aria-describedby");
  return id === null ? null : (document.getElementById(id)?.textContent ?? null);
}

it("la ayuda es la descripción accesible de su campo", async () => {
  await abrirCambioDeClave();
  expect(descripcionDe("Contraseña nueva")).toBe("Al menos 10 caracteres. Puede ser una frase.");
});

it("un campo sin ayuda no apunta a ninguna descripción", async () => {
  await abrirCambioDeClave();
  expect(screen.getByLabelText("Contraseña actual").hasAttribute("aria-describedby")).toBe(false);
});
