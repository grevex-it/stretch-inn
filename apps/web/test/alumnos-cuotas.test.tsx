// La ficha del alumno con sus cuotas (0019): el profe anula un cobro desde ahí, sin caja.ver. Con
// solo personas.ver, la ficha se abre en solo lectura.
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirAlumnos, ANA, EDITA, LISTA, pagina, UNA_SEDE, VE } from "./alumnos-datos.ts";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const PLAN = "4b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f64";
const PAGO = "5b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f65";
const PAGADA = "6b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f66";
const IMPAGA = "9b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f69";
const CUOTAS = `GET /api/alumnos/${ANA}/cuotas?pagina=1`;

function cuota(id: string, desde: string, pagadaEn: string | null, pagoId: string | null) {
  const datos = { alumnoId: ANA, planId: PLAN, sedeId: NORTE, clases: 4, monto: 28_000 };
  return { id, ...datos, desde, pagadaEn, pagoId };
}

// Pagada el 2 de noviembre a las 2:30 UTC: en Buenos Aires todavía es el 1.
const CON_PAGO = pagina([
  cuota(PAGADA, "2026-11-02", "2026-11-02T02:30:00.000Z", PAGO),
  cuota(IMPAGA, "2026-10-05", null, null),
]);

function conFicha(permisos: string[], extra: Parameters<typeof servidorFalso>[0] = {}) {
  return servidorFalso({
    "GET /api/sesion": enCentro(UNA_SEDE, { permisos }),
    "GET /api/alumnos?pagina=1": LISTA,
    [CUOTAS]: CON_PAGO,
    ...extra,
  });
}

async function abrirFichaDeAna(usuario: UserEvent, boton: "Editar" | "Ver") {
  await abrirAlumnos(usuario);
  const ana = await screen.findByRole("row", { name: /Pérez, Ana/ });
  await usuario.click(within(ana).getByRole("button", { name: /^Abrir la ficha/ }));
  if (boton === "Editar") await usuario.click(screen.getByRole("button", { name: "Editar" }));
}

const cuotas = () => screen.findByRole("region", { name: "Cuotas" });

