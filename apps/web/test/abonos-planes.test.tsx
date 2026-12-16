// Cada plan en Abonos: primero el nombre y el dato (clases, precio, estado); después, en una
// misma fila, «Editar plan» y «Generar cuota».
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const PLAN = "00000000-0000-4000-8000-0000000000bb";

it("muestra el dato del plan debajo del nombre y las dos acciones juntas", async () => {
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["abonos.ver", "abonos.gestionar", "abonos.asignar", "personas.ver"],
    }),
    "GET /api/abonos/planes?pagina=1": {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 1,
        elementos: [
          {
            id: PLAN,
            nombre: "Una por semana",
            clases: 4,
            precio: 30_000,
            activo: true,
            version: 1,
            preciosDeSede: [],
          },
        ],
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
  await screen.findByRole("heading", { name: "Planes y precios" });
  const plan = (await screen.findByText("Una por semana")).closest("li");
  expect(plan?.textContent).toMatch(
    /^Una por semana4 clases · .*Activo.*Editar plan.*Generar cuota/,
  );

  const editar = screen.getByRole("button", { name: "Editar plan" });
  const generar = screen.getByRole("button", { name: "Generar cuota" });
  expect(editar.parentElement).toBe(generar.parentElement);
  expect(editar.parentElement).not.toBe(plan);

  // Cada acción se abre en una hoja, como en las apps conocidas.
  await usuario.click(generar);
  expect(screen.getByRole("dialog", { name: "Generar cuota" })).toBeDefined();
});

it("sin planes dice cómo crear el primero, en vez de «No hay resultados.»", async () => {
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["abonos.ver", "abonos.gestionar"],
    }),
    "GET /api/abonos/planes?pagina=1": {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
  await screen.findByRole("heading", { name: "Planes y precios" });
  expect(await screen.findByText("Todavía no hay planes.")).toBeDefined();
  expect(screen.getByText("Tocá «Nuevo plan» para crear el primero.")).toBeDefined();
  expect(screen.queryByText("No hay resultados.")).toBeNull();
});
