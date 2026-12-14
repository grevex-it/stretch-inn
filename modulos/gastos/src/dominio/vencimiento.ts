// Las reglas de un vencimiento (0028): lo que la sede tiene que pagar (alquiler, agua…) y cuándo.
// Puro: sin base. Montos en pesos enteros (0009).
import { falla, ok, pesos, type Dinero, type Resultado } from "@app/nucleo";
import { CATEGORIAS, type Categoria } from "./gasto.ts";

export type ErrorDeVencimiento =
  "concepto-vacio" | "concepto-largo" | "monto-invalido" | "fecha-invalida" | "categoria-invalida";

export interface DatosDeVencimiento {
  concepto: string;
  monto: number;
  /** AAAA-MM-DD: el día en que vence, en la zona del centro. */
  venceEl: string;
  categoria: string;
}

export interface VencimientoLimpio extends DatosDeVencimiento {
  monto: Dinero;
  categoria: Categoria;
}

const MONTO_MAXIMO = 100_000_000;
const CONCEPTO_MAXIMO = 100;

function diaValido(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  return new Date(`${fecha}T00:00:00Z`).toISOString().startsWith(fecha);
}

/** El vencimiento limpio, o la primera regla que no cumple. */
export function limpiarVencimiento(
  datos: DatosDeVencimiento,
): Resultado<VencimientoLimpio, ErrorDeVencimiento> {
  const concepto = datos.concepto.trim();
  if (concepto === "") return falla("concepto-vacio", "Escribí qué hay que pagar.");
  if (concepto.length > CONCEPTO_MAXIMO) {
    return falla("concepto-largo", "El concepto es muy largo: hasta 100 caracteres.");
  }
  const { monto, venceEl, categoria } = datos;
  if (!Number.isInteger(monto) || monto < 1 || monto > MONTO_MAXIMO) {
    return falla("monto-invalido", "El monto va en pesos enteros, mayor que cero.");
  }
  if (!diaValido(venceEl)) return falla("fecha-invalida", "Revisá el día en que vence.");
  if (!(CATEGORIAS as readonly string[]).includes(categoria)) {
    return falla("categoria-invalida", "Elegí la categoría.");
  }
  return ok({ concepto, monto: pesos(monto), venceEl, categoria: categoria as Categoria });
}
