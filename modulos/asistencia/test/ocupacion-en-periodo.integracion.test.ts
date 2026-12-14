import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAsistencia, ocupacionEnPeriodo } from "../src/index.ts";
import { claseConFecha, comoDueno } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const DIA = 86_400_000;
const diaMas = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
const CEROS = { cupos: 0, ocupados: 0, libres: 0 };

describe("ocupacionEnPeriodo", () => {
  it("cuenta inscripciones al inicio y reservas vigentes de cada fecha no cancelada", async () => {
    const { ctx, agenda, norte, sur, fecha, ana, bea, nuevoAlumno, otraClase } =
      await claseConFecha(base);
    const inicio = fecha.empiezaEn.getTime();
    const antes = crearAsistencia(base, {
      ahora: () => new Date(inicio - DIA),
      abonoVigente: () =>
        Promise.resolve({ inicio: new Date(inicio - DIA), fin: new Date(inicio + DIA) }),
    });
    const caro = await nuevoAlumno("Caro");
    const dora = await nuevoAlumno("Dora");
    const elena = await nuevoAlumno("Elena");
    expect((await agenda.inscribir(ctx, { claseId: fecha.claseId, alumnoId: elena })).ok).toBe(
      true,
    );
    const recuperacion = await antes.recuperar(ctx, { fechaId: fecha.id, alumnoId: dora });
    if (!recuperacion.ok) throw new Error(recuperacion.error.mensaje);
    const yoga = await otraClase(4, 1);
    const pasos = [
      await antes.avisar(ctx, { fechaId: fecha.id, alumnoId: bea }),
      await antes.avisar(ctx, { fechaId: fecha.id, alumnoId: elena }),
      await antes.recuperar(ctx, { fechaId: fecha.id, alumnoId: caro }),
      await antes.anularRecuperacion(ctx, { id: recuperacion.valor.id }),
      await agenda.fijarCancelada(ctx, { id: yoga.fecha.id, cancelada: true }),
    ];
    for (const paso of pasos) expect(paso.ok).toBe(true);
    await comoDueno(
      "update inscripciones set baja_en = $1 where clase_id = $2 and alumno_id = $3",
      [new Date(inicio + DIA), fecha.claseId, ana],
    );
    await comoDueno(
      "update inscripciones set baja_en = $1 where clase_id = $2 and alumno_id = $3",
      [new Date(inicio - DIA / 2), fecha.claseId, bea],
    );
    expect((await agenda.inscribir(ctx, { claseId: fecha.claseId, alumnoId: dora })).ok).toBe(true);
    await comoDueno(
      "update inscripciones set creada_en = $1 where clase_id = $2 and alumno_id = $3",
      [new Date(inicio + DIA), fecha.claseId, dora],
    );
    const totales = await enContexto(base, ctx, (tx) =>
      ocupacionEnPeriodo(tx, {
        sedes: [sur, norte],
        desde: fecha.fecha,
        hasta: yoga.fecha.fecha,
        ahora: new Date(inicio + 3 * DIA),
      }),
    );
    expect(totales).toEqual([
      { sedeId: sur, ...CEROS },
      { sedeId: norte, cupos: 12, ocupados: 2, libres: 10 },
    ]);
  });

  it("incluye fechas futuras del horario vigente sin guardar ocurrencias ni reconstruir el pasado", async () => {
    const { ctx, norte, fecha } = await claseConFecha(base);
    const futuro = diaMas(fecha.fecha, 7);
    const filtro = { sedes: [norte], desde: futuro, hasta: futuro };
    const consultar = (ahora: Date) =>
      enContexto(base, ctx, (tx) => ocupacionEnPeriodo(tx, { ...filtro, ahora }));
    const otro = await claseConFecha(base);

    expect(await consultar(fecha.empiezaEn)).toEqual([
      { sedeId: norte, cupos: 12, ocupados: 2, libres: 10 },
    ]);
    expect(await consultar(new Date(fecha.empiezaEn.getTime() + 8 * DIA))).toEqual([
      { sedeId: norte, ...CEROS },
    ]);
    expect(await enContexto(base, otro.ctx, (tx) => ocupacionEnPeriodo(tx, filtro))).toEqual([
      { sedeId: norte, ...CEROS },
    ]);
  });
});
