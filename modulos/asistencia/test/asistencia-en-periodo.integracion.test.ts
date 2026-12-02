// Lo que asistencia les da a los reportes: por sede y en un período, las fechas dadas y
// canceladas, presentes, ausentes, avisos y recuperaciones vigentes. Sobre Postgres real.
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { asistenciaEnPeriodo, crearAsistencia } from "../src/index.ts";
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
const diaMas = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);

const CEROS = {
  fechas: 0,
  canceladas: 0,
  presentes: 0,
  ausentes: 0,
  avisos: 0,
  recuperaciones: 0,
};

/**
 * El lunes de Norte: Bea avisa, Caro recupera, y después Ana y Caro vienen y Bea no. El miércoles
 * (Yoga) un fijo avisa y anula, y la fecha se cancela.
 */
async function escenario() {
  const datos = await claseConFecha(base);
  const { ctx, ana, bea, fecha } = datos;
  const lunes = fecha.empiezaEn.getTime();
  const abonoVigente = () =>
    Promise.resolve({ inicio: new Date(lunes - 7 * DIA), fin: new Date(lunes + 21 * DIA) });
  const antes = crearAsistencia(base, { ahora: () => new Date(lunes - 3 * HORA), abonoVigente });
  const durante = crearAsistencia(base, { ahora: () => new Date(lunes + HORA / 2), abonoVigente });
  const caro = await datos.nuevoAlumno("Caro");
  const yoga = await datos.otraClase(4, 1);
  const [fijoDeYoga] = yoga.alumnos;
  if (fijoDeYoga === undefined) throw new Error("Yoga no tiene inscripto.");

  const pasos = [
    await antes.avisar(ctx, { fechaId: fecha.id, alumnoId: bea }),
    await antes.recuperar(ctx, { fechaId: fecha.id, alumnoId: caro }),
    await durante.tomar(ctx, {
      fechaId: fecha.id,
      marcas: [
        { alumnoId: ana, estado: "presente" },
        { alumnoId: bea, estado: "ausente" },
        { alumnoId: caro, estado: "presente" },
      ],
    }),
  ];
  const avisoDeYoga = await antes.avisar(ctx, { fechaId: yoga.fecha.id, alumnoId: fijoDeYoga });
  if (!avisoDeYoga.ok) throw new Error(avisoDeYoga.error.mensaje);
  pasos.push(await antes.anularAviso(ctx, { id: avisoDeYoga.valor.id }));
  for (const paso of pasos) if (!paso.ok) throw new Error(paso.error.mensaje);
  const cancelada = await datos.agenda.fijarCancelada(ctx, { id: yoga.fecha.id, cancelada: true });
  if (!cancelada.ok) throw new Error(cancelada.error.mensaje);
  return { ...datos, periodo: { desde: fecha.fecha, hasta: diaMas(fecha.fecha, 6) } };
}

describe("asistenciaEnPeriodo", () => {
  it("cuenta por sede fechas, canceladas, presentes, ausentes, avisos y recuperaciones vigentes", async () => {
    const { ctx, norte, sur, periodo } = await escenario();

    const totales = await enContexto(base, ctx, (tx) =>
      asistenciaEnPeriodo(tx, { sedes: [norte, sur], ...periodo }),
    );

    expect(totales).toEqual([
      {
        sedeId: norte,
        fechas: 1,
        canceladas: 1,
        presentes: 2,
        ausentes: 1,
        avisos: 1,
        recuperaciones: 1,
      },
      { sedeId: sur, ...CEROS },
    ]);
  });

  it("fuera del período no cuenta nada, y otro centro no ve nada (RLS)", async () => {
    const { ctx, norte, periodo } = await escenario();
    const otroCentro = await claseConFecha(base);

    const despues = await enContexto(base, ctx, (tx) =>
      asistenciaEnPeriodo(tx, {
        sedes: [norte],
        desde: diaMas(periodo.hasta, 1),
        hasta: diaMas(periodo.hasta, 7),
      }),
    );
    const ajeno = await enContexto(base, otroCentro.ctx, (tx) =>
      asistenciaEnPeriodo(tx, { sedes: [norte], ...periodo }),
    );

    expect(despues).toEqual([{ sedeId: norte, ...CEROS }]);
    expect(ajeno).toEqual([{ sedeId: norte, ...CEROS }]);
  });
});
