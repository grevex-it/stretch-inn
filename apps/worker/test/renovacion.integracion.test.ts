// La renovación diaria de los abonos (0029) sobre Postgres real: la tarea planificadora reparte un
// trabajo por sede, y cada uno renueva como el actor de sistema. Queda programada a las 4.
import type {} from "@app/db/pruebas";
import { crearAbonos, EVENTO_ABONO_RENOVADO } from "@app/abonos";
import { crearAgenda } from "@app/agenda";
import { crearCentro } from "@app/centros";
import { id, type ContextoCentro, type Permiso } from "@app/nucleo";
import { crearAlumno } from "@app/personas";
import {
  crearBase,
  crearCola,
  crearLogger,
  enContexto,
  type Base,
  type Cola,
} from "@app/plataforma";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { COLA_PLANIFICAR_RENOVACION, planificarRenovacion } from "../src/renovacion.ts";
import { registrarTareas } from "../src/tareas.ts";

const lineas: string[] = [];
const logger = crearLogger({ nivel: "info", destino: { write: (linea) => lineas.push(linea) } });
/** El 26/1 es la última clase (lunes 18:30); el 27/1 a las 4 de la mañana corre la tarea. */
const enero = (instante: string) => () => new Date(instante);
const AHORA = enero("2026-01-27T07:00:00Z");

let base: Base;
let cola: Cola;
beforeAll(async () => {
  base = crearBase(inject("urlApp"));
  cola = crearCola({ url: inject("urlApp"), logger });
  await cola.iniciar();
  await registrarTareas(cola, logger, base, { ahora: AHORA });
});
afterAll(async () => {
  await cola.detener();
  await base.cerrar();
});

const PERMISOS: Permiso[] = [
  "abonos.ver",
  "abonos.gestionar",
  "abonos.asignar",
  "agenda.gestionar",
  "agenda.inscribir",
  "personas.editar",
];

/** Un centro con una sede y un alumno que va los lunes, con un abono de 4 clases desde el 5/1. */
async function alumnoConAbonoTerminado() {
  const [centroId, sedeId] = [randomUUID(), randomUUID()];
  const ctx: ContextoCentro = {
    centroId: id<"Centro">(centroId),
    actor: { tipo: "soporte", operadorId: id<"Operador">("operador-1") },
    permisosPorSede: new Map([[id<"Sede">(sedeId), new Set(PERMISOS)]]),
  };
  await enContexto(base, ctx, (tx) =>
    crearCentro(tx, { id: centroId, nombre: "Centro", sedes: [{ id: sedeId, nombre: "Norte" }] }),
  );
  const alta = await enContexto(base, ctx, (tx) =>
    crearAlumno(tx, {
      nombre: "Ana",
      apellido: "Prueba",
      telefono: "11 5555-1234",
      documento: null,
      email: null,
      fechaNacimiento: null,
      notas: "",
    }),
  );
  if (!alta.ok) throw new Error(alta.error.mensaje);
  const alumnoId = alta.valor.id;
  const agenda = crearAgenda(base, { ahora: enero("2026-01-04T12:00:00Z") });
  const clase = await agenda.crearClase(ctx, {
    sedeId,
    nombre: "Stretching",
    dia: 1,
    hora: "18:30",
    duracionMinutos: 60,
    cupo: 12,
  });
  if (!clase.ok) throw new Error(clase.error.mensaje);
  await agenda.inscribir(ctx, { claseId: clase.valor.id, alumnoId });
  const abonos = crearAbonos(base, { ahora: enero("2026-01-04T12:00:00Z") });
  const plan = await abonos.crearPlan(ctx, { nombre: "Abono", clases: 4, precio: 35_000 });
  if (!plan.ok) throw new Error(plan.error.mensaje);
  await abonos.generarCuota(ctx, { alumnoId, planId: plan.valor.id, sedeId, desde: "2026-01-05" });
  const cuotas = async () => {
    const lista = await abonos.cuotasDeAlumno(ctx, { alumnoId, pagina: 1, porPagina: 10 });
    return lista.ok ? lista.valor.elementos : [];
  };
  return { alumnoId, cuotas };
}

function hastaQue(condicion: () => Promise<boolean>, segundos = 20): Promise<void> {
  const limite = Date.now() + segundos * 1000;
  return new Promise((listo, falla) => {
    const revisar = async () => {
      if (await condicion()) listo();
      else if (Date.now() > limite) falla(new Error("No pasó a tiempo."));
      else setTimeout(() => void revisar(), 200);
    };
    void revisar();
  });
}

describe("renovación diaria", () => {
  it("reparte un trabajo por sede y renueva el abono que terminó, como el sistema", async () => {
    const { alumnoId, cuotas } = await alumnoConAbonoTerminado();

    await planificarRenovacion(base, cola, AHORA());

    await hastaQue(async () => (await cuotas()).length === 2);
    expect((await cuotas())[0]).toMatchObject({ desde: "2026-01-27", pagadaEn: null });
    await hastaQue(() =>
      Promise.resolve(
        lineas.some((l) => l.includes(EVENTO_ABONO_RENOVADO) && l.includes(alumnoId)),
      ),
    );
  });

  it("planificar dos veces el mismo día no duplica el trabajo de una sede", async () => {
    const { cuotas } = await alumnoConAbonoTerminado();

    await planificarRenovacion(base, cola, AHORA());
    await planificarRenovacion(base, cola, AHORA());

    await hastaQue(async () => (await cuotas()).length === 2);
    await new Promise((listo) => setTimeout(listo, 1500));
    expect(await cuotas()).toHaveLength(2);
  });

  it("queda programada todos los días a las 4 de la mañana, hora de Argentina", async () => {
    const programadas = await cola.boss.getSchedules(COLA_PLANIFICAR_RENOVACION);
    expect(programadas).toEqual([
      expect.objectContaining({
        cron: "0 4 * * *",
        timezone: "America/Argentina/Buenos_Aires",
      }),
    ]);
  });
});
