// Lo que la agenda necesita de afuera (ver docs/decisiones/0003): la base y el reloj.
import type { ContextoCentro, Resultado } from "@app/nucleo";
import type { Transaccion } from "@app/plataforma";
import type { DatosDeClase, ErrorDeClase } from "../dominio/clase.ts";
import type { ErrorDeCamas } from "../dominio/camas.ts";
import type { ClasesDictadas } from "./dictadas-tipos.ts";
import type { RepositorioDeCamas, RepositorioDeProfes } from "./puertos-de-sede.ts";
import type { ErrorDeInscripcion } from "../dominio/inscripcion.ts";

export interface Pagina {
  pagina: number;
  porPagina: number;
}

export interface PaginaDe<T> extends Pagina {
  elementos: T[];
  total: number;
}

export interface Clase extends DatosDeClase {
  id: string;
  sedeId: string;
  /** El profe (un usuario del equipo, 0022), o null. */
  profeId: string | null;
  activa: boolean;
  /** Inscripciones vigentes: nunca más que el cupo. */
  inscriptos: number;
  version: number;
}

/** Una fecha concreta, con lo que hace falta para mostrarla en la grilla. */
export interface FechaDeClase {
  id: string;
  claseId: string;
  nombre: string;
  cupo: number;
  /** Los inscriptos fijos de la clase. */
  inscriptos: number;
  /** La fecha local del centro, AAAA-MM-DD. */
  fecha: string;
  empiezaEn: Date;
  terminaEn: Date;
  cancelada: boolean;
  /** Quién la da: el reemplazo de la fecha, o el profe de la clase. */
  profeId: string | null;
}

/** La fecha con el nombre de quien la da (null sin profe), para mostrarla. */
export type FechaConProfe = FechaDeClase & { profe: string | null };

/** Corre dentro de enContexto: RLS limita al centro y a las sedes visibles. */
export interface RepositorioAgenda extends RepositorioDeProfes, RepositorioDeCamas {
  zonaHoraria(): Promise<string>;
  clases(filtro: Pagina & { sedeIds: readonly string[] }): Promise<PaginaDe<Clase>>;
  /** Con `bloquear`, la fila queda tomada hasta el fin de la transacción (`for update`). */
  clase(id: string, bloquear?: boolean): Promise<(Clase & { creadaEn: Date }) | undefined>;
  clasesActivasDeSede(sedeId: string): Promise<(Clase & { creadaEn: Date })[]>;
  /** `creadaEn` es el «ahora» de la agenda, no el reloj de la base: sus fechas cuentan desde ahí. */
  crearClase(
    sedeId: string,
    datos: DatosDeClase,
    profeId: string | null,
    creadaEn: Date,
  ): Promise<{ id: string }>;
  /** La versión nueva, o undefined si la clase cambió en el medio. Sin profe, lo conserva. */
  actualizarClase(
    id: string,
    version: number,
    datos: DatosDeClase,
    profeId?: string | null,
  ): Promise<number | undefined>;
  fijarActiva(id: string, activa: boolean): Promise<void>;
  /** Las que falten; las que ya están no se tocan (sin efecto doble). */
  guardarFechas(
    fechas: readonly {
      claseId: string;
      sedeId: string;
      fecha: string;
      empiezaEn: Date;
      terminaEn: Date;
    }[],
  ): Promise<void>;
  fechas(
    filtro: Pagina & { sedeId: string; desde: string; hasta: string },
  ): Promise<PaginaDe<FechaDeClase>>;
  fechasFuturas(claseId: string, ahora: Date): Promise<{ id: string; fecha: string }[]>;
  moverFechas(cambios: readonly { id: string; empiezaEn: Date; terminaEn: Date }[]): Promise<void>;
  borrarFechas(ids: readonly string[]): Promise<void>;
  fecha(id: string): Promise<{ sedeId: string; empiezaEn: Date } | undefined>;
  fijarCancelada(id: string, cancelada: boolean): Promise<void>;
  /**
   * La fecha futura no cancelada de esas clases con más lugares ocupados de más por
   * recuperaciones, con las fechas tomadas; undefined si no hay ninguna (o la agenda no tiene el
   * puerto).
   */
  masOcupadaFutura(
    claseIds: readonly string[],
    ahora: Date,
  ): Promise<{ claseId: string; fecha: string; deMas: number } | undefined>;
}

/**
 * Cuántos lugares ocupan de más las recuperaciones en cada fecha (hasta 100), con las fechas
 * tomadas hasta el fin de la transacción. Es de asistencia: lo conecta la API.
 */
export type OcupadasDeMas = (
  tx: Transaccion,
  pedido: { ocurrenciaIds: readonly string[] },
) => Promise<Map<string, number>>;

export type ErrorDeAgenda =
  | ErrorDeClase
  | ErrorDeCamas
  | ErrorDeInscripcion
  | "ya-inscripto"
  | "inscripcion-inexistente"
  | "sin-permiso"
  | "clase-inexistente"
  | "fecha-inexistente"
  | "fecha-pasada"
  | "cambio-concurrente"
  | "profe-invalido"
  | "periodo-invalido";

/** Sin `profeId`, la clase toma el profe fijo de la sede; con null, queda sin profe. */
export type NuevaClase = DatosDeClase & { sedeId: string; profeId?: string | null | undefined };
/** Sin `profeId`, conserva el que tenía. */
export type EdicionDeClase = DatosDeClase & {
  id: string;
  version: number;
  profeId?: string | null | undefined;
};

