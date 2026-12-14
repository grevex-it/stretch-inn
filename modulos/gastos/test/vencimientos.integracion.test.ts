// Para pagar (0028): los vencimientos de la sede (alquiler, agua…) con su monto y su día. Cada uno
// trae el anterior del mismo concepto para comparar; pagarlo carga el gasto una sola vez (regla 7).
import { crearBase, type Base } from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearGastos, type Gastos } from "../src/index.ts";
import { centroConDosSedes } from "./ayudas.ts";

let base: Base;
let gastos: Gastos;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
  gastos = crearGastos(base, { ahora: () => new Date("2026-12-09T15:00:00Z") });
});
afterAll(async () => {
  await base.cerrar();
});

const PRIMERA = { pagina: 1, porPagina: 50 };
const vencimiento = (sedeId: string, cambios: Record<string, unknown> = {}) => ({
  sedeId,
  concepto: "Agua",
  monto: 14_100,
  venceEl: "2026-12-15",
  categoria: "servicios",
  ...cambios,
});

async function cargar(
  pedido: ReturnType<typeof vencimiento>,
  ctx: Parameters<Gastos["cargar"]>[0],
) {
  const resultado = await gastos.cargarVencimiento(ctx, pedido);
  if (!resultado.ok) throw new Error(resultado.error.mensaje);
  return resultado.valor.id;
}

const pago = (cambios: Record<string, unknown> = {}) => ({
  fecha: "2026-12-09",
  medio: "transferencia",
  claveIdempotencia: randomUUID(),
  ...cambios,
});

describe("para pagar", () => {
  it("los pendientes de la sede, el más próximo primero, con lo que suman y el anterior del mismo concepto", async () => {
    const { ctx, norte, sur } = await centroConDosSedes(base);
    const noviembre = await cargar(
      vencimiento(norte, { monto: 13_000, venceEl: "2026-11-15" }),
      ctx,
    );
    expect((await gastos.pagarVencimiento(ctx, { id: noviembre, ...pago() })).ok).toBe(true);
    await cargar(vencimiento(norte, { concepto: "agua" }), ctx);
    await cargar(
      vencimiento(norte, {
        concepto: "Alquiler del salón",
        monto: 350_000,
        venceEl: "2026-12-10",
        categoria: "alquiler",
      }),
      ctx,
    );
    await cargar(vencimiento(sur, { concepto: "Luz" }), ctx);

    const lista = await gastos.paraPagar(ctx, { ...PRIMERA, sedeId: norte });
    if (!lista.ok) throw new Error(lista.error.mensaje);
    expect(lista.valor.total).toBe(2);
    expect(lista.valor.aPagar).toBe(364_100);
    expect(lista.valor.elementos).toMatchObject([
      { concepto: "Alquiler del salón", venceEl: "2026-12-10", monto: 350_000, anterior: null },
      {
        concepto: "agua",
        venceEl: "2026-12-15",
        anterior: { monto: 13_000, venceEl: "2026-11-15" },
      },
    ]);
  });

  it("pagar carga el gasto con su categoría y concepto, una sola vez", async () => {
    const { ctx, norte } = await centroConDosSedes(base);
    const agua = await cargar(vencimiento(norte), ctx);
    const pedido = pago();

    const primero = await gastos.pagarVencimiento(ctx, { id: agua, ...pedido });
    const repetido = await gastos.pagarVencimiento(ctx, { id: agua, ...pedido });
    const otro = await gastos.pagarVencimiento(ctx, { id: agua, ...pago() });

    expect(primero.ok && primero.valor.repetido).toBe(false);
    expect(repetido.ok && repetido.valor.repetido).toBe(true);
    expect(otro).toMatchObject({ ok: false, error: { codigo: "vencimiento-pagado" } });
    const gastado = await gastos.delPeriodo(ctx, {
      ...PRIMERA,
      sedeId: norte,
      desde: "2026-12-01",
      hasta: "2026-12-31",
    });
    expect(gastado.ok && gastado.valor.elementos).toMatchObject([
      { monto: 14_100, categoria: "servicios", descripcion: "Agua", medio: "transferencia" },
    ]);
    const lista = await gastos.paraPagar(ctx, { ...PRIMERA, sedeId: norte });
    expect(lista.ok && lista.valor.total).toBe(0);
  });

  it("una clave ya usada en otro gasto no paga el vencimiento", async () => {
    const { ctx, norte } = await centroConDosSedes(base);
    const agua = await cargar(vencimiento(norte), ctx);
    const claveIdempotencia = randomUUID();
    const otroGasto = await gastos.cargar(ctx, {
      sedeId: norte,
      fecha: "2026-12-09",
      monto: 5_000,
      categoria: "insumos",
      medio: "efectivo",
      descripcion: "Lavandina",
      claveIdempotencia,
    });
    expect(otroGasto.ok).toBe(true);

    const pagado = await gastos.pagarVencimiento(ctx, { id: agua, ...pago({ claveIdempotencia }) });

    expect(pagado).toMatchObject({ ok: false, error: { codigo: "clave-usada" } });
    const lista = await gastos.paraPagar(ctx, { ...PRIMERA, sedeId: norte });
    expect(lista.ok && lista.valor.total).toBe(1);
  });

  it("anular el gasto de un vencimiento lo vuelve a poner para pagar", async () => {
    const { ctx, norte } = await centroConDosSedes(base);
    const agua = await cargar(vencimiento(norte), ctx);
    const pagado = await gastos.pagarVencimiento(ctx, { id: agua, ...pago() });
    if (!pagado.ok) throw new Error(pagado.error.mensaje);

    expect((await gastos.anular(ctx, { id: pagado.valor.gastoId, motivo: "Mal cargado" })).ok).toBe(
      true,
    );

    const lista = await gastos.paraPagar(ctx, { ...PRIMERA, sedeId: norte });
    expect(lista.ok && lista.valor.elementos.map((v) => v.id)).toEqual([agua]);
    const deNuevo = await gastos.pagarVencimiento(ctx, { id: agua, ...pago() });
    expect(deNuevo.ok && deNuevo.valor.repetido).toBe(false);
  });

  it("revisa los datos y el permiso en la sede", async () => {
    const { ctx, norte, otra } = await centroConDosSedes(base);
    expect(
      await gastos.cargarVencimiento(ctx, vencimiento(norte, { concepto: " " })),
    ).toMatchObject({
      ok: false,
      error: { codigo: "concepto-vacio" },
    });
    expect(await gastos.cargarVencimiento(ctx, vencimiento(norte, { monto: 0 }))).toMatchObject({
      ok: false,
      error: { codigo: "monto-invalido" },
    });
    const soloVe = await otra({ norte: ["gastos.ver"], sur: [] });
    expect(await gastos.cargarVencimiento(soloVe, vencimiento(norte))).toMatchObject({
      ok: false,
      error: { codigo: "sin-permiso" },
    });
    const agua = await cargar(vencimiento(norte), ctx);
    expect(await gastos.pagarVencimiento(soloVe, { id: agua, ...pago() })).toMatchObject({
      ok: false,
      error: { codigo: "sin-permiso" },
    });
    expect((await gastos.paraPagar(soloVe, { ...PRIMERA, sedeId: norte })).ok).toBe(true);
  });
});
