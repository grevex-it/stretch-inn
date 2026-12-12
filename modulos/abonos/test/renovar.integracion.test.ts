// La renovación automática del abono (0029): el día después de la última clase, el sistema genera
// la cuota siguiente, impaga. Corre como el actor de sistema, en una sola sede. Sobre Postgres real.
import {
  contextoDeSistema,
  crearRegistroDeTareas,
  declararTareaDeSistema,
  id,
  type ContextoCentro,
} from "@app/nucleo";
import { fijarActivo } from "@app/personas";
import {
  crearBase,
  crearCola,
  crearLogger,
  declararTarea,
  enContexto,
  type Base,
  type Cola,
} from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAbonos, EVENTO_ABONO_RENOVADO } from "../src/index.ts";
import { centroConDosSedes, conHorario } from "./ayudas.ts";

let base: Base;
let cola: Cola;
beforeAll(async () => {
  base = crearBase(inject("urlApp"));
  cola = crearCola({ url: inject("urlApp"), logger: crearLogger({ nivel: "fatal" }) });
  await cola.iniciar();
  await declararTarea(cola, EVENTO_ABONO_RENOVADO);
});
afterAll(async () => {
  await cola.detener();
  await base.cerrar();
});

const TAREA = declararTareaDeSistema(crearRegistroDeTareas(["abonos.asignar"]), {
  nombre: "abonos.renovar",
  permisos: ["abonos.asignar"],
});
/** El 7/12 es la última clase (lunes 18:30); el 8/12 a las 4 de la mañana corre la tarea. */
const ANTES = "2026-12-07T12:00:00Z";
const DESPUES = "2026-12-08T07:00:00Z";

const abonosEl = (instante: string) => crearAbonos(base, { ahora: () => new Date(instante), cola });

/** Abono de 4 clases desde el 15/11, con clase los lunes: 16/11, 23/11, 30/11 y 7/12. */
async function conAbono() {
  const centro = await centroConDosSedes(base);
  const abonos = abonosEl("2026-11-15T12:00:00Z");
  const plan = await abonos.crearPlan(centro.ctx, {
    nombre: "Abono de 4 clases",
    clases: 4,
    precio: 35_000,
  });
  if (!plan.ok) throw new Error(plan.error.mensaje);
  const conCuota = async (nombre: string, conClases = true) => {
    const alumnoId = await centro.alumno(nombre);
    if (conClases) {
      await conHorario(base, centro.ctx, {
        sedeId: centro.norte,
        alumnoId,
        dias: [1],
        ahora: () => new Date("2026-11-15T12:00:00Z"),
      });
    }
    const cuota = await abonos.generarCuota(centro.ctx, {
      alumnoId,
      planId: plan.valor.id,
      sedeId: centro.norte,
      desde: "2026-11-15",
    });
    if (!cuota.ok) throw new Error(cuota.error.mensaje);
    return { alumnoId, cuotaId: cuota.valor.id };
  };
  const sistema = contextoDeSistema(TAREA, centro.ctx.centroId, [id<"Sede">(centro.norte)]);
  return { ...centro, planId: plan.valor.id, conCuota, sistema };
}

const cuotasDe = async (ctx: ContextoCentro, alumnoId: string) => {
  const lista = await abonosEl(DESPUES).cuotasDeAlumno(ctx, { alumnoId, pagina: 1, porPagina: 10 });
  if (!lista.ok) throw new Error(lista.error.mensaje);
  return lista.valor.elementos;
};

describe("renovarAbonosTerminados", () => {
  it("al día siguiente de la última clase genera la cuota siguiente, impaga y con el mismo plan", async () => {
    const { ctx, norte, planId, conCuota, sistema } = await conAbono();
    const { alumnoId } = await conCuota("Ana");

    const resultado = await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });

    const [nueva] = await cuotasDe(ctx, alumnoId);
    expect(nueva).toMatchObject({ planId, desde: "2026-12-08", clases: 4, pagadaEn: null });
    expect(resultado).toEqual({
      ok: true,
      valor: { renovadas: [{ alumnoId, cuotaId: nueva?.id }], siguiente: null },
    });
  });

  it("antes de que termine la última clase no renueva", async () => {
    const { ctx, norte, conCuota, sistema } = await conAbono();
    const { alumnoId } = await conCuota("Ana");

    await abonosEl(ANTES).renovarAbonosTerminados(sistema, { sedeId: norte });

    expect(await cuotasDe(ctx, alumnoId)).toHaveLength(1);
  });

  it("correrla dos veces renueva una sola vez", async () => {
    const { ctx, norte, conCuota, sistema } = await conAbono();
    const { alumnoId } = await conCuota("Ana");

    await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });
    const otra = await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });

    expect(otra).toMatchObject({ ok: true, valor: { renovadas: [] } });
    expect(await cuotasDe(ctx, alumnoId)).toHaveLength(2);
  });

  it("no renueva al alumno de baja, con el plan de baja ni sin horario fijo", async () => {
    const { ctx, norte, planId, conCuota, sistema } = await conAbono();
    const baja = await conCuota("Ana");
    const sinHorario = await conCuota("Bea", false);
    await enContexto(base, ctx, (tx) => fijarActivo(tx, { id: baja.alumnoId, activo: false }));

    await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });
    expect(await cuotasDe(ctx, baja.alumnoId)).toHaveLength(1);
    expect(await cuotasDe(ctx, sinHorario.alumnoId)).toHaveLength(1);

    const { alumnoId } = await conCuota("Caro");
    await abonosEl(DESPUES).fijarActivo(ctx, { id: planId, activo: false });
    await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });
    expect(await cuotasDe(ctx, alumnoId)).toHaveLength(1);
  });

  it("publica abonos.abono-renovado en la misma transacción, para el aviso de pago", async () => {
    const { norte, conCuota, sistema } = await conAbono();
    const { alumnoId, cuotaId } = await conCuota("Ana");

    const resultado = await abonosEl(DESPUES).renovarAbonosTerminados(sistema, { sedeId: norte });

    const nueva = resultado.ok ? resultado.valor.renovadas[0]?.cuotaId : undefined;
    const trabajos = await cola.boss.fetch(EVENTO_ABONO_RENOVADO, { batchSize: 50 });
    expect(trabajos.map((t) => t.data)).toContainEqual({
      centroId: sistema.centroId,
      sedeId: norte,
      alumnoId,
      cuotaId: nueva,
      cuotaAnteriorId: cuotaId,
      monto: 35_000,
      desde: "2026-12-08",
      clases: 4,
    });
  });

  it("pide abonos.asignar en la sede", async () => {
    const { ctx, norte, sur, conCuota } = await conAbono();
    await conCuota("Ana");
    const enSur = contextoDeSistema(TAREA, ctx.centroId, [id<"Sede">(sur)]);

    expect(await abonosEl(DESPUES).renovarAbonosTerminados(enSur, { sedeId: norte })).toMatchObject(
      { ok: false, error: { codigo: "sin-permiso" } },
    );
  });
});
