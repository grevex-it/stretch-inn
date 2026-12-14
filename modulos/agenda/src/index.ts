// API pública del módulo agenda. Lo único que pueden importar los demás.
export { crearAgenda, type OpcionesAgenda } from "./modulo.ts";
export type {
  Agenda,
  Clase,
  EdicionDeClase,
  ErrorDeAgenda,
  FechaDeClase,
  Inscripto,
  NuevaClase,
} from "./aplicacion/puertos.ts";
export { PERMISOS_AGENDA } from "./dominio/permisos.ts";
export {
  estabanInscriptos,
  inscriptosEnFecha,
  obtenerFecha,
  type FechaParaOtros,
} from "./infraestructura/para-otros.ts";
export { dictadasPorDia } from "./infraestructura/dictadas-por-dia.ts";
export { fechasEnPeriodo, type FechaEnPeriodo } from "./infraestructura/fechas-en-periodo.ts";
export { contarInscriptosPorFecha, cuposEnPeriodo } from "./infraestructura/cupos-en-periodo.ts";
export type { DictadasDelDia } from "./aplicacion/dictadas-tipos.ts";
export { inscriptosDelDia, type FechaConInscriptos } from "./infraestructura/inscriptos-del-dia.ts";
export { liberarLugares } from "./infraestructura/liberar-lugares.ts";
export {
  fechasDeAlumno,
  fechasDeAlumnos,
  type FechaDeAlumno,
  type PedidoDeFechas,
} from "./infraestructura/fechas-de-alumno.ts";
export { rutasDeAgenda } from "./http/rutas.ts";
