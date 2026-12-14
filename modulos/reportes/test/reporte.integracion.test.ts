// Controla el alcance real de los agregados con RLS y sesiones de identidad.
import { crearBase, type Base } from "@app/plataforma";
import { crearGastos } from "@app/gastos";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { consultarReporte } from "../src/datos/reporte.ts";
import { centroConDosSedes } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

describe("reporte", () => {
  it("no entrega alumnos del centro ni gastos de otra sede a quien solo accede a una", async () => {
    const centro = await centroConDosSedes(base);
    const gastos = crearGastos(base);
    for (const [sedeId, monto] of [
      [centro.norte, 100],
      [centro.sur, 200],
    ] as const) {
      const resultado = await gastos.cargar(centro.ctx, {
        sedeId,
        fecha: "2026-11-10",
        monto,
        categoria: "otros",
        medio: "efectivo",
        descripcion: "",
        claveIdempotencia: randomUUID(),
      });
      expect(resultado.ok).toBe(true);
    }
    const ctx = await centro.otra({
      norte: ["reportes.ver", "personas.ver", "gastos.ver"],
      sur: [],
    });
    const resultado = await consultarReporte(base, ctx, {
      sedes: [centro.norte, centro.sur],
      desde: "2026-11-01",
      hasta: "2026-11-30",
    });
    expect(resultado.alumnos).toBeNull();
    expect(resultado.gastos).toHaveLength(1);
    expect(resultado.gastos[0]).toMatchObject({ sedeId: centro.norte, gastado: 100 });
    expect(resultado.caja).toEqual([]);
    expect(resultado.ocupacion).toEqual([]);
  });
  it("entrega el agregado de alumnos cuando tiene permiso en cada sede del centro", async () => {
    const centro = await centroConDosSedes(base);
    const permisos = ["reportes.ver", "personas.ver"];
    const ctx = await centro.otra({ norte: permisos, sur: permisos });
    const resultado = await consultarReporte(base, ctx, {
      sedes: [centro.norte],
      desde: "2026-11-01",
      hasta: "2026-11-30",
    });
    expect(resultado.alumnos).toEqual({ altas: 0, bajas: 0, activos: 0 });
  });
  it("entrega cupos solo donde coinciden los permisos de reportes, agenda y asistencia", async () => {
    const centro = await centroConDosSedes(base);
    const ctx = await centro.otra({
      norte: ["reportes.ver", "agenda.ver", "asistencia.ver"],
      sur: ["reportes.ver", "agenda.ver"],
    });
    const resultado = await consultarReporte(base, ctx, {
      sedes: [centro.norte, centro.sur],
      desde: "2026-11-01",
      hasta: "2026-11-30",
    });
    expect(resultado.ocupacion).toEqual([
      { sedeId: centro.norte, cupos: 0, ocupados: 0, libres: 0 },
    ]);
  });
});
