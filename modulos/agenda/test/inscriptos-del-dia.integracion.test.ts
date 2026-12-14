// Lo que agenda le da a asistencia para la grilla de hamacas (0028): las clases de un día de una
// sede con quiénes estaban inscriptos en cada una, en pocas consultas. Sobre Postgres real.
import type { ContextoCentro } from "@app/nucleo";
import { crearAlumno } from "@app/personas";
import { crearBase, enContexto, type Base } from "@app/plataforma";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearAgenda, inscriptosDelDia, type Agenda } from "../src/index.ts";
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

const SEMANA = 7 * 86_400_000;
const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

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

async function escenario() {
  const centro = await centroConDosSedes(base, {
    norte: [...TODO, "personas.ver", "personas.editar"],
    sur: [],
  });
  const clase = async (datos: Partial<typeof STRETCHING>) => {
    const creada = await agenda.crearClase(centro.ctx, {
      ...STRETCHING,
      ...datos,
      sedeId: centro.norte,
    });
    if (!creada.ok) throw new Error(creada.error.mensaje);
    return creada.valor.id;
  };
  const tarde = await clase({});
  const temprano = await clase({ nombre: "Movilidad", hora: "09:00", cupo: 5 });
  const [ana, bea] = [await alumno(centro.ctx, "Ana"), await alumno(centro.ctx, "Bea")];
  const inscripciones: string[] = [];
  for (const alumnoId of [ana, bea]) {
    const alta = await agenda.inscribir(centro.ctx, { claseId: tarde, alumnoId });
    if (!alta.ok) throw new Error(alta.error.mensaje);
    inscripciones.push(alta.valor.id);
  }
  // El lunes de dentro de dos semanas: nadie armó todavía sus fechas.
  const dia = lunesDe(new Date(Date.now() + 2 * SEMANA));
  return { ...centro, tarde, temprano, ana, bea, inscripciones, dia };
}

describe("inscriptosDelDia", () => {
  it("las clases del día por hora, cada una con sus inscriptos por orden de inscripción", async () => {
    const { ctx, norte, tarde, temprano, ana, bea, dia } = await escenario();

    const clases = await enContexto(base, ctx, (tx) =>
      inscriptosDelDia(tx, { sedeId: norte, fecha: dia }),
    );

    expect(
      clases.map(({ claseId, nombre, cupo, fecha, cancelada, inscriptos }) => ({
        claseId,
        nombre,
        cupo,
        fecha,
        cancelada,
        inscriptos,
      })),
    ).toEqual([
      {
        claseId: temprano,
        nombre: "Movilidad",
        cupo: 5,
        fecha: dia,
        cancelada: false,
        inscriptos: [],
      },
      {
        claseId: tarde,
        nombre: "Stretching",
        cupo: 12,
        fecha: dia,
        cancelada: false,
        inscriptos: [ana, bea],
      },
    ]);
  });

  it("quien se dio de baja antes de la clase no figura; otra sede no tiene clases", async () => {
    const { ctx, norte, sur, bea, inscripciones, dia } = await escenario();
    await esperar(5);
    await agenda.darDeBajaInscripcion(ctx, { id: inscripciones[0] ?? "" });

    const clases = await enContexto(base, ctx, (tx) =>
      inscriptosDelDia(tx, { sedeId: norte, fecha: dia }),
    );
    expect(clases.map((c) => c.inscriptos)).toEqual([[], [bea]]);
    await expect(
      enContexto(base, ctx, (tx) => inscriptosDelDia(tx, { sedeId: sur, fecha: dia })),
    ).resolves.toEqual([]);
  });
});