/** Lo que exporta el módulo: cada operación corre en su transacción con el contexto. */
export interface Agenda {
  clases(
    quien: ContextoCentro,
    filtro: Pagina & { sedeId?: string },
  ): Promise<Resultado<PaginaDe<Clase>, ErrorDeAgenda>>;
  crearClase(
    quien: ContextoCentro,
    clase: NuevaClase,
  ): Promise<Resultado<{ id: string }, ErrorDeAgenda>>;
  editarClase(
    quien: ContextoCentro,
    clase: EdicionDeClase,
  ): Promise<Resultado<{ version: number }, ErrorDeAgenda>>;
  fijarActiva(
    quien: ContextoCentro,
    cambio: { id: string; activa: boolean },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  semana(
    quien: ContextoCentro,
    filtro: Pagina & { sedeId: string; desde: string },
  ): Promise<Resultado<PaginaDe<FechaConProfe>, ErrorDeAgenda>>;
  fijarCancelada(
    quien: ContextoCentro,
    cambio: { id: string; cancelada: boolean },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  inscribir(
    quien: ContextoCentro,
    inscripcion: { claseId: string; alumnoId: string },
  ): Promise<Resultado<{ id: string }, ErrorDeAgenda>>;
  darDeBajaInscripcion(
    quien: ContextoCentro,
    inscripcion: { id: string },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  /** Los inscriptos vigentes de una clase, por orden de inscripción, con su alumno. */
  inscriptos(
    quien: ContextoCentro,
    filtro: Pagina & { claseId: string },
  ): Promise<Resultado<PaginaDe<Inscripto>, ErrorDeAgenda>>;
  /** Las camas de la sede (el tope del cupo de sus clases), o null si no tiene tope. */
  camas(
    quien: ContextoCentro,
    pedido: { sedeId: string },
  ): Promise<Resultado<number | null, ErrorDeAgenda>>;
  /**
   * Con null, sin tope. Al bajarlas, las clases con más cupo bajan con ellas, salvo que eso deje
   * afuera a un fijo o a una recuperación de una fecha futura.
   */
  fijarCamas(
    quien: ContextoCentro,
    cambio: { sedeId: string; camas: number | null },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  profesElegibles(
    quien: ContextoCentro,
    filtro: Pagina & { sedeId: string },
  ): Promise<Resultado<PaginaDe<{ id: string; nombre: string }>, ErrorDeAgenda>>;
  /** El profe fijo de la sede (0022), o null. */
  profeDeSede(
    quien: ContextoCentro,
    pedido: { sedeId: string },
  ): Promise<Resultado<string | null, ErrorDeAgenda>>;
  /** Con null, la sede queda sin profe fijo. */
  fijarProfeDeSede(
    quien: ContextoCentro,
    cambio: { sedeId: string; profeId: string | null },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  /** Un reemplazo en una fecha; con null, vuelve a ser del profe de la clase. */
  fijarProfeDeFecha(
    quien: ContextoCentro,
    cambio: { id: string; profeId: string | null },
  ): Promise<Resultado<null, ErrorDeAgenda>>;
  /**
   * Las clases dictadas por cada profe en la sede entre dos días (hasta 62): las fechas que ya
   * terminaron y no se cancelaron. Para pagarles por clase (0022).
   */
  clasesDictadas(
    quien: ContextoCentro,
    filtro: { sedeId: string; desde: string; hasta: string },
  ): Promise<Resultado<ClasesDictadas, ErrorDeAgenda>>;
  /** Las inscripciones vigentes del alumno, en las sedes donde se puede ver la agenda. */
  clasesDeAlumno(
    quien: ContextoCentro,
    filtro: Pagina & { alumnoId: string },
  ): Promise<Resultado<PaginaDe<InscripcionDeAlumno>, ErrorDeAgenda>>;
}

/** Una inscripción vigente de una clase, con los datos del alumno que hacen falta en la lista. */
export interface Inscripto {
  /** La inscripción: con este id se da de baja. */
  id: string;
  alumnoId: string;
  nombre: string;
  apellido: string;
  /** null si el alumno no tiene celular cargado (pendiente de completar, 0022). */
  telefono: string | null;
  /** El alumno puede estar de baja en personas aunque siga inscripto. */
  activo: boolean;
  creadaEn: Date;
}

export interface InscripcionDeAlumno {
  /** La inscripción: con este id se da de baja. */
  id: string;
  clase: Clase;
}

/** Corre dentro de enContexto, con la clase ya bloqueada cuando cambia el cupo. */
export interface RepositorioInscripciones {
  /** El alumno del centro (por la API pública de personas), o undefined. */
  alumno(id: string): Promise<{ activo: boolean } | undefined>;
  /** Los alumnos de una página, en una sola consulta (por la API pública de personas). */
  alumnos(
    ids: readonly string[],
  ): Promise<Map<string, Pick<Inscripto, "nombre" | "apellido" | "telefono" | "activo">>>;
  deClase(
    filtro: Pagina & { claseId: string },
  ): Promise<PaginaDe<{ id: string; alumnoId: string; creadaEn: Date }>>;
  /**
   * El id de la inscripción nueva, o undefined si ya tenía una vigente en esa clase. `creadaEn`
   * es el «ahora» de la agenda: desde ahí está vigente.
   */
  inscribir(inscripcion: {
    claseId: string;
    sedeId: string;
    alumnoId: string;
    creadaEn: Date;
  }): Promise<string | undefined>;
  sumarInscriptos(claseId: string, cuantos: 1 | -1): Promise<void>;
  vigente(id: string): Promise<{ claseId: string } | undefined>;
  /** false si ya estaba de baja (otra baja ganó la carrera). */
  darDeBaja(id: string, ahora: Date): Promise<boolean>;
  deAlumno(
    filtro: Pagina & { alumnoId: string; sedeIds: readonly string[] },
  ): Promise<PaginaDe<InscripcionDeAlumno>>;
}
