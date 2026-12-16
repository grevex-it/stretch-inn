// Para pagar (0028): los vencimientos de la sede con su día, su monto y cómo vienen contra el
// anterior. Se suma uno en una hoja y pagarlo carga el gasto, con su clave (regla 7).
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const AGUA = "00000000-0000-4000-8000-0000000000a1";
const ALQUILER = "00000000-0000-4000-8000-0000000000a2";
const LISTA = `GET /api/gastos/vencimientos?sede=${NORTE}&pagina=1`;
const pendiente = (id: string, concepto: string, monto: number, venceEl: string) => ({
  id,
  sedeId: NORTE,
  concepto,
  monto,
  venceEl,
  categoria: "servicios",
});

function montar(permisos: string[]) {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos }),
    [LISTA]: {
      estado: 200,
      cuerpo: {
        pagina: 1,
        porPagina: 50,
        total: 2,
        aPagar: 364_100,
        elementos: [
          {
            ...pendiente(ALQUILER, "Alquiler del salón", 350_000, "2026-12-10"),
            anterior: { monto: 350_000, venceEl: "2026-11-10" },
          },
          {
            ...pendiente(AGUA, "Agua", 14_100, "2026-12-15"),
            anterior: { monto: 13_000, venceEl: "2026-11-15" },
          },
        ],
      },
    },
    [`POST /api/gastos/vencimientos/${AGUA}/pago`]: {
      estado: 201,
      cuerpo: { gastoId: AGUA, repetido: false },
    },
    "POST /api/gastos/vencimientos": { estado: 201, cuerpo: { id: AGUA } },
  });
  return { servidor, usuario: montarPanel() };
}

const texto = (elemento: HTMLElement) => elemento.textContent.replace(/\s/g, " ");

it("muestra lo que hay que pagar, cuándo vence y cómo viene contra el mes anterior", async () => {
  const { usuario } = montar(["gastos.ver"]);
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(screen.getByRole("button", { name: "Por pagar" }));
  const seccion = await screen.findByRole("region", { name: "Para pagar" });
  await within(seccion).findByText("Agua");
  expect(texto(seccion)).toContain("$ 364.100");
  const filas = within(seccion).getAllByRole("listitem");
  expect(texto(filas[0] as HTMLElement)).toContain("vence 10/12 · igual que nov.");
  expect(texto(filas[1] as HTMLElement)).toContain("vence 15/12 · ↑ 8% vs nov.");
  expect(texto(filas[1] as HTMLElement)).toContain("$ 14.100");
  expect(within(seccion).queryByRole("button", { name: /Pagar/ })).toBeNull();
});

it("pagar carga el gasto con el medio elegido y una clave", async () => {
  const { servidor, usuario } = montar(["gastos.ver", "gastos.cargar"]);
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(screen.getByRole("button", { name: "Por pagar" }));
  const seccion = await screen.findByRole("region", { name: "Para pagar" });
  await within(seccion).findByText("Agua");
  const agua = within(seccion)
    .getAllByRole("listitem")
    .find((fila) => fila.textContent.includes("Agua")) as HTMLElement;
  await usuario.click(within(agua).getByRole("button", { name: "Pagar" }));
  const hoja = screen.getByRole("dialog", { name: "Pagar Agua" });
  await usuario.click(within(hoja).getByRole("radio", { name: "Transferencia" }));
  await usuario.click(within(hoja).getByRole("button", { name: /Pagar \$\s14\.100/ }));

  await vi.waitFor(() => {
    const cuerpo = servidor.pedidos.find(
      (p) => p.clave === `POST /api/gastos/vencimientos/${AGUA}/pago`,
    )?.cuerpo as Record<string, unknown> | undefined;
    expect(cuerpo).toMatchObject({ medio: "transferencia" });
    expect(String(cuerpo?.claveIdempotencia).length).toBeGreaterThanOrEqual(8);
  });
});

it("suma un vencimiento con concepto, monto, día y categoría", async () => {
  const { servidor, usuario } = montar(["gastos.ver", "gastos.cargar"]);
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(screen.getByRole("button", { name: "Por pagar" }));
  const seccion = await screen.findByRole("region", { name: "Para pagar" });
  await usuario.click(within(seccion).getByRole("button", { name: "Sumar vencimiento" }));
  const hoja = screen.getByRole("dialog", { name: "Sumar vencimiento" });
  await usuario.type(within(hoja).getByLabelText("Qué hay que pagar"), "Luz");
  await usuario.type(within(hoja).getByLabelText("Monto"), "45000");
  await usuario.type(within(hoja).getByLabelText("Vence el"), "2026-12-20");
  await usuario.selectOptions(within(hoja).getByLabelText("Categoría"), "Servicios");
  await usuario.click(within(hoja).getByRole("button", { name: "Guardar" }));

  await vi.waitFor(() => {
    expect(
      servidor.pedidos.find((p) => p.clave === "POST /api/gastos/vencimientos")?.cuerpo,
    ).toEqual({
      sedeId: NORTE,
      concepto: "Luz",
      monto: 45_000,
      venceEl: "2026-12-20",
      categoria: "servicios",
    });
  });
});
