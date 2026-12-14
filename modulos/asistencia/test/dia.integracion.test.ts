// El día de una sede para la pantalla Hoy (0028): quiénes avisaron que faltan y quiénes recuperan,
// con su nombre y la fecha de clase, sin los avisos ni las recuperaciones anulados.
import { crearBase, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAsistencia } from "../src/index.ts";
import { claseConFecha } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const HORA = 60 * 60_000;
const DIA = 24 * HORA;

async function preparar() {
  const datos = await claseConFecha(base);
  const lunes = datos.fecha.empiezaEn.getTime();
  const vigente = { inicio: new Date(lunes - 7 * DIA), fin: new Date(lunes + 21 * DIA) };
  const asistencia = crearAsistencia(base, {
    ahora: () => new Date(lunes - 3 * HORA),
    abonoVigente: () => Promise.resolve(vigente),
  });
  return { ...datos, asistencia };
}

describe("el día de la sede", () => {
  it("trae quién avisó que falta y quién recupera, cada uno en su día", async () => {
    const { ctx, norte, ana, bea, fecha, otraClase, asistencia } = await preparar();
    const yoga = await otraClase(3, 0);
    expect((await asistencia.avisar(ctx, { fechaId: fecha.id, alumnoId: ana })).ok).toBe(true);
    expect((await asistencia.recuperar(ctx, { fechaId: yoga.fecha.id, alumnoId: bea })).ok).toBe(
      true,
    );

    const lunes = await asistencia.delDia(ctx, { sedeId: norte, fecha: fecha.fecha });
    expect(lunes).toMatchObject({
      ok: true,
      valor: {
        faltan: { total: 1, elementos: [{ alumnoId: ana, nombre: "Ana", fechaId: fecha.id }] },
        recuperan: { total: 0, elementos: [] },
      },
    });
    const miercoles = await asistencia.delDia(ctx, { sedeId: norte, fecha: yoga.fecha.fecha });
    expect(miercoles).toMatchObject({
      ok: true,
      valor: {
        faltan: { total: 0 },
        recuperan: {
          total: 1,
          elementos: [{ alumnoId: bea, nombre: "Bea", fechaId: yoga.fecha.id }],
        },
      },
    });
  });

  it("quien falta por un viaje trae hasta cuándo; un aviso suelto, null", async () => {
    const { ctx, norte, ana, bea, fecha, asistencia } = await preparar();
    const hasta = new Date(fecha.empiezaEn.getTime() + 8 * DIA).toISOString().slice(0, 10);
    expect(
      (
        await asistencia.avisarPeriodo(ctx, {
          alumnoId: ana,
          sedeId: norte,
          desde: fecha.fecha,
          hasta,
        })
      ).ok,
    ).toBe(true);
    expect((await asistencia.avisar(ctx, { fechaId: fecha.id, alumnoId: bea })).ok).toBe(true);

    const dia = await asistencia.delDia(ctx, { sedeId: norte, fecha: fecha.fecha });
    if (!dia.ok) throw new Error(dia.error.mensaje);
    const deViaje = Object.fromEntries(
      dia.valor.faltan.elementos.map((a) => [a.nombre, a.viajeHasta]),
    );
    expect(deViaje).toEqual({ Ana: hasta, Bea: null });
  });

  it("pide asistencia.ver en la sede y un día válido", async () => {
    const { norte, fecha, otra, asistencia, ctx } = await preparar();
    const sinPermiso = await otra(["agenda.ver"]);
    expect(
      await asistencia.delDia(sinPermiso, { sedeId: norte, fecha: fecha.fecha }),
    ).toMatchObject({ ok: false, error: { codigo: "sin-permiso" } });
    expect(await asistencia.delDia(ctx, { sedeId: norte, fecha: "9/11" })).toMatchObject({
      ok: false,
      error: { codigo: "dia-invalido" },
    });
  });
});
