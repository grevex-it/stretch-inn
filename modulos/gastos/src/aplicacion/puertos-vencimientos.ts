// Los tipos de Para pagar (0028): lo que la sede tiene que pagar y cuándo vence.
import type { Dinero } from "@app/nucleo";
import type { Categoria } from "../dominio/gasto.ts";

/** Un vencimiento pendiente de la sede. Pagarlo carga un gasto. */
export interface Vencimiento {
  id: string;
  sedeId: string;
  concepto: string;
  monto: Dinero;
  /** AAAA-MM-DD, en la zona del centro. */
  venceEl: string;
  categoria: Categoria;
  /** El anterior del mismo concepto en la sede (sin importar mayúsculas), para comparar. */
  anterior: { monto: Dinero; venceEl: string } | null;
}

export interface PedidoDeVencimiento {
  sedeId: string;
  concepto: string;
  monto: number;
  venceEl: string;
  categoria: string;
}

export interface PagoDeVencimiento {
  id: string;
  /** AAAA-MM-DD: el día del pago, el del gasto. */
  fecha: string;
  medio: string;
  claveIdempotencia: string;
}
