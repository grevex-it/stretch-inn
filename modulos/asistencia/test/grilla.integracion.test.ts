// La grilla de hamacas de un día (0028, «grilla horario × hamacas con estados»): cada clase con su
// cupo y, lugar por lugar, quién viene, quién avisó que falta y quién recupera.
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

describe("la grilla de hamacas", () => {
  it("cada clase del día con su cupo y sus lugares: los fijos en orden y después los que recuperan", async () => {
    const { ctx, norte, ana, bea, fecha, nuevoAlumno, asistencia } = await preparar();
    const carla = await nuevoAlumno("Carla");
    expect((await asistencia.avisar(ctx, { fechaId: fecha.id, alumnoId: ana })).ok).toBe(true);
    expect((await asistencia.recuperar(ctx, { fechaId: fecha.id, alumnoId: carla })).ok).toBe(true);

    const grilla = await asistencia.grilla(ctx, { sedeId: norte, fecha: fecha.fecha });

    expect(grilla).toMatchObject({
      ok: true,
      valor: {
        clases: [
          {
            fechaId: fecha.id,
            nombre: "Stretching",
            cupo: 12,
            cancelada: false,
            lugares: [
              { alumnoId: ana, nombre: "Ana", estado: "aviso" },
              { alumnoId: bea, nombre: "Bea", estado: "viene" },
              { alumnoId: carla, nombre: "Carla", estado: "recupera" },
            ],
          },
        ],
      },
    });
  });

  it("pide ver la asistencia en la sede y un día válido", async () => {
    const { norte, fecha, otra, asistencia } = await preparar();
    const sinPermiso = await otra(["agenda.ver"]);
    expect(
      await asistencia.grilla(sinPermiso, { sedeId: norte, fecha: fecha.fecha }),
    ).toMatchObject({ ok: false, error: { codigo: "sin-permiso" } });
    const conPermiso = await otra(["asistencia.ver"]);
    expect(await asistencia.grilla(conPermiso, { sedeId: norte, fecha: "14/12" })).toMatchObject({
      ok: false,
      error: { codigo: "dia-invalido" },
    });
  });
});
