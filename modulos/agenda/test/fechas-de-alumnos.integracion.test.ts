// Las fechas del horario fijo de muchos alumnos de una sede a la vez (0029): para renovar los
// abonos de toda una sede sin una consulta por alumno (regla 8). Da lo mismo que pedir de a uno.
import type { ContextoCentro } from "@app/nucleo";
import { crearAlumno } from "@app/personas";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAgenda, fechasDeAlumno, fechasDeAlumnos, type Agenda } from "../src/index.ts";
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

const ALUMNOS = ["personas.ver", "personas.editar"];
const DIA = 86_400_000;
const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
const LUNES = lunesDe(new Date(Date.now() + 7 * DIA));

async function alumno(ctx: ContextoCentro, nombre: string) {
  const alta = await enContexto(base, ctx, (tx) =>
    crearAlumno(tx, {
      nombre,
      apellido: "Prueba",
      telefono: "11 5555-1234",
      documento: null,
      email: null,
      fechaNacimiento: null,
      notas: "",
    }),
  );
  if (!alta.ok) throw new Error(alta.error.mensaje);
  return alta.valor.id;
}

/** Ana va lunes y jueves a Norte; Bea, los lunes a Norte; Caro, los miércoles a Sur. */
async function tresAlumnas() {
  const centro = await centroConDosSedes(base, {
    norte: [...TODO, ...ALUMNOS],
    sur: [...TODO, ...ALUMNOS],
  });
  const { ctx, norte, sur } = centro;
  const clase = async (sedeId: string, dia: number) => {
    const creada = await agenda.crearClase(ctx, { ...STRETCHING, sedeId, dia });
    if (!creada.ok) throw new Error(creada.error.mensaje);
    return creada.valor.id;
  };
  const [lunes, jueves, miercoles] = [
    await clase(norte, 1),
    await clase(norte, 4),
    await clase(sur, 3),
  ];
  const [ana, bea, caro] = [
    await alumno(ctx, "Ana"),
    await alumno(ctx, "Bea"),
    await alumno(ctx, "Caro"),
  ];
  for (const [claseId, alumnoId] of [
    [lunes, ana],
    [jueves, ana],
    [lunes, bea],
    [miercoles, caro],
  ] as const) {
    const alta = await agenda.inscribir(ctx, { claseId, alumnoId });
    if (!alta.ok) throw new Error(alta.error.mensaje);
  }
  return { ...centro, ana, bea, caro };
}

describe("fechasDeAlumnos", () => {
  it("da a cada alumno lo mismo que fechasDeAlumno, cada uno con su desde y su cantidad", async () => {
    const { ctx, norte, ana, bea, caro } = await tresAlumnas();
    const pedidos = [
      { alumnoId: ana, desde: LUNES, cantidad: 4 },
      { alumnoId: bea, desde: sumarDias(LUNES, 7), cantidad: 3 },
      { alumnoId: caro, desde: LUNES, cantidad: 2 },
    ];

    const juntas = await enContexto(base, ctx, (tx) =>
      fechasDeAlumnos(tx, { sedeId: norte, pedidos }),
    );
    const deAUno = await enContexto(base, ctx, async (tx) => {
      const resultado = new Map<string, Awaited<ReturnType<typeof fechasDeAlumno>>>();
      for (const pedido of pedidos) {
        resultado.set(pedido.alumnoId, await fechasDeAlumno(tx, { ...pedido, sedeId: norte }));
      }
      return resultado;
    });

    expect(juntas).toEqual(deAUno);
    expect(juntas.get(ana)?.map((f) => f.fecha)).toEqual([
      LUNES,
      sumarDias(LUNES, 3),
      sumarDias(LUNES, 7),
      sumarDias(LUNES, 10),
    ]);
    expect(juntas.get(bea)?.map((f) => f.fecha)).toEqual([
      sumarDias(LUNES, 7),
      sumarDias(LUNES, 14),
      sumarDias(LUNES, 21),
    ]);
    expect(juntas.get(caro)).toEqual([]);
  });

  it("sin pedidos no consulta nada, y pide hasta 100 alumnos y entre 1 y 100 fechas", async () => {
    const { ctx, norte, ana } = await tresAlumnas();
    await expect(
      enContexto(base, ctx, (tx) => fechasDeAlumnos(tx, { sedeId: norte, pedidos: [] })),
    ).resolves.toEqual(new Map());
    const muchos = Array.from({ length: 101 }, () => ({
      alumnoId: ana,
      desde: LUNES,
      cantidad: 1,
    }));
    await expect(
      enContexto(base, ctx, (tx) => fechasDeAlumnos(tx, { sedeId: norte, pedidos: muchos })),
    ).rejects.toThrow("hasta 100 alumnos");
    await expect(
      enContexto(base, ctx, (tx) =>
        fechasDeAlumnos(tx, {
          sedeId: norte,
          pedidos: [{ alumnoId: ana, desde: LUNES, cantidad: 0 }],
        }),
      ),
    ).rejects.toThrow("entre 1 y 100");
  });
});
