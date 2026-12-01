// Lo que agenda les da a otros módulos (asistencia, para los reportes): las fechas de clase de
// varias sedes entre dos días. Solo lee las que ya existen. Sobre Postgres real, con RLS.
import type { ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAgenda, fechasEnPeriodo, type Agenda } from "../src/index.ts";
import { centroConDosSedes, lunesDe, STRETCHING, TODO } from "./ayudas.ts";

let base: Base;
let agenda: Agenda;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
  agenda = crearAgenda(base);
});
afterAll(async () => {
  await base.cerrar();
});

const PRIMERA = { pagina: 1, porPagina: 50 };
const DIA = 86_400_000;
const diaMas = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);

/** Las fechas de la semana de ese lunes en la sede (las arma si faltan). */
async function semana(ctx: ContextoCentro, sedeId: string, desde: string) {
  const lista = await agenda.semana(ctx, { ...PRIMERA, sedeId, desde });
  if (!lista.ok) throw new Error(lista.error.mensaje);
  return lista.valor.elementos;
}

/** Stretching los lunes en Norte y Yoga los miércoles en Sur, con tres semanas armadas. */
async function escenario() {
  const centro = await centroConDosSedes(base, { norte: TODO, sur: TODO });
  const { ctx, norte, sur } = centro;
  await agenda.crearClase(ctx, { ...STRETCHING, sedeId: norte });
  await agenda.crearClase(ctx, { ...STRETCHING, nombre: "Yoga", dia: 3, sedeId: sur });
  const desde = lunesDe(new Date(Date.now() + 7 * DIA));
  for (const lunes of [desde, diaMas(desde, 7), diaMas(desde, 14)]) {
    await semana(ctx, norte, lunes);
    await semana(ctx, sur, lunes);
  }
  return { ...centro, desde };
}

describe("fechasEnPeriodo", () => {
  it("da las fechas de las sedes pedidas entre dos días, por fecha, con las canceladas", async () => {
    const { ctx, norte, sur, desde } = await escenario();
    const [primerLunes] = await semana(ctx, norte, desde);
    if (primerLunes === undefined) throw new Error("Falta el primer lunes.");
    await agenda.fijarCancelada(ctx, { id: primerLunes.id, cancelada: true });

    const fechas = await enContexto(base, ctx, (tx) =>
      fechasEnPeriodo(tx, { sedes: [norte, sur], desde, hasta: diaMas(desde, 9) }),
    );

    expect(fechas.map(({ sedeId, fecha, cancelada }) => ({ sedeId, fecha, cancelada }))).toEqual([
      { sedeId: norte, fecha: desde, cancelada: true },
      { sedeId: sur, fecha: diaMas(desde, 2), cancelada: false },
      { sedeId: norte, fecha: diaMas(desde, 7), cancelada: false },
      { sedeId: sur, fecha: diaMas(desde, 9), cancelada: false },
    ]);
    expect(fechas[0]?.id).toBe(primerLunes.id);
  });

  it("solo da las sedes pedidas, y nada a otro centro (RLS)", async () => {
    const { ctx, norte, sur, desde } = await escenario();
    const otroCentro = await centroConDosSedes(base, { norte: TODO, sur: TODO });
    const periodo = { desde, hasta: diaMas(desde, 20) };

    const soloSur = await enContexto(base, ctx, (tx) =>
      fechasEnPeriodo(tx, { sedes: [sur], ...periodo }),
    );
    const ajenas = await enContexto(base, otroCentro.ctx, (tx) =>
      fechasEnPeriodo(tx, { sedes: [sur, norte], ...periodo }),
    );

    expect(soloSur.map((f) => f.sedeId)).toEqual([sur, sur, sur]);
    expect(ajenas).toEqual([]);
  });

  it("falla con un período al revés o de más de 62 días", async () => {
    const { ctx, norte } = await escenario();

    await expect(
      enContexto(base, ctx, (tx) =>
        fechasEnPeriodo(tx, { sedes: [norte], desde: "2026-11-10", hasta: "2026-11-01" }),
      ),
    ).rejects.toThrow();
    await expect(
      enContexto(base, ctx, (tx) =>
        fechasEnPeriodo(tx, { sedes: [norte], desde: "2026-01-01", hasta: "2026-03-05" }),
      ),
    ).rejects.toThrow();
  });
});
