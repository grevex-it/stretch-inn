// Las tareas del sistema quedan aisladas por centro y sede como cualquier actor, y nunca tocan
// los datos de la plataforma (ver docs/decisiones/0026).
// Trae la declaración de inject("urlDueno"/"urlApp") del Postgres de prueba.
import type {} from "@app/db/pruebas";
import {
  crearRegistroDeTareas,
  declararTareaDeSistema,
  id,
  type ContextoCentro,
  type SedeId,
} from "@app/nucleo";
import { sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { crearBase, enContexto, enContextoDeSistema, type Base } from "../src/index.ts";

const urlDueno = inject("urlDueno");
const urlApp = inject("urlApp");

const CENTRO_A = id<"Centro">("00000000-0000-4000-a000-0000000000aa");
const CENTRO_B = id<"Centro">("00000000-0000-4000-a000-0000000000bb");
const SEDE_A1 = id<"Sede">("00000000-0000-4000-b000-000000000aa1");
const SEDE_A2 = id<"Sede">("00000000-0000-4000-b000-000000000aa2");
const SEDE_B1 = id<"Sede">("00000000-0000-4000-b000-000000000bb1");

const TAREA = declararTareaDeSistema(crearRegistroDeTareas(["abonos.ver"]), {
  nombre: "abonos.avisar-ultima-clase",
  permisos: ["abonos.ver"],
});

async function comoDueno(consulta: string, valores: unknown[] = []): Promise<void> {
  const cliente = new pg.Client({ connectionString: urlDueno });
  await cliente.connect();
  await cliente.query(consulta, valores);
  await cliente.end();
}

let base: Base;

beforeAll(async () => {
  // La crea el dueño después de las migraciones: prueba que las tablas nuevas también le llegan.
  await comoDueno(`
    create table prueba_sistema (id int primary key, centro_id uuid not null, sede_id uuid not null);
    alter table prueba_sistema enable row level security;
    alter table prueba_sistema force row level security;
    create policy aislamiento on prueba_sistema
      using (centro_id = (select app_centro_actual())
             and sede_id = any ((select app_sedes_visibles())::uuid[]))
      with check (centro_id = (select app_centro_actual())
                  and sede_id = any ((select app_sedes_visibles())::uuid[]));`);
  await comoDueno("insert into prueba_sistema values (1, $1, $2), (2, $1, $3), (3, $4, $5)", [
    CENTRO_A,
    SEDE_A1,
    SEDE_A2,
    CENTRO_B,
    SEDE_B1,
  ]);
  // Una sola conexión: así se ve si el rol o el contexto quedan pegados a la conexión del pool.
  base = crearBase(urlApp, { maximoConexiones: 1 });
});

afterAll(async () => {
  await base.cerrar();
  await comoDueno("drop table prueba_sistema");
});

function idsVisibles(centro: typeof CENTRO_A, sedes: SedeId[]): Promise<number[]> {
  return enContextoDeSistema(base, TAREA, centro, sedes, async (tx) => {
    const filas = await tx.execute<{ id: number }>(sql`select id from prueba_sistema order by id`);
    return filas.rows.map((fila) => fila.id);
  });
}

/** El mensaje de Postgres: Drizzle lo envuelve en `cause`. */
function mensajeDePostgres(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error ? error.cause.message : error.message;
}

/** Corre la consulta como sistema y devuelve el error de Postgres, o null si anduvo. */
function errorComoSistema(consulta: ReturnType<typeof sql>): Promise<string | null> {
  return enContextoDeSistema(base, TAREA, CENTRO_A, [SEDE_A1], (tx) => tx.execute(consulta)).then(
    () => null,
    mensajeDePostgres,
  );
}

describe("enContextoDeSistema: aislamiento", () => {
  it("corre con el rol app_sistema, el centro y solo las sedes que recibe", async () => {
    const fijado = await enContextoDeSistema(base, TAREA, CENTRO_A, [SEDE_A1], async (tx) => {
      const filas = await tx.execute<{ rol: string; centro: string; sedes: string[] }>(
        sql`select current_user as rol, app_centro_actual() as centro,
                   app_sedes_visibles() as sedes`,
      );
      return filas.rows[0];
    });
    expect(fijado).toEqual({ rol: "app_sistema", centro: CENTRO_A, sedes: [SEDE_A1] });
  });

  it("no ve otro centro ni las sedes de su centro que no recibió", async () => {
    expect(await idsVisibles(CENTRO_A, [SEDE_A1])).toEqual([1]);
    expect(await idsVisibles(CENTRO_A, [SEDE_A1, SEDE_A2])).toEqual([1, 2]);
    expect(await idsVisibles(CENTRO_B, [SEDE_B1])).toEqual([3]);
  });

  it("aunque reciba la sede de otro centro, no la ve", async () => {
    expect(await idsVisibles(CENTRO_A, [SEDE_B1])).toEqual([]);
  });

  it("sin sedes no ve nada, ni siquiera de su centro", async () => {
    expect(await idsVisibles(CENTRO_A, [])).toEqual([]);
  });

  it("no puede escribir en otro centro", async () => {
    expect(
      await errorComoSistema(sql`insert into prueba_sistema values (9, ${CENTRO_B}, ${SEDE_B1})`),
    ).toMatch(/row-level security/);
  });

  it("no deja el rol ni el contexto pegados a la conexión cuando termina", async () => {
    await idsVisibles(CENTRO_A, [SEDE_A1]);
    const filas = await base.db.execute<{ rol: string; centro: string | null }>(
      sql`select current_user as rol, app_centro_actual() as centro`,
    );
    expect(filas.rows[0]).toEqual({ rol: "app_usuario", centro: null });
  });
});

describe("enContextoDeSistema: nunca sobre la plataforma", () => {
  it("no tiene acceso a ninguna tabla del esquema plataforma, ni a las que se sumen", async () => {
    const tablas = await base.db.execute<{ tabla: string }>(
      sql`select tablename as tabla from pg_tables where schemaname = 'plataforma' order by 1`,
    );
    expect(tablas.rows.map((fila) => fila.tabla)).toEqual(
      expect.arrayContaining(["cuentas", "sesiones"]),
    );
    for (const { tabla } of tablas.rows) {
      const error = await errorComoSistema(sql.raw(`select * from plataforma.${tabla} limit 1`));
      expect(error, tabla).toMatch(/permission denied for schema plataforma/);
    }
  });

  it("no puede crear ni cambiar sesiones", async () => {
    expect(
      await errorComoSistema(sql`insert into plataforma.sesiones (hash_token) values ('x')`),
    ).toMatch(/permission denied/);
    expect(await errorComoSistema(sql`update plataforma.sesiones set revocada_en = now()`)).toMatch(
      /permission denied/,
    );
  });

  it("no puede usar las funciones de cuentas y sesiones del login", async () => {
    const consultas = [
      sql`select * from identidad_cuenta_por_email('alguien@ejemplo.com')`,
      sql`select * from identidad_sesion_por_token('x')`,
      sql`select * from identidad_centros_de(gen_random_uuid())`,
    ];
    for (const consulta of consultas) {
      expect(await errorComoSistema(consulta)).toMatch(/permission denied for function/);
    }
  });

  it("no puede ejecutar ninguna función security definer", async () => {
    const filas = await base.db.execute<{ funcion: string }>(
      sql`select p.oid::regprocedure::text as funcion
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where p.prosecdef and n.nspname in ('public', 'plataforma')
            and has_function_privilege('app_sistema', p.oid, 'execute')`,
    );
    expect(filas.rows).toEqual([]);
  });

  it("una persona sí llega a las sesiones: el bloqueo es del sistema, no de la conexión", async () => {
    const persona: ContextoCentro = {
      centroId: CENTRO_A,
      actor: { tipo: "usuario", usuarioId: id<"Usuario">("usuario-1") },
      permisosPorSede: new Map([[SEDE_A1, new Set(["abonos.ver" as const])]]),
    };
    await expect(
      enContexto(base, persona, (tx) => tx.execute(sql`select 1 from plataforma.sesiones limit 1`)),
    ).resolves.toBeDefined();
  });
});