describe("ficha en solo lectura", () => {
  it("con personas.ver y sin personas.editar, «Ver» la abre en solo lectura y no se puede guardar", async () => {
    const servidor = conFicha(VE);
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Ver");

    expect(await screen.findByRole("heading", { name: "Ficha de Ana Pérez" })).toBeDefined();
    expect(screen.getByRole("link", { name: "11 5555-1234" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
    expect(servidor.pedidos.some((p) => p.clave.startsWith("PUT"))).toBe(false);

    await usuario.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("heading", { name: "Ficha de Ana Pérez" })).toBeNull();
  });

  it("con personas.editar el lápiz aparece dentro de la ficha", async () => {
    conFicha(EDITA);
    const usuario = montarPanel();
    await abrirAlumnos(usuario);
    const ana = await screen.findByRole("row", { name: /Pérez, Ana/ });
    expect(within(ana).queryByRole("button", { name: "Editar" })).toBeNull();
    await usuario.click(within(ana).getByRole("button", { name: /^Abrir la ficha/ }));
    expect(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Editar" }),
    ).toBeDefined();
  });
});

describe("cuotas en la ficha", () => {
  it("con abonos.ver muestra las cuotas, con la fecha de pago en la zona del centro", async () => {
    conFicha([...VE, "abonos.ver"]);
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Ver");

    const lista = await cuotas();
    const [pagada, impaga] = await within(lista).findAllByRole("listitem");
    expect(pagada?.textContent).toMatch(/Desde el 02\/11\/2026 · 4 clases · .*28\.000/);
    expect(pagada?.textContent).toMatch(/Pagada el 01\/11\/2026/);
    expect(impaga?.textContent).toMatch(/Desde el 05\/10\/2026 · 4 clases · .*Impaga/);
  });

  it("también aparecen al entrar por «Editar»", async () => {
    conFicha([...EDITA, "abonos.ver"]);
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Editar");
    expect(await within(await cuotas()).findByText(/Pagada el 01\/11\/2026/)).toBeDefined();
  });

  it("sin abonos.ver no aparecen ni se piden", async () => {
    const servidor = conFicha(VE);
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Ver");
    await screen.findByRole("heading", { name: "Ficha de Ana Pérez" });
    expect(screen.queryByRole("region", { name: "Cuotas" })).toBeNull();
    expect(servidor.pedidos.some((p) => p.clave === CUOTAS)).toBe(false);
  });
});

describe("anular un cobro desde la ficha", () => {
  it("con caja.anular y sin caja.ver anula el pago de la cuota, y la cuota vuelve a impaga", async () => {
    const anulacion = `POST /api/caja/pagos/${PAGO}/anulacion`;
    const servidor = conFicha([...EDITA, "abonos.ver", "caja.anular"], {
      [anulacion]: { estado: 204 },
    });
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Editar");
    const lista = await cuotas();
    const [pagada, impaga] = await within(lista).findAllByRole("listitem");
    // Solo la cuota pagada se puede anular.
    expect(within(impaga as HTMLElement).queryByText("Anular pago")).toBeNull();

    await usuario.click(within(pagada as HTMLElement).getByRole("button", { name: "Anular pago" }));
    expect(screen.getByRole("dialog", { name: "Anular pago" })).toBeDefined();
    await usuario.type(screen.getByLabelText("Motivo de la anulación"), "Cobro repetido");
    // Anulado el pago, la API devuelve la cuota impaga y sin pago.
    servidor.responder(CUOTAS, pagina([cuota(PAGADA, "2026-11-02", null, null)]));
    await usuario.click(screen.getByRole("button", { name: "Confirmar anulación" }));

    await vi.waitFor(() => {
      expect(servidor.pedidos.find((p) => p.clave === anulacion)?.cuerpo).toEqual({
        motivo: "Cobro repetido",
      });
    });
    expect(await within(lista).findByText(/Impaga/)).toBeDefined();
    expect(within(lista).queryByText("Anular pago")).toBeNull();
    // Sin caja.ver no hay totales ni caja del día.
    expect(screen.queryByText(/Total/)).toBeNull();
    expect(servidor.pedidos.some((p) => p.clave.startsWith("GET /api/caja"))).toBe(false);
  });

  it("sin caja.anular se ven las cuotas pero no se ofrece anular", async () => {
    conFicha([...VE, "abonos.ver"]);
    const usuario = montarPanel();
    await abrirFichaDeAna(usuario, "Ver");
    const lista = await cuotas();
    await within(lista).findByText(/Pagada el/);
    expect(within(lista).queryByText("Anular pago")).toBeNull();
  });
});

it("al cambiar de sede no consulta ni anula cuotas hasta confirmar la sede nueva", async () => {
  const permisos = [...EDITA, "abonos.ver", "caja.anular"];
  const sedes = [...UNA_SEDE, { id: SUR, nombre: "Sur" }];
  const sesion = (sedeActiva: string) => enCentro(sedes, { permisos, sedeActiva });
  const selector = "PUT /api/sesion/sede";
  const estado = "GET /api/sesion";
  const pagoSur = "7b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f61";
  const servidor = conFicha(permisos, { [estado]: sesion(NORTE) });
  const cantidad = (clave: string) => servidor.pedidos.filter((p) => p.clave === clave).length;
  const usuario = montarPanel();
  await abrirFichaDeAna(usuario, "Editar");
  await usuario.click(await within(await cuotas()).findByText("Anular pago"));
  await usuario.type(screen.getByLabelText("Motivo de la anulación"), "Cobro repetido");
  const confirmar = screen.getByRole("button", { name: "Confirmar anulación" });

  const lecturasAntes = cantidad(estado);
  servidor.responder(selector, () => {
    servidor.responder(estado, { estado: 503 });
    servidor.responder(
      CUOTAS,
      pagina([
        {
          ...cuota(PAGADA, "2026-11-09", "2026-11-09T13:00:00.000Z", pagoSur),
          sedeId: SUR,
        },
      ]),
    );
    return { estado: 204 };
  });
  const soltar = retener(selector, 1);
  await usuario.selectOptions(screen.getByRole("combobox", { name: "Sede" }), SUR);
  const fichaDurantePut = screen.queryByRole("region", { name: "Cuotas" });
  act(soltar);
  await vi.waitFor(() => {
    expect(cantidad(estado)).toBe(lecturasAntes + 1);
  });

  expect(cantidad(CUOTAS)).toBe(1);
  expect(fichaDurantePut).toBeNull();
  expect(screen.queryByRole("region", { name: "Cuotas" })).toBeNull();
  fireEvent.click(confirmar);
  const reintentar = await screen.findByRole("button", { name: "Reintentar" });
  expect(servidor.pedidos.filter((p) => p.clave.endsWith("/anulacion"))).toEqual([]);

  servidor.responder(estado, sesion(SUR));
  await usuario.click(reintentar);
  expect((await screen.findByRole<HTMLSelectElement>("combobox", { name: "Sede" })).value).toBe(
    SUR,
  );
  await abrirFichaDeAna(usuario, "Editar");
  expect(await within(await cuotas()).findByText(/Desde el 09\/11\/2026/)).toBeDefined();
  expect(cantidad(selector)).toBe(1);
  expect(cantidad(estado)).toBe(lecturasAntes + 2);
});
