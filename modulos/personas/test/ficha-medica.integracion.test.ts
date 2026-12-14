// La ficha médica firmada (0028): el original queda en papel y el sistema registra que está. Sin
// ella, o sin celular, el alumno tiene datos incompletos. Sobre Postgres real, con RLS.
import { type ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, it, inject } from "vitest";
import {
  crearAlumno,
  editarAlumno,
  listarAlumnos,
  obtenerAlumno,
  type DatosDeAlumno,
} from "../src/index.ts";
import { ANA, contextoConPermisos } from "./ayudas.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const nuevoCentro = () => contextoConPermisos(base, ["personas.ver", "personas.editar"]);

async function alta(ctx: ContextoCentro, datos: Partial<DatosDeAlumno> = {}) {
  const resultado = await enContexto(base, ctx, (tx) => crearAlumno(tx, { ...ANA, ...datos }));
  if (!resultado.ok) throw new Error(resultado.error.mensaje);
  return resultado.valor.id;
}

const leer = (ctx: ContextoCentro, id: string) =>
  enContexto(base, ctx, (tx) => obtenerAlumno(tx, id));

describe("ficha médica firmada", () => {
  it("sin cargarla, no está firmada; se registra y la edición que no la manda la conserva", async () => {
    const ctx = await nuevoCentro();
    const id = await alta(ctx);
    expect((await leer(ctx, id))?.fichaMedicaFirmada).toBe(false);

    await enContexto(base, ctx, (tx) =>
      editarAlumno(tx, { ...ANA, id, version: 1, fichaMedicaFirmada: true }),
    );
    expect((await leer(ctx, id))?.fichaMedicaFirmada).toBe(true);

    await enContexto(base, ctx, (tx) =>
      editarAlumno(tx, { ...ANA, nombre: "Ana María", id, version: 2 }),
    );
    expect(await leer(ctx, id)).toMatchObject({ nombre: "Ana María", fichaMedicaFirmada: true });
  });

  it("la lista de datos incompletos trae a quien no tiene celular o ficha firmada", async () => {
    const ctx = await nuevoCentro();
    await alta(ctx, { apellido: "Acosta", telefono: null, fichaMedicaFirmada: true });
    await alta(ctx, { apellido: "Arce" });
    await alta(ctx, { apellido: "Bravo", fichaMedicaFirmada: true });

    const lista = await enContexto(base, ctx, (tx) =>
      listarAlumnos(tx, { pagina: 1, porPagina: 50, incompletos: true }),
    );
    expect(lista.total).toBe(2);
    expect(lista.elementos.map((a) => a.apellido)).toEqual(["Acosta", "Arce"]);
  });
});
