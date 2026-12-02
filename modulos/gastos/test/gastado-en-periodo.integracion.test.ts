// Lo que gastos les da a los reportes: lo gastado por sede en un período, por categoría, sin los
// gastos anulados. Sobre Postgres real.
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearGastos, gastadoEnPeriodo, type Gastos } from "../src/index.ts";
import { centroConDosSedes } from "./ayudas.ts";

let base: Base;
let gastos: Gastos;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
  gastos = crearGastos(base, { ahora: () => new Date("2026-11-13T15:00:00Z") });
});
afterAll(async () => {
  await base.cerrar();
});

const CERO = {
  alquiler: 0,
  servicios: 0,
  sueldos: 0,
  insumos: 0,
  mantenimiento: 0,
  impuestos: 0,
  otros: 0,
};

type Centro = Awaited<ReturnType<typeof centroConDosSedes>>;

async function cargar(
  centro: Centro,
  sedeId: string,
  fecha: string,
  monto: number,
  categoria: string,
) {
  const carga = await gastos.cargar(centro.ctx, {
    sedeId,
    fecha,
    monto,
    categoria,
    medio: "efectivo",
    descripcion: "",
    claveIdempotencia: randomUUID(),
  });
  if (!carga.ok) throw new Error(carga.error.mensaje);
  return carga.valor.id;
}

describe("gastadoEnPeriodo", () => {
  it("suma lo gastado de cada sede por categoría, sin los anulados ni lo de fuera del período", async () => {
    const centro = await centroConDosSedes(base);
    const { norte, sur } = centro;
    await cargar(centro, norte, "2026-11-01", 100_000, "alquiler");
    await cargar(centro, norte, "2026-11-07", 30_000, "sueldos");
    await cargar(centro, norte, "2026-11-07", 20_000, "sueldos");
    const anulado = await cargar(centro, norte, "2026-11-05", 9_000, "insumos");
    await cargar(centro, norte, "2026-10-31", 1_000, "otros");
    await cargar(centro, norte, "2026-11-08", 2_000, "otros");
    await cargar(centro, sur, "2026-11-03", 15_000, "servicios");
    const anulacion = await gastos.anular(centro.ctx, { id: anulado, motivo: "repetido" });
    expect(anulacion.ok).toBe(true);

    const totales = await enContexto(base, centro.ctx, (tx) =>
      gastadoEnPeriodo(tx, { sedes: [norte, sur], desde: "2026-11-01", hasta: "2026-11-07" }),
    );

    expect(totales).toEqual([
      {
        sedeId: norte,
        gastado: 150_000,
        porCategoria: { ...CERO, alquiler: 100_000, sueldos: 50_000 },
        gastos: 3,
        anulados: 1,
      },
      {
        sedeId: sur,
        gastado: 15_000,
        porCategoria: { ...CERO, servicios: 15_000 },
        gastos: 1,
        anulados: 0,
      },
    ]);
  });

  it("no cuenta lo de una sede que quien pregunta no ve (RLS); sin gastos da ceros", async () => {
    const centro = await centroConDosSedes(base);
    await cargar(centro, centro.sur, "2026-11-02", 30_000, "alquiler");
    const soloNorte = await centro.otra({ norte: ["gastos.ver"], sur: [] });

    const totales = await enContexto(base, soloNorte, (tx) =>
      gastadoEnPeriodo(tx, {
        sedes: [centro.sur, centro.norte],
        desde: "2026-11-01",
        hasta: "2026-11-30",
      }),
    );

    expect(totales).toEqual([
      { sedeId: centro.sur, gastado: 0, porCategoria: CERO, gastos: 0, anulados: 0 },
      { sedeId: centro.norte, gastado: 0, porCategoria: CERO, gastos: 0, anulados: 0 },
    ]);
  });
});
