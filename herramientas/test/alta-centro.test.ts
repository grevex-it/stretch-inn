// El alta de un centro real (producción): el centro con sus sedes, las plantillas de roles y un
// admin Dueño que entra con una clave temporal y tiene que cambiarla.
import type {} from "@app/db/pruebas";
import { crearAcceso } from "@app/identidad";
import { crearBase, type Base } from "@app/plataforma";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { darDeAltaCentro, type AltaDeCentro } from "../src/alta-centro.ts";

let base: Base;
beforeAll(() => {
  base = crearBase(inject("urlApp"));
});
afterAll(async () => {
  await base.cerrar();
});

const alta: AltaDeCentro = {
  centro: "Centro del alta",
  sedes: ["Río Tercero", "Almafuerte"],
  admin: { email: "Admin@Alta.Local", nombre: "Admin del alta" },
  clave: "una clave temporal larga",
};

async function consultar<T extends pg.QueryResultRow>(
  sql: string,
  valores: unknown[],
): Promise<T[]> {
  const cliente = new pg.Client({ connectionString: inject("urlDueno") });
  await cliente.connect();
  try {
    return (await cliente.query<T>(sql, valores)).rows;
  } finally {
    await cliente.end();
  }
}

describe("darDeAltaCentro", () => {
  it("crea el centro con sus sedes y un admin Dueño que entra y tiene que cambiar la clave", async () => {
    await expect(darDeAltaCentro(inject("urlDueno"), alta)).resolves.toEqual({ creado: true });

    const acceso = crearAcceso(base);
    const ingreso = await acceso.entrar({
      email: "admin@alta.local",
      clave: alta.clave,
      origen: "127.0.0.1",
    });
    if (!ingreso.ok) throw new Error(ingreso.error.mensaje);
    expect(ingreso.valor).toMatchObject({
      debeCambiarClave: true,
      centros: [{ nombre: "Centro del alta" }],
    });
    const sedes = await consultar<{ nombre: string; es_central: boolean }>(
      `select s.nombre, s.es_central from sedes s join centros c on c.id = s.centro_id
       where c.nombre = $1 order by s.nombre`,
      [alta.centro],
    );
    expect(sedes).toEqual([
      { nombre: "Almafuerte", es_central: false },
      { nombre: "Río Tercero", es_central: true },
    ]);
  });

  it("el admin tiene el Dueño en todas las sedes, y el centro las cinco plantillas", async () => {
    const roles = await consultar<{ plantilla: string }>(
      `select r.plantilla from roles r join centros c on c.id = r.centro_id
       where c.nombre = $1 order by r.plantilla`,
      [alta.centro],
    );
    expect(roles.map((r) => r.plantilla)).toEqual([
      "contadora",
      "dueno",
      "encargado",
      "profesor",
      "recepcion",
    ]);
    const asignaciones = await consultar<{ plantilla: string; sedes: string }>(
      `select r.plantilla, count(*)::text as sedes
       from asignaciones a join roles r on r.id = a.rol_id join centros c on c.id = a.centro_id
       where c.nombre = $1 group by r.plantilla`,
      [alta.centro],
    );
    expect(asignaciones).toEqual([{ plantilla: "dueno", sedes: "2" }]);
  });

  it("si el email ya tiene cuenta no crea nada", async () => {
    const antes = await consultar<{ n: string }>("select count(*)::text as n from centros", []);
    await expect(
      darDeAltaCentro(inject("urlDueno"), { ...alta, centro: "Otro centro" }),
    ).resolves.toEqual({ creado: false });
    expect(await consultar("select count(*)::text as n from centros", [])).toEqual(antes);
  });

  it.each([
    ["sin sedes", { sedes: [] }],
    ["sedes repetidas", { sedes: ["Norte", "norte"] }],
    ["centro sin nombre", { centro: "  " }],
    ["email inválido", { admin: { email: "sin-arroba", nombre: "X" } }],
    ["clave corta", { clave: "corta" }],
  ])("rechaza el alta %s sin tocar la base", async (_caso, cambio) => {
    await expect(
      darDeAltaCentro(inject("urlDueno"), {
        ...alta,
        admin: { email: "otro@alta.local", nombre: "Otro" },
        ...cambio,
      }),
    ).rejects.toThrow();
  });
});
