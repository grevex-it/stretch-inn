// «Cobrar hoy» (Hoy, 0028): de las cuotas sin pagar de la sede, solo las de los alumnos que tienen
// clase ese día (su horario fijo en agenda). Sobre Postgres real.
import { crearBase, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAbonos } from "../src/index.ts";
import { centroConDosSedes, conHorario } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const PRIMERA = { pagina: 1, porPagina: 50 };
const ahora = () => new Date("2026-11-01T12:00:00Z");
const abonos = () => crearAbonos(base, { ahora });
// 16/11/2026 es lunes y 17/11, martes.
const LUNES = "2026-11-16";
const MARTES = "2026-11-17";

describe("cobrar hoy", () => {
  it("solo las impagas de quienes tienen clase ese día, con lo que suman", async () => {
    const { ctx, norte, alumno } = await centroConDosSedes(base);
    const plan = await abonos().crearPlan(ctx, { nombre: "Abono", clases: 4, precio: 30_000 });
    if (!plan.ok) throw new Error(plan.error.mensaje);
    const [ana, eli] = [await alumno("Ana"), await alumno("Eli")];
    await conHorario(base, ctx, { sedeId: norte, alumnoId: ana, dias: [1], ahora });
    for (const alumnoId of [ana, eli]) {
      const cuota = await abonos().generarCuota(ctx, {
        alumnoId,
        planId: plan.valor.id,
        sedeId: norte,
        desde: "2026-11-02",
      });
      if (!cuota.ok) throw new Error(cuota.error.mensaje);
    }

    const lunes = await abonos().cuotasImpagas(ctx, { ...PRIMERA, sedeId: norte, vienenEl: LUNES });
    expect(lunes).toMatchObject({ ok: true, valor: { total: 1, adeudado: 30_000 } });
    expect(lunes.ok && lunes.valor.elementos.map((c) => c.alumnoId)).toEqual([ana]);

    const martes = await abonos().cuotasImpagas(ctx, {
      ...PRIMERA,
      sedeId: norte,
      vienenEl: MARTES,
    });
    expect(martes).toMatchObject({ ok: true, valor: { total: 0, adeudado: 0 } });

    const todas = await abonos().cuotasImpagas(ctx, { ...PRIMERA, sedeId: norte });
    expect(todas.ok && todas.valor.total).toBe(2);
  });
});
