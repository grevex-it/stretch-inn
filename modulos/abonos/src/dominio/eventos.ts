// Los eventos que emiten los abonos (0003). Viajan por la cola como JSON.
import type { Dinero } from "@app/nucleo";

export const EVENTO_ABONO_RENOVADO = "abonos.abono-renovado";

/**
 * El sistema renovó el abono de un alumno (0029): la cuota nueva queda impaga. De acá sale el
 * aviso de pago cuando exista mensajería (0021). Una sola vez por cuota nueva.
 */
export interface AbonoRenovado {
  centroId: string;
  sedeId: string;
  alumnoId: string;
  cuotaId: string;
  cuotaAnteriorId: string;
  monto: Dinero;
  /** AAAA-MM-DD en la zona del centro. */
  desde: string;
  clases: number;
}
