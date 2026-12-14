// Tipos de los alumnos que usan los datos, la ficha y las rutas del módulo.

export interface DatosDeAlumno {
  nombre: string;
  apellido: string;
  /** El celular. Sin él, el alumno queda pendiente de completar (0022). */
  telefono: string | null;
  documento: string | null;
  email: string | null;
  /** AAAA-MM-DD. */
  fechaNacimiento: string | null;
  notas: string;
  /** Sin él, el alta toma el siguiente del centro y la edición conserva el que tenía. */
  numeroDeSocio?: number | null | undefined;
  /** AAAA-MM-DD: la «primera clase» (0019). Sin él, la edición conserva la que tenía. */
  fechaDeInicio?: string | null | undefined;
  /** Su profe asignado: un usuario activo del equipo (0022). Sin él, la edición lo conserva. */
  profeId?: string | null | undefined;
  /** El contacto de emergencia (0019), con el vínculo en el nombre. Sin él, la edición lo conserva. */
  emergenciaNombre?: string | null | undefined;
  emergenciaTelefono?: string | null | undefined;
  /** Si el centro tiene la ficha médica firmada, en papel. Sin él, la edición lo conserva. */
  fichaMedicaFirmada?: boolean | undefined;
}

type Conservables =
  | "numeroDeSocio"
  | "fechaDeInicio"
  | "profeId"
  | "emergenciaNombre"
  | "emergenciaTelefono"
  | "fichaMedicaFirmada";

export interface Alumno extends Omit<DatosDeAlumno, Conservables> {
  id: string;
  numeroDeSocio: number;
  fechaDeInicio: string | null;
  profeId: string | null;
  emergenciaNombre: string | null;
  emergenciaTelefono: string | null;
  fichaMedicaFirmada: boolean;
  activo: boolean;
  /** Cuándo se dio de baja; null si está activo. */
  bajaEn: Date | null;
  /** Le falta el celular: no recibe mensajes automáticos hasta que lo tenga (0022). */
  pendienteDeCompletar: boolean;
  version: number;
}

export interface BusquedaDeAlumnos {
  pagina: number;
  porPagina: number;
  /** Por nombre, apellido, documento o teléfono. */
  buscar?: string;
  /** Con las bajas incluidas. */
  conBajas?: boolean;
  /** Solo los que no tienen celular o ficha médica firmada (0028). */
  incompletos?: boolean;
  /** Solo los que cumplen años ese día, «MM-DD» (Hoy, 0028). */
  cumplen?: string;
}

export interface PaginaDeAlumnos {
  pagina: number;
  porPagina: number;
  total: number;
  elementos: Alumno[];
}

export type ErrorDeAlumno =
  | "nombre-vacio"
  | "telefono-invalido"
  | "fecha-invalida"
  | "socio-invalido"
  | "documento-repetido"
  | "socio-repetido"
  | "alumno-inexistente"
  | "cambio-concurrente"
  | "salud-muy-larga"
  | "profe-invalido";
