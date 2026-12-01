// Lo que caja les da a los reportes: lo cobrado por sede en un período, por medio de pago, sin
// los pagos anulados, con los días en la zona del centro. Sobre Postgres real.
import { crearAbonos } from "@app/abonos";
import type { ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { cobradoEnPeriodo, crearCaja } from "../src/index.ts";
import { centroConDosSedes } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const abonos = crearAbonos;

async function cuotaDe(ctx: ContextoCentro, sedeId: string, alumnoId: string, precio: number) {
  const plan = await abonos(base).crearPlan(ctx, {
    nombre: `Plan ${randomUUID()}`,
    clases: 4,
    precio,
  });
  if (!plan.ok) throw new Error(plan.error.mensaje);
  const cuota = await abonos(base).generarCuota(ctx, { alumnoId, planId: plan.valor.id, sedeId });
  if (!cuota.ok) throw new Error(cuota.error.mensaje);
  return cuota.valor.id;
}

type Centro = Awaited<ReturnType<typeof centroConDosSedes>>;

/** Cobra una cuota nueva de un alumno nuevo en ese instante. */
async function cobrar(centro: Centro, sedeId: string, precio: number, medio: string, en: string) {
  const cuotaId = await cuotaDe(centro.ctx, sedeId, await centro.alumno(), precio);
  const caja = crearCaja(base, { ahora: () => new Date(en) });
  const cobro = await caja.cobrarCuota(centro.ctx, {
    cuotaId,
    medio,
    claveIdempotencia: `cobro-${randomUUID()}`,
  });
  if (!cobro.ok) throw new Error(cobro.error.mensaje);
  return cobro.valor.id;
}

describe("cobradoEnPeriodo", () => {
  it("suma lo cobrado de cada sede por medio, sin los anulados ni lo de fuera del período", async () => {
    const centro = await centroConDosSedes(base);
    const { norte, sur } = centro;
    await cobrar(centro, norte, 30_000, "efectivo", "2026-11-02T15:00:00Z");
    await cobrar(centro, norte, 25_000, "transferencia", "2026-11-05T15:00:00Z");
    const anulado = await cobrar(centro, norte, 10_000, "efectivo", "2026-11-06T15:00:00Z");
    await cobrar(centro, sur, 20_000, "efectivo", "2026-11-03T15:00:00Z");
    // Fuera: el 31/10 a las 23:30 de Argentina (ya es 01/11 en UTC) y el 08/11 a las 00:30.
    await cobrar(centro, norte, 1_000, "efectivo", "2026-11-01T02:30:00Z");
    await cobrar(centro, norte, 2_000, "efectivo", "2026-11-08T03:30:00Z");
    // Dentro: el 07/11 a las 23:30 de Argentina, aunque en UTC ya sea el 08/11.
    await cobrar(centro, norte, 4_000, "transferencia", "2026-11-08T02:30:00Z");
    const anulacion = await crearCaja(base).anular(centro.ctx, { id: anulado, motivo: "error" });
    expect(anulacion.ok).toBe(true);

    const totales = await enContexto(base, centro.ctx, (tx) =>
      cobradoEnPeriodo(tx, { sedes: [norte, sur], desde: "2026-11-01", hasta: "2026-11-07" }),
    );

    expect(totales).toEqual([
      {
        sedeId: norte,
        cobrado: 59_000,
        porMedio: { efectivo: 30_000, transferencia: 29_000 },
        pagos: 3,
        anulados: 1,
      },
      {
        sedeId: sur,
        cobrado: 20_000,
        porMedio: { efectivo: 20_000, transferencia: 0 },
        pagos: 1,
        anulados: 0,
      },
    ]);
  });

  it("una sede sin pagos da ceros, y solo devuelve las sedes pedidas", async () => {
    const centro = await centroConDosSedes(base);
    await cobrar(centro, centro.norte, 30_000, "efectivo", "2026-11-02T15:00:00Z");

    const totales = await enContexto(base, centro.ctx, (tx) =>
      cobradoEnPeriodo(tx, { sedes: [centro.sur], desde: "2026-11-01", hasta: "2026-11-30" }),
    );

    expect(totales).toEqual([
      {
        sedeId: centro.sur,
        cobrado: 0,
        porMedio: { efectivo: 0, transferencia: 0 },
        pagos: 0,
        anulados: 0,
      },
    ]);
  });

  it("no cuenta lo de una sede que quien pregunta no ve (RLS)", async () => {
    const centro = await centroConDosSedes(base);
    await cobrar(centro, centro.sur, 30_000, "efectivo", "2026-11-02T15:00:00Z");
    const soloNorte = await centro.otra({ norte: ["caja.ver"], sur: [] });

    const totales = await enContexto(base, soloNorte, (tx) =>
      cobradoEnPeriodo(tx, { sedes: [centro.sur], desde: "2026-11-01", hasta: "2026-11-30" }),
    );

    expect(totales).toEqual([
      {
        sedeId: centro.sur,
        cobrado: 0,
        porMedio: { efectivo: 0, transferencia: 0 },
        pagos: 0,
        anulados: 0,
      },
    ]);
  });
});
