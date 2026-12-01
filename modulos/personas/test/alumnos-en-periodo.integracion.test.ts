// Lo que personas les da a los reportes: altas, bajas y alumnos activos al cierre de un período,
// con los días en la zona del centro. Sobre Postgres real, con RLS.
import type { ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { alumnosEnPeriodo, crearAlumno } from "../src/index.ts";
import { ANA, contextoConPermisos } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const NOVIEMBRE = { desde: "2026-11-01", hasta: "2026-11-30" };

/** Fija cuándo se cargó y cuándo se dio de baja, como dueño: la app usa el reloj real. */
async function fijarFechas(id: string, fechas: { creadoEn?: string; bajaEn?: string }) {
  const cliente = new pg.Client({ connectionString: inject("urlDueno") });
  await cliente.connect();
  try {
    if (fechas.creadoEn !== undefined) {
      await cliente.query("update alumnos set creado_en = $2 where id = $1", [id, fechas.creadoEn]);
    }
    if (fechas.bajaEn !== undefined) {
      await cliente.query("update alumnos set activo = false, baja_en = $2 where id = $1", [
        id,
        fechas.bajaEn,
      ]);
    }
  } finally {
    await cliente.end();
  }
}

async function alumno(
  ctx: ContextoCentro,
  fechaDeInicio: string | null,
  fechas: { creadoEn?: string; bajaEn?: string } = {},
) {
  const alta = await enContexto(base, ctx, (tx) => crearAlumno(tx, { ...ANA, fechaDeInicio }));
  if (!alta.ok) throw new Error(alta.error.mensaje);
  await fijarFechas(alta.valor.id, fechas);
}

describe("alumnosEnPeriodo", () => {
  it("cuenta altas por la fecha de inicio, bajas y activos al cierre, en la zona del centro", async () => {
    const ctx = await contextoConPermisos(base, ["personas.ver", "personas.editar"]);
    await alumno(ctx, "2026-10-15"); // venía de antes: activo
    await alumno(ctx, "2026-11-05"); // alta
    // Sin fecha de inicio cuenta el día en que se cargó: el 30/11 a las 23 de Argentina.
    await alumno(ctx, null, { creadoEn: "2026-12-01T02:00:00Z" }); // alta
    await alumno(ctx, "2026-09-01", { bajaEn: "2026-11-20T15:00:00Z" }); // baja
    await alumno(ctx, "2026-09-01", { bajaEn: "2026-12-01T01:00:00Z" }); // baja: 30/11, 22 hs
    await alumno(ctx, "2026-09-01", { bajaEn: "2026-10-10T15:00:00Z" }); // se fue antes
    await alumno(ctx, null, { creadoEn: "2026-12-01T05:00:00Z" }); // cargado el 01/12: después
    await alumno(ctx, "2026-09-01", { bajaEn: "2026-12-10T15:00:00Z" }); // activo al cierre

    const totales = await enContexto(base, ctx, (tx) => alumnosEnPeriodo(tx, NOVIEMBRE));

    expect(totales).toEqual({ altas: 2, bajas: 2, activos: 4 });
  });

  it("no cuenta los alumnos de otro centro (RLS)", async () => {
    const ctx = await contextoConPermisos(base, ["personas.ver", "personas.editar"]);
    const otro = await contextoConPermisos(base, ["personas.ver", "personas.editar"]);
    await alumno(otro, "2026-11-05");

    const totales = await enContexto(base, ctx, (tx) => alumnosEnPeriodo(tx, NOVIEMBRE));

    expect(totales).toEqual({ altas: 0, bajas: 0, activos: 0 });
  });
});
