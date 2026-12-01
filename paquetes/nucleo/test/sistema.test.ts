// El actor de sistema: las tareas del worker operan dentro de un centro con permisos declarados
// (ver docs/decisiones/0026).
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  autoria,
  autorParaElCentro,
  contextoDeSistema,
  crearRegistroDeTareas,
  declararTareaDeSistema,
  id,
  puede,
  sedesVisibles,
  type ActorCualquiera,
  type ContextoCentro,
  type ContextoDeSistema,
  type TareaDeSistema,
} from "../src/index.ts";

const centro = id<"Centro">("centro-1");
const norte = id<"Sede">("sede-norte");
const sur = id<"Sede">("sede-sur");
const CATALOGO = ["abonos.ver", "abonos.vender", "caja.ver", "caja.cobrar"] as const;

function avisarUltimaClase(): TareaDeSistema {
  return declararTareaDeSistema(crearRegistroDeTareas(CATALOGO), {
    nombre: "abonos.avisar-ultima-clase",
    permisos: ["abonos.ver"],
  });
}

describe("declararTareaDeSistema", () => {
  it("devuelve la tarea con su nombre y sus permisos declarados", () => {
    const tarea = avisarUltimaClase();
    expect(tarea.nombre).toBe("abonos.avisar-ultima-clase");
    expect(tarea.permisos).toEqual(["abonos.ver"]);
  });

  it("falla si la tarea declara un permiso que no está en el catálogo", () => {
    const registro = crearRegistroDeTareas(CATALOGO);
    expect(() =>
      declararTareaDeSistema(registro, {
        nombre: "abonos.avisar-ultima-clase",
        permisos: ["abonos.ver", "usuarios.gestionar"],
      }),
    ).toThrow(/"usuarios\.gestionar", que no está en el catálogo/);
  });

  it("falla si dos tareas usan el mismo nombre", () => {
    const registro = crearRegistroDeTareas(CATALOGO);
    declararTareaDeSistema(registro, { nombre: "abonos.avisar-ultima-clase", permisos: [] });
    expect(() =>
      declararTareaDeSistema(registro, {
        nombre: "abonos.avisar-ultima-clase",
        permisos: ["caja.ver"],
      }),
    ).toThrow(/"abonos\.avisar-ultima-clase" ya está declarada/);
  });

  it("falla si el nombre no tiene la forma modulo.tarea", () => {
    expect(() =>
      declararTareaDeSistema(crearRegistroDeTareas(CATALOGO), { nombre: "", permisos: [] }),
    ).toThrow(/forma modulo\.tarea/);
  });
});

describe("contextoDeSistema", () => {
  it("tiene solo los permisos declarados y solo en las sedes que recibe", () => {
    const ctx = contextoDeSistema(avisarUltimaClase(), centro, [norte]);
    expect(ctx.centroId).toBe(centro);
    expect(ctx.actor).toEqual({ tipo: "sistema", tarea: "abonos.avisar-ultima-clase" });
    expect(puede(ctx, "abonos.ver", norte)).toBe(true);
    expect(puede(ctx, "abonos.vender", norte)).toBe(false);
    expect(puede(ctx, "abonos.ver", sur)).toBe(false);
    expect(sedesVisibles(ctx)).toEqual([norte]);
  });

  it("sin sedes no ve ninguna", () => {
    expect(sedesVisibles(contextoDeSistema(avisarUltimaClase(), centro, []))).toEqual([]);
  });

  it("una tarea sin permisos no ve ninguna sede, aunque las reciba", () => {
    const tarea = declararTareaDeSistema(crearRegistroDeTareas(CATALOGO), {
      nombre: "caja.nada",
      permisos: [],
    });
    expect(sedesVisibles(contextoDeSistema(tarea, centro, [norte, sur]))).toEqual([]);
  });

  it("no se puede pasar donde se pide el contexto de una persona", () => {
    expectTypeOf<ContextoDeSistema>().not.toExtend<ContextoCentro>();
    expectTypeOf<ContextoCentro>().toExtend<ContextoCentro<ActorCualquiera>>();
    expectTypeOf<ContextoDeSistema>().toExtend<ContextoCentro<ActorCualquiera>>();
  });
});

describe("autoria", () => {
  it("guarda quién fue: usuario, operador de soporte o la tarea del sistema", () => {
    expect(autoria({ tipo: "usuario", usuarioId: id<"Usuario">("u-1") })).toEqual({
      tipo: "usuario",
      id: "u-1",
    });
    expect(autoria({ tipo: "soporte", operadorId: id<"Operador">("o-1") })).toEqual({
      tipo: "soporte",
      id: "o-1",
    });
    expect(autoria({ tipo: "sistema", tarea: "abonos.avisar-ultima-clase" })).toEqual({
      tipo: "sistema",
      id: "abonos.avisar-ultima-clase",
    });
  });

  it("el centro ve «sistema» tanto en las tareas como en lo que hizo soporte (0008)", () => {
    expect(autorParaElCentro({ tipo: "usuario", usuarioId: id<"Usuario">("u-1") })).toEqual({
      tipo: "usuario",
      usuarioId: "u-1",
    });
    expect(autorParaElCentro({ tipo: "soporte", operadorId: id<"Operador">("o-1") })).toEqual({
      tipo: "sistema",
    });
    expect(autorParaElCentro({ tipo: "sistema", tarea: "abonos.avisar-ultima-clase" })).toEqual({
      tipo: "sistema",
    });
  });
});
