import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => vi.unstubAllGlobals());
const ID = "00000000-0000-4000-8000-0000000000aa";
const hoy = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Argentina/Buenos_Aires",
}).format(new Date());
const desde = hoy.slice(0, 8) + "01";
const ultimo = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0));
const hasta = ultimo.toISOString().slice(0, 10);
const ruta = `GET /api/gastos?sede=${NORTE}&desde=${desde}&hasta=${hasta}&pagina=1`;
const gasto = {
  id: ID,
  sedeId: NORTE,
  fecha: hoy,
  monto: 25000,
  categoria: "insumos",
  medio: "efectivo",
  descripcion: "Elementos de limpieza",
  registradoEn: "2026-12-01T12:00:00Z",
  anuladoEn: null,
  motivoAnulacion: null,
};
const pagina = { pagina: 1, porPagina: 50, total: 1, elementos: [gasto], gastado: 25000 };

function preparar(permisos = ["gastos.ver", "gastos.cargar", "gastos.anular"]) {
  return servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos }),
    [ruta]: { estado: 200, cuerpo: pagina },
  });
}

it("consulta el mes, carga y reintenta sin duplicar; después permite un gasto nuevo", async () => {
  const servidor = preparar();
  servidor.responder("POST /api/gastos", {
    estado: 503,
    cuerpo: { error: { codigo: "temporal", mensaje: "Volvé a intentar." } },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  expect(await screen.findByText("Elementos de limpieza")).toBeDefined();
  expect(screen.getByText(/Gastado en el período/).textContent).toContain("25.000");
  await usuario.click(screen.getByRole("button", { name: "Nuevo gasto" }));
  const nuevo = screen.getByRole("form", { name: "Nuevo gasto" });
  expect(within(nuevo).getByRole("radio", { name: "Efectivo" })).toHaveProperty("checked", true);
  await usuario.type(within(nuevo).getByLabelText("¿Cuánto?"), "25000");
  await usuario.type(within(nuevo).getByLabelText("¿En qué?"), "Lavandina");
  await usuario.click(within(nuevo).getByRole("radio", { name: "Insumos" }));
  await usuario.click(screen.getByRole("button", { name: "Registrar" }));
  expect(await screen.findByText("Volvé a intentar.")).toBeDefined();
  servidor.responder("POST /api/gastos", { estado: 201, cuerpo: { id: ID, repetido: false } });
  await usuario.click(screen.getByRole("button", { name: "Registrar" }));
  expect(await screen.findByText("Gasto guardado.")).toBeDefined();
  await usuario.type(screen.getByLabelText("¿Cuánto?"), "25000");
  await usuario.click(screen.getByRole("radio", { name: "Insumos" }));
  await usuario.click(screen.getByRole("radio", { name: "Transferencia" }));
  await usuario.click(screen.getByRole("button", { name: "Registrar" }));
  await vi.waitFor(() => {
    expect(servidor.pedidos.filter((p) => p.clave === "POST /api/gastos")).toHaveLength(3);
  });
  const cuerpos = servidor.pedidos
    .filter((p) => p.clave === "POST /api/gastos")
    .map((p) => p.cuerpo);
  expect(cuerpos[0]).toEqual(cuerpos[1]);
  expect(cuerpos[2]).not.toEqual(cuerpos[1]);
  expect(cuerpos[0]).toMatchObject({ sedeId: NORTE, fecha: hoy, monto: 25000 });
});

it("anula con motivo y actualiza el total conservando el historial", async () => {
  const servidor = preparar();
  servidor.responder(`POST /api/gastos/${ID}/anulacion`, () => {
    servidor.responder(ruta, {
      estado: 200,
      cuerpo: {
        ...pagina,
        gastado: 0,
        elementos: [{ ...gasto, anuladoEn: "2026-12-01T13:00:00Z", motivoAnulacion: "Duplicado" }],
      },
    });
    return { estado: 204 };
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(
    await screen.findByRole("button", { name: "Más acciones para Elementos de limpieza" }),
  );
  await usuario.click(screen.getByRole("button", { name: "Anular gasto" }));
  expect(screen.getByRole("dialog", { name: "Anular gasto" })).toBeDefined();
  await usuario.type(screen.getByLabelText("Motivo de la anulación"), "Duplicado");
  await usuario.click(screen.getByRole("button", { name: "Confirmar anulación" }));
  expect(await screen.findByText("Anulado · Duplicado")).toBeDefined();
  expect(screen.getByText(/Gastado en el período/).textContent).not.toContain("25.000");
  expect(servidor.pedidos.find((p) => p.clave.includes("/anulacion"))?.cuerpo).toEqual({
    motivo: "Duplicado",
  });
});

it("respeta la consulta sin permisos para cargar ni anular", async () => {
  preparar(["gastos.ver"]);
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await screen.findByText("Elementos de limpieza");
  expect(screen.queryByRole("form", { name: "Nuevo gasto" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Más acciones/ })).toBeNull();
});

it("pide una sede y no consulta gastos al elegir todas", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro(
      [
        { id: NORTE, nombre: "Norte" },
        { id: SUR, nombre: "Sur" },
      ],
      { permisos: ["gastos.ver"] },
    ),
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  expect(
    await screen.findByText("Elegí una sede en la barra para consultar sus gastos."),
  ).toBeDefined();
  expect(servidor.pedidos.some((p) => p.clave.startsWith("GET /api/gastos"))).toBe(false);
});

it("pagina sin cambiar el total y reinicia la página al filtrar otro período", async () => {
  const servidor = preparar();
  servidor.responder(ruta, { estado: 200, cuerpo: { ...pagina, total: 51, gastado: 90000 } });
  servidor.responder(ruta.replace("pagina=1", "pagina=2"), {
    estado: 200,
    cuerpo: { ...pagina, pagina: 2, total: 51, gastado: 90000 },
  });
  const otroDesde = "2026-01-01";
  servidor.responder(ruta.replace(`desde=${desde}`, `desde=${otroDesde}`), {
    estado: 200,
    cuerpo: { ...pagina, total: 0, elementos: [], gastado: 0 },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(await screen.findByRole("button", { name: "Siguiente" }));
  expect(await screen.findByText("Página 2 de 2")).toBeDefined();
  expect(screen.getByText(/Gastado en el período/).textContent).toContain("90.000");
  await usuario.click(screen.getByRole("button", { name: "Filtrar" }));
  await usuario.clear(screen.getByLabelText("Desde"));
  await usuario.type(screen.getByLabelText("Desde"), otroDesde);
  expect(await screen.findByText("No hay gastos en este período.")).toBeDefined();
  expect(servidor.pedidos.at(-1)?.clave).toBe(ruta.replace(`desde=${desde}`, `desde=${otroDesde}`));
});

it("no ofrece el menú ni consulta gastos sin permiso de lectura", async () => {
  const servidor = preparar([]);
  montarPanel();
  await screen.findByRole("heading", { name: "Hoy" });
  expect(screen.queryByRole("link", { name: "Gastos" })).toBeNull();
  expect(servidor.pedidos.some((p) => p.clave.startsWith("GET /api/gastos"))).toBe(false);
});

it("busca en otras páginas sin tildes y combina categoría y medio", async () => {
  const servidor = preparar();
  servidor.responder(ruta, { estado: 200, cuerpo: { ...pagina, total: 51 } });
  servidor.responder(ruta.replace("pagina=1", "pagina=2"), {
    estado: 200,
    cuerpo: {
      ...pagina,
      pagina: 2,
      total: 51,
      elementos: [{ ...gasto, descripcion: "Jabón", id: "00000000-0000-4000-8000-0000000000ab" }],
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.type(screen.getByRole("searchbox"), "jabon");
  expect(await screen.findByText("Jabón")).toBeDefined();
  await usuario.click(screen.getByRole("button", { name: "Filtrar" }));
  await usuario.selectOptions(screen.getByRole("combobox", { name: "Categoría" }), "insumos");
  await usuario.selectOptions(
    screen.getByRole("combobox", { name: "Medio de pago" }),
    "transferencia",
  );
  expect(await screen.findByText("No hay gastos con esos filtros.")).toBeDefined();
});
