// Cumpleaños (Hoy, 0028): los alumnos activos que cumplen años un día (mes y día de su fecha de
// nacimiento), para saludarlos. Sobre Postgres real, con RLS.
import { type ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, it, inject } from "vitest";
import { crearAlumno, fijarActivo, listarAlumnos, type DatosDeAlumno } from "../src/index.ts";
import { ANA, contextoConPermisos } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

async function alta(ctx: ContextoCentro, datos: Partial<DatosDeAlumno>) {
  const resultado = await enContexto(base, ctx, (tx) => crearAlumno(tx, { ...ANA, ...datos }));
  if (!resultado.ok) throw new Error(resultado.error.mensaje);
  return resultado.valor.id;
}

describe("cumpleaños", () => {
  it("trae a los activos que cumplen ese mes y día, de cualquier año", async () => {
    const ctx = await contextoConPermisos(base, [
      "personas.ver",
      "personas.editar",
      "personas.dar-de-baja",
    ]);
    await alta(ctx, { apellido: "Campos", nombre: "Lola", fechaNacimiento: "1990-12-14" });
    await alta(ctx, { apellido: "Duarte", nombre: "Julia", fechaNacimiento: "2001-12-14" });
    await alta(ctx, { apellido: "Pérez", fechaNacimiento: "1990-12-15" });
    await alta(ctx, { apellido: "Sin fecha", fechaNacimiento: null });
    const baja = await alta(ctx, { apellido: "Baja", fechaNacimiento: "1985-12-14" });
    await enContexto(base, ctx, (tx) => fijarActivo(tx, { id: baja, activo: false }));

    const lista = await enContexto(base, ctx, (tx) =>
      listarAlumnos(tx, { pagina: 1, porPagina: 50, cumplen: "12-14" }),
    );

    expect(lista.elementos.map((a) => a.apellido)).toEqual(["Campos", "Duarte"]);
  });
});
