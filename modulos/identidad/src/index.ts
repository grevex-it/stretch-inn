// API pública del módulo identidad. Lo único que pueden importar los demás.
export type { NuevaAsignacion, NuevoAjuste } from "./aplicacion/puertos.ts";
export {
  crearCatalogo,
  PERMISOS_IDENTIDAD,
  type Catalogo,
  type PermisoDeclarado,
  type SeccionDePermisos,
} from "./dominio/catalogo.ts";
export { plantillasDelSistema, type Plantilla } from "./dominio/plantillas.ts";
export {
  faltantesEnAlgunaSede,
  faltantesParaOtorgar,
  permisosEfectivos,
  tieneAccesoTotal,
  tieneMenosPermisos,
  type Ajuste,
  type Asignacion,
  type PermisosPorSede,
} from "./dominio/permisos.ts";
export { cargarPermisos } from "./modulo.ts";
export type { Roles } from "./aplicacion/puertos-roles.ts";
export { crearRoles } from "./modulo-roles.ts";
export { rutasDeRoles } from "./http/rutas-roles.ts";
export { crearAcceso } from "./modulo-acceso.ts";
export type { Acceso, SesionResuelta } from "./aplicacion/puertos-acceso.ts";
export { rutasDeSesion } from "./http/rutas-sesion.ts";
export { crearEquipo } from "./modulo-equipo.ts";
export { rutasDeEquipo } from "./http/rutas-equipo.ts";
export type { Equipo, ErrorDeEquipo } from "./aplicacion/puertos-equipo.ts";
/** Para cargar cuentas fuera de la app (datos de prueba locales, alta desde soporte). */
export { hashearClave } from "./infraestructura/claves.ts";
export {
  listarUsuariosActivos,
  obtenerUsuarios,
  type UsuarioDelCentro,
} from "./infraestructura/para-otros.ts";

export { sedesDelCentro } from "./infraestructura/sedes-del-centro.ts";
