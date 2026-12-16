import { screen, within } from "@testing-library/react";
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
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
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
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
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

it("guarda el fijo y el reemplazo con permiso de Agenda, sin permisos de Personas", async () => {
  const profe = "00000000-0000-4000-8000-000000000011";
  const fecha = "00000000-0000-4000-8000-000000000022";
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["agenda.ver", "agenda.gestionar"],
    }),
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
    },
    [`GET /api/agenda/sedes/${NORTE}/profe`]: { estado: 200, cuerpo: { profeId: null } },
    [`GET /api/agenda/sedes/${NORTE}/profes?pagina=1`]: {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 1, elementos: [{ id: profe, nombre: "Ana" }] },
    },
    [`PUT /api/agenda/sedes/${NORTE}/profe`]: { estado: 204 },
    [`GET /api/agenda/ocurrencias?sede=${NORTE}&desde=2026-11-01&pagina=1`]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 1,
        elementos: [
          {
            id: fecha,
            claseId: profe,
            nombre: "Stretching",
            cupo: 10,
            inscriptos: 0,
            fecha: "2026-11-02",
            empiezaEn: "2026-11-02T20:00:00.000Z",
            terminaEn: "2026-11-02T21:00:00.000Z",
            cancelada: false,
            profeId: null,
            profe: null,
          },
        ],
      },
    },
    [`PUT /api/agenda/ocurrencias/${fecha}/profe`]: { estado: 204 },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
  await usuario.click(screen.getByText("Profe fijo de la sede"));
  const fijo = await screen.findByLabelText("Profe");
  await usuario.selectOptions(fijo, profe);
  const formulario = fijo.closest("form");
  if (!formulario) throw new Error("Falta el formulario");
  await usuario.click(within(formulario).getByRole("button", { name: "Guardar" }));
  await within(formulario).findByText("Cambios guardados.");
  expect(servidor.pedidos).toContainEqual(
    expect.objectContaining({
      clave: `PUT /api/agenda/sedes/${NORTE}/profe`,
      cuerpo: { profeId: profe },
    }),
  );
  await usuario.click(screen.getByText("Reemplazos por fecha"));
  await usuario.clear(screen.getByLabelText("Semana desde"));
  await usuario.type(screen.getByLabelText("Semana desde"), "2026-11-01");
  const clase = (await screen.findByText("Stretching · 2026-11-02")).closest("li");
  if (!clase) throw new Error("Falta la fecha");
  await usuario.selectOptions(within(clase).getByLabelText("Profe"), profe);
  await usuario.click(within(clase).getByRole("button", { name: "Guardar" }));
  await within(clase).findByText("Cambios guardados.");
  expect(servidor.pedidos).toContainEqual(
    expect.objectContaining({
      clave: `PUT /api/agenda/ocurrencias/${fecha}/profe`,
      cuerpo: { profeId: profe },
    }),
  );
});
