// API pública del módulo abonos. Lo único que pueden importar los demás.
export { crearAbonos, type OpcionesAbonos } from "./modulo.ts";
export type { Abonos, Cuota, ErrorDeAbonos, NuevoPlan, Plan } from "./aplicacion/puertos.ts";
export { EVENTO_ABONO_RENOVADO, type AbonoRenovado } from "./dominio/eventos.ts";
export { PERMISOS_ABONOS } from "./dominio/permisos.ts";
export { rutasDeAbonos } from "./http/rutas.ts";
export {
  abonoVigente,
  obtenerCuota,
  registrarPago,
  revertirPago,
} from "./infraestructura/para-otros.ts";
export { cuotasEnPeriodo, type CuotasDeSede } from "./infraestructura/en-periodo.ts";
