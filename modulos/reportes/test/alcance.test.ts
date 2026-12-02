import { describe, expect, it } from "vitest";
import { id, type ContextoCentro, type Permiso } from "@app/nucleo";
import { alcance } from "../src/datos/alcance.ts";

const quien: ContextoCentro = {
  centroId: id<"Centro">("centro"),
  actor: { tipo: "usuario", usuarioId: id<"Usuario">("u") },
  permisosPorSede: new Map([
    [id<"Sede">("a"), new Set<Permiso>(["reportes.ver", "personas.ver", "caja.ver", "gastos.ver"])],
    [
      id<"Sede">("b"),
      new Set<Permiso>(["reportes.ver", "personas.ver", "asistencia.ver", "agenda.ver"]),
    ],
  ]),
};
describe("alcance del tablero", () => {
  it("filtra cada sección por sede y no revela alumnos de todo el centro a un acceso parcial", () => {
    expect(alcance(quien, ["a", "b"], ["a", "b", "c"])).toEqual({
      caja: ["a"],
      gastos: ["a"],
      cuotas: [],
      asistencia: ["b"],
      alumnos: false,
    });
  });
  it("autoriza alumnos solo con personas.ver en todas las sedes del centro", () => {
    expect(alcance(quien, ["a"], ["a", "b"]).alumnos).toBe(true);
    expect(alcance(quien, ["a"], []).alumnos).toBe(false);
  });
  it("ignora sedes ajenas o sin permiso de entrada y elimina duplicados", () => {
    expect(alcance(quien, ["a", "a", "c"], ["a", "b"]).caja).toEqual(["a"]);
  });
});
