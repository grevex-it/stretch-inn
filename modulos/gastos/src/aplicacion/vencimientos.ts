// Casos de uso de Para pagar (0028): cargar un vencimiento, ver los pendientes de la sede y
// pagarlo, que carga el gasto (con su clave de idempotencia, regla 7) y lo marca pagado en la misma
// transacción. Cada permiso se controla en la sede del vencimiento (0007).
import { falla, id, ok, puede, type ContextoCentro, type Resultado } from "@app/nucleo";
import { CARGAR, VER } from "../dominio/permisos.ts";
import { limpiarVencimiento } from "../dominio/vencimiento.ts";
import { cargar, registroDe } from "./gastos.ts";
import type { PagoDeVencimiento, PedidoDeVencimiento } from "./puertos-vencimientos.ts";
import type {
  ErrorDeGastos,
  Gastos,
  RepositorioGastos,
  RepositorioVencimientos,
} from "./puertos.ts";

const SIN_PERMISO = falla("sin-permiso", "No tenés permiso para hacer esto en esa sede.");
const PAGADO = falla("vencimiento-pagado", "Ese vencimiento ya está pagado.");

export async function cargarVencimiento(
  repo: RepositorioVencimientos,
  quien: ContextoCentro,
  ahora: Date,
  { sedeId, ...datos }: PedidoDeVencimiento,
): Promise<Resultado<{ id: string }, ErrorDeGastos>> {
  if (!puede(quien, CARGAR, id<"Sede">(sedeId))) return SIN_PERMISO;
  const limpio = limpiarVencimiento(datos);
  if (!limpio.ok) return limpio;
  return ok({ id: await repo.cargar({ ...limpio.valor, sedeId }, registroDe(quien, ahora)) });
}

export async function paraPagar(
  repo: RepositorioVencimientos,
  quien: ContextoCentro,
  filtro: Parameters<Gastos["paraPagar"]>[1],
): ReturnType<Gastos["paraPagar"]> {
  if (!puede(quien, VER, id<"Sede">(filtro.sedeId))) return SIN_PERMISO;
  return ok(await repo.pendientes(filtro));
}

/**
 * Carga el gasto con la categoría y el concepto del vencimiento y lo marca pagado. El mismo pedido
 * repetido (misma clave) devuelve el gasto que ya pagó; otro pago del mismo vencimiento, no.
 */
export async function pagarVencimiento(
  repos: { vencimientos: RepositorioVencimientos; gastos: RepositorioGastos },
  quien: ContextoCentro,
  ahora: Date,
  { id: vencimientoId, fecha, medio, claveIdempotencia }: PagoDeVencimiento,
): Promise<Resultado<{ gastoId: string; repetido: boolean }, ErrorDeGastos>> {
  const vencimiento = await repos.vencimientos.vencimiento(vencimientoId);
  if (vencimiento === undefined) {
    return falla("vencimiento-inexistente", "Ese vencimiento no existe.");
  }
  if (!puede(quien, CARGAR, id<"Sede">(vencimiento.sedeId))) return SIN_PERMISO;
  if (vencimiento.gastoId !== null) {
    const previo = await repos.gastos.gastoPorClave(claveIdempotencia.trim());
    return previo?.id === vencimiento.gastoId ? ok({ gastoId: previo.id, repetido: true }) : PAGADO;
  }
  const gasto = await cargar(repos.gastos, quien, ahora, {
    sedeId: vencimiento.sedeId,
    fecha,
    monto: vencimiento.monto,
    categoria: vencimiento.categoria,
    medio,
    descripcion: vencimiento.concepto,
    claveIdempotencia,
  });
  if (!gasto.ok) return gasto;
  // El vencimiento no estaba pagado: un gasto «repetido» es de otra carga con esa misma clave.
  if (gasto.valor.repetido) {
    return falla("clave-usada", "Esa clave ya se usó en otro gasto: volvé a intentarlo.");
  }
  await repos.vencimientos.marcarPagado(vencimientoId, gasto.valor.id, ahora);
  return ok({ gastoId: gasto.valor.id, repetido: false });
}
