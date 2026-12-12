// Las sedes que recorre una tarea del sistema (0026, 0029): solo ids, por páginas, antes de entrar
// a un contexto. Sobre Postgres real.
import type {} from "@app/db/pruebas";
import { id, type ContextoCentro } from "@app/nucleo";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearCentro, sedesParaTareas, type SedeParaTarea } from "../src/index.ts";

let base: Base;

beforeAll(() => {
  base = crearBase(inject("urlApp"));
});

afterAll(async () => {
  await base.cerrar();
});

async function centroCon(cantidad: number): Promise<SedeParaTarea[]> {
  const centroId = randomUUID();
  const sedes = Array.from({ length: cantidad }, (_, i) => ({
    id: randomUUID(),
    nombre: `Sede ${String(i)}`,
  }));
  const ctx: ContextoCentro = {
    centroId: id<"Centro">(centroId),
    actor: { tipo: "soporte", operadorId: id<"Operador">("operador-1") },
    permisosPorSede: new Map(
      sedes.map((sede) => [id<"Sede">(sede.id), new Set(["centros.ver" as const])]),
    ),
  };
  const alta = await enContexto(base, ctx, (tx) =>
    crearCentro(tx, { id: centroId, nombre: "Centro", sedes }),
  );
  if (!alta.ok) throw new Error(alta.error.mensaje);
  return sedes.map((sede) => ({
    centroId: id<"Centro">(centroId),
    sedeId: id<"Sede">(sede.id),
  }));
}

const clave = (s: SedeParaTarea) => `${s.centroId}/${s.sedeId}`;

describe("sedesParaTareas", () => {
  it("recorre las sedes de todos los centros por páginas, en orden y sin repetir", async () => {
    const creadas = [...(await centroCon(2)), ...(await centroCon(1))];

    const vistas: SedeParaTarea[] = [];
    let despues: SedeParaTarea | undefined;
    for (let vuelta = 0; vuelta < 1000; vuelta++) {
      const pagina = await sedesParaTareas(base, { despues, limite: 2 });
      expect(pagina.length).toBeLessThanOrEqual(2);
      if (pagina.length === 0) break;
      vistas.push(...pagina);
      despues = pagina.at(-1);
    }

    const claves = vistas.map(clave);
    expect(new Set(claves).size).toBe(claves.length);
    expect(claves).toEqual([...claves].sort());
    expect(claves).toEqual(expect.arrayContaining(creadas.map(clave)));
  });

  it("rechaza un límite fuera de 1 a 500", async () => {
    await expect(sedesParaTareas(base, { limite: 0 })).rejects.toThrow(/entre 1 y 500/);
    await expect(sedesParaTareas(base, { limite: 501 })).rejects.toThrow(/entre 1 y 500/);
  });
});
