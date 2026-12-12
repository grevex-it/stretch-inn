// Encolar fuera de una transacción y programar una tarea por calendario: lo usan las tareas
// planificadoras del worker, que reparten el trabajo por sede antes de entrar a un contexto (0026).
import type {} from "@app/db/pruebas";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import {
  crearCola,
  crearLogger,
  declararTarea,
  encolar,
  programar,
  type Cola,
} from "../src/index.ts";

let cola: Cola;

beforeAll(async () => {
  cola = crearCola({ url: inject("urlApp"), logger: crearLogger({ nivel: "fatal" }) });
  await cola.iniciar();
});

afterAll(async () => {
  await cola.detener();
});

async function datosEncolados(nombre: string): Promise<unknown[]> {
  const trabajos = await cola.boss.fetch(nombre, { batchSize: 10 });
  return trabajos.map((trabajo) => trabajo.data);
}

describe("encolar", () => {
  it("encola sin transacción, y con la misma clave una sola vez", async () => {
    await declararTarea(cola, "prueba.encolar");
    for (let vez = 0; vez < 2; vez++) {
      await encolar(cola, "prueba.encolar", { sede: "a" }, { claveIdempotencia: "a-12/12" });
    }
    await encolar(cola, "prueba.encolar", { sede: "b" }, { claveIdempotencia: "b-12/12" });

    const datos = await datosEncolados("prueba.encolar");
    expect(datos).toHaveLength(2);
    expect(datos).toEqual(expect.arrayContaining([{ sede: "a" }, { sede: "b" }]));
  });
});

describe("programar", () => {
  it("deja la tarea programada con su horario y su zona horaria", async () => {
    await declararTarea(cola, "prueba.programada");
    await programar(cola, "prueba.programada", "0 4 * * *", {
      zonaHoraria: "America/Argentina/Buenos_Aires",
    });
    await programar(cola, "prueba.programada", "0 5 * * *", {
      zonaHoraria: "America/Argentina/Buenos_Aires",
    });

    const programadas = await cola.boss.getSchedules("prueba.programada");
    expect(programadas).toHaveLength(1);
    expect(programadas[0]).toMatchObject({
      cron: "0 5 * * *",
      timezone: "America/Argentina/Buenos_Aires",
    });
  });
});
