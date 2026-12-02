// Lo que abonos les da a los reportes: por sede, las cuotas generadas en un período y las impagas
// al cierre, con lo adeudado y cuántos alumnos deben. Sobre Postgres real, con RLS.
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAbonos, cuotasEnPeriodo, registrarPago } from "../src/index.ts";
import { centroConDosSedes } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const NOVIEMBRE = { desde: "2026-11-01", hasta: "2026-11-30" };
const abonos = () => crearAbonos(base, { ahora: () => new Date("2026-11-15T12:00:00Z") });

/** Norte cobra 28.000 y Sur, el general de 30.000. */
async function escenario() {
  const centro = await centroConDosSedes(base);
  const { ctx, norte, sur, alumno } = centro;
  const alta = await abonos().crearPlan(ctx, { nombre: "Abono", clases: 4, precio: 30_000 });
  if (!alta.ok) throw new Error(alta.error.mensaje);
  const planId = alta.valor.id;
  await abonos().fijarPrecioDeSede(ctx, { planId, sedeId: norte, precio: 28_000 });
  const cuota = async (alumnoId: string, sedeId: string, desde: string) => {
    const hecha = await abonos().generarCuota(ctx, { alumnoId, planId, sedeId, desde });
    if (!hecha.ok) throw new Error(hecha.error.mensaje);
    return hecha.valor.id;
  };
  const pagar = (cuotaId: string, en: string) =>
    enContexto(base, ctx, (tx) =>
      registrarPago(tx, { cuotaId, pagoId: randomUUID(), en: new Date(en) }),
    );
  const [ana, bea, eli, gise, dani, fede, cami] = [
    await alumno("Ana"),
    await alumno("Bea"),
    await alumno("Eli"),
    await alumno("Gise"),
    await alumno("Dani"),
    await alumno("Fede"),
    await alumno("Cami"),
  ];
  await cuota(ana, norte, "2026-10-05"); // de antes, impaga: deuda
  await cuota(ana, norte, "2026-11-02"); // generada e impaga
  await pagar(await cuota(bea, norte, "2026-11-02"), "2026-11-10T15:00:00Z"); // pagada
  // Pagada el 30/11 a las 23 de Argentina (ya es 01/12 en UTC): al cierre estaba paga.
  await pagar(await cuota(eli, norte, "2026-11-03"), "2026-12-01T02:00:00Z");
  // Pagada el 01/12 a la 1 de Argentina: al cierre de noviembre la debía.
  await pagar(await cuota(gise, norte, "2026-11-04"), "2026-12-01T04:00:00Z");
  await abonos().anularCuota(ctx, { id: await cuota(dani, norte, "2026-11-02") }); // no cuenta
  await cuota(fede, norte, "2026-12-01"); // empieza después
  await cuota(cami, sur, "2026-11-02"); // Sur, impaga
  return centro;
}

describe("cuotasEnPeriodo", () => {
  it("por sede, las generadas en el período y las impagas al cierre, en la zona del centro", async () => {
    const { ctx, norte, sur } = await escenario();

    const totales = await enContexto(base, ctx, (tx) =>
      cuotasEnPeriodo(tx, { sedes: [norte, sur], ...NOVIEMBRE }),
    );

    expect(totales).toEqual([
      {
        sedeId: norte,
        generadas: 4,
        generado: 112_000,
        impagas: 3,
        adeudado: 84_000,
        alumnosConDeuda: 2,
      },
      {
        sedeId: sur,
        generadas: 1,
        generado: 30_000,
        impagas: 1,
        adeudado: 30_000,
        alumnosConDeuda: 1,
      },
    ]);
  });

  it("no cuenta lo de una sede que quien pregunta no ve (RLS)", async () => {
    const centro = await escenario();
    const soloNorte = await centro.otra({ norte: ["abonos.ver"], sur: [] });

    const totales = await enContexto(base, soloNorte, (tx) =>
      cuotasEnPeriodo(tx, { sedes: [centro.sur], ...NOVIEMBRE }),
    );

    expect(totales).toEqual([
      {
        sedeId: centro.sur,
        generadas: 0,
        generado: 0,
        impagas: 0,
        adeudado: 0,
        alumnosConDeuda: 0,
      },
    ]);
  });
});
