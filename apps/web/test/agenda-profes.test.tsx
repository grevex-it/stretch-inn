import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => vi.unstubAllGlobals());

it("ofrece el reporte de clases dictadas a quien gestiona agenda", async () => {
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["agenda.ver", "agenda.gestionar"],
    }),
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Agenda" }));
  expect(screen.getByText("Clases dictadas")).toBeTruthy();
  expect(screen.getByText("Profe fijo de la sede")).toBeTruthy();
  expect(screen.getByText("Reemplazos por fecha")).toBeTruthy();
});

it("consulta el período y muestra las clases dictadas y las que no tienen profe", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["agenda.ver", "agenda.gestionar"],
    }),
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
    },
    [`GET /api/agenda/clases-dictadas?sede=${NORTE}&desde=2026-11-01&hasta=2026-11-30`]: {
      estado: 200,
      cuerpo: {
        profes: [{ profeId: "00000000-0000-4000-8000-000000000011", nombre: "Ana", clases: 4 }],
        sinProfe: 1,
      },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Agenda" }));
  await usuario.click(screen.getByText("Clases dictadas"));
  await usuario.clear(screen.getByLabelText("Desde"));
  await usuario.type(screen.getByLabelText("Desde"), "2026-11-01");
  await usuario.clear(screen.getByLabelText("Hasta"));
  await usuario.type(screen.getByLabelText("Hasta"), "2026-11-30");
  await usuario.click(screen.getByRole("button", { name: "Consultar" }));
  expect(await screen.findByText("Ana: 4")).toBeTruthy();
  expect(screen.getByText("Sin profe: 1")).toBeTruthy();
  expect(servidor.pedidos.some((p) => p.clave.includes("clases-dictadas"))).toBe(true);
});
