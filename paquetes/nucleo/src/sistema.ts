// El actor de sistema: las tareas programadas del worker operan dentro de un centro, con los
// permisos que declararon y en las sedes que reciben. Ver docs/decisiones/0026.
import type {
  ActorCualquiera,
  ActorSistema,
  CentroId,
  ContextoCentro,
  Permiso,
  SedeId,
  UsuarioId,
} from "./contexto.ts";

export type ContextoDeSistema = ContextoCentro<ActorSistema>;

declare const marcaTarea: unique symbol;

/** Solo la arma `declararTareaDeSistema`: un contexto de sistema nunca se arma a mano. */
export interface TareaDeSistema {
  readonly nombre: string;
  readonly permisos: readonly Permiso[];
  readonly [marcaTarea]: true;
}

/** Las tareas declaradas contra el catálogo de permisos. Se crea una sola vez, al arrancar. */
export interface RegistroDeTareas {
  readonly catalogo: ReadonlySet<Permiso>;
  readonly nombres: Set<string>;
}

export function crearRegistroDeTareas(catalogo: readonly Permiso[]): RegistroDeTareas {
  return { catalogo: new Set(catalogo), nombres: new Set() };
}

const FORMA = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;

/** Falla al arrancar si el nombre es inválido o repetido, o si un permiso no existe. */
export function declararTareaDeSistema(
  registro: RegistroDeTareas,
  { nombre, permisos }: { nombre: string; permisos: readonly Permiso[] },
): TareaDeSistema {
  if (!FORMA.test(nombre)) {
    throw new Error(`La tarea "${nombre}" no tiene la forma modulo.tarea en minúsculas.`);
  }
  if (registro.nombres.has(nombre)) {
    throw new Error(`La tarea "${nombre}" ya está declarada: cada tarea tiene un nombre propio.`);
  }
  const ajeno = permisos.find((permiso) => !registro.catalogo.has(permiso));
  if (ajeno !== undefined) {
    throw new Error(
      `La tarea "${nombre}" declara un permiso, "${ajeno}", que no está en el catálogo.`,
    );
  }
  registro.nombres.add(nombre);
  return { nombre, permisos: [...permisos] } as unknown as TareaDeSistema;
}

/** El contexto de una tarea: sus permisos declarados, solo en las sedes que recibe. */
export function contextoDeSistema(
  tarea: TareaDeSistema,
  centroId: CentroId,
  sedes: readonly SedeId[],
): ContextoDeSistema {
  const permisos = new Set(tarea.permisos);
  return {
    centroId,
    actor: { tipo: "sistema", tarea: tarea.nombre },
    permisosPorSede: new Map(sedes.map((sede) => [sede, permisos])),
  };
}

/** Quién hizo algo, tal como se guarda. */
export interface Autoria {
  readonly tipo: ActorCualquiera["tipo"];
  readonly id: string;
}

export function autoria(actor: ActorCualquiera): Autoria {
  switch (actor.tipo) {
    case "usuario":
      return { tipo: "usuario", id: actor.usuarioId };
    case "soporte":
      return { tipo: "soporte", id: actor.operadorId };
    case "sistema":
      return { tipo: "sistema", id: actor.tarea };
  }
}

/** Lo que ve el centro: soporte y las tareas figuran como «sistema» (0008, 0026). */
export type AutorParaElCentro =
  { readonly tipo: "usuario"; readonly usuarioId: UsuarioId } | { readonly tipo: "sistema" };

export function autorParaElCentro(actor: ActorCualquiera): AutorParaElCentro {
  return actor.tipo === "usuario"
    ? { tipo: "usuario", usuarioId: actor.usuarioId }
    : { tipo: "sistema" };
}
