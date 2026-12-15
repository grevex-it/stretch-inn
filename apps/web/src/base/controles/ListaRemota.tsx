import { useConsultaDelOrigen } from "../origen.ts";
import { Esqueleto } from "./Esqueleto.tsx";
import { useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { consultar, ErrorDeApi } from "../api.ts";
import { useSesion } from "../sesion.ts";
import { Aviso, mensajeDe } from "./Aviso.tsx";
import { Boton } from "./Boton.tsx";
import { Paginacion } from "./Paginacion.tsx";
import estilos from "./ListaRemota.module.css";

/** El motivo y cómo volver a intentarlo. */
function Falla({
  error,
  reintentando,
  alReintentar,
}: {
  error: Error;
  reintentando: boolean;
  alReintentar: () => void;
}) {
  return (
    <div className={estilos.error}>
      <Aviso tono="error">{mensajeDe(error)}</Aviso>
      <Boton variante="secundario" ocupado={reintentando} alHacerClic={alReintentar}>
        {reintentando ? "Reintentando…" : "Reintentar"}
      </Boton>
    </div>
  );
}

/** La API rechazó el pedido (sin sesión, sin permiso, no existe…). 408 y 429 son pasajeros. */
function esRechazo(error: unknown): error is ErrorDeApi {
  if (!(error instanceof ErrorDeApi)) return false;
  return error.estado >= 400 && error.estado < 500 && error.estado !== 408 && error.estado !== 429;
}

/** Olvida lo guardado de todas las páginas de la lista a la que la API le rechazó una. */
function olvidarLista(cliente: QueryClient, rechazada: QueryKey, error: ErrorDeApi) {
  const lista = rechazada.slice(0, -2);
  for (const guardada of cliente.getQueryCache().findAll({ queryKey: lista })) {
    if (guardada.queryKey.at(-1) !== rechazada.at(-1)) continue;
    if (guardada.queryKey.at(-2) === rechazada.at(-2)) {
      // Sin reset: cancelaría el pedido que está fallando y el error se perdería.
      guardada.setState({ data: undefined, status: "pending" });
      continue;
    }
    // reset cancela además lo que la página tenga en curso: si no, al llegar la repondría.
    guardada.reset();
    // Si otra copia de la lista la está mostrando, que diga el motivo y no quede cargando.
    if (guardada.getObserversCount() > 0) guardada.setState({ status: "error", error });
  }
}

/**
 * Si la API rechaza el pedido, lo guardado no se muestra ahora, ni vuelve con otra falla o mientras
 * se pide de nuevo.
 */
async function olvidandoLoRechazado<T>(
  cliente: QueryClient,
  contexto: { queryKey: QueryKey; signal: AbortSignal },
  pedido: Promise<T>,
) {
  // Leer `signal` antes de esperar le avisa a Query que este pedido se puede descartar.
  const { queryKey, signal } = contexto;
  try {
    return await pedido;
  } catch (error) {
    // Un pedido ya descartado no toca nada: su respuesta llega tarde y manda la más nueva.
    if (esRechazo(error) && !signal.aborted) olvidarLista(cliente, queryKey, error);
    throw error;
  }
}

export function ListaRemota<T>({
  ruta,
  esquema,
  mostrar,
}: {
  ruta: string;
  esquema: z.ZodType<T>;
  mostrar: (datos: T, alIrA: (pagina: number) => void) => ReactNode;
}) {
  const [pagina, alIrA] = useState(1);
  const { data: sesion } = useSesion();
  const centro = sesion?.centroActivo;
  const lista = [ruta, centro?.id, centro?.sedeActiva];
  const cliente = useQueryClient();
  const consulta = useConsultaDelOrigen({
    queryKey: [...lista, pagina],
    queryFn: (origen, contexto) => {
      const conPagina = ruta + (ruta.includes("?") ? "&" : "?") + "pagina=" + String(pagina);
      return olvidandoLoRechazado(
        cliente,
        contexto,
        consultar(conPagina, esquema, origen, contexto.signal),
      );
    },
    // Mientras llega otra página queda la anterior, pero solo si es de la misma lista: nunca se
    // muestran datos de otra ruta, otro centro u otra sede como si fueran los pedidos.
    placeholderData: (datos, anterior) =>
      lista.every((parte, i) => anterior?.queryKey[i] === parte) ? datos : undefined,
  });
  if (consulta.isPending) return <Esqueleto />;
  const falla = consulta.isError && (
    <Falla
      error={consulta.error}
      reintentando={consulta.isFetching}
      alReintentar={() => void consulta.refetch()}
    />
  );
  // Si falla una recarga, lo que ya estaba no se desmonta: el motivo se suma arriba. Salvo que la
  // API haya rechazado el pedido: ahí ya no hay datos que mostrar.
  if (consulta.data === undefined) return falla;
  return (
    <>
      {falla}
      {mostrar(consulta.data, alIrA)}
      {consulta.isPlaceholderData && (
        <p role="status" className={estilos.actualizando}>
          Actualizando…
        </p>
      )}
    </>
  );
}

export function Resultados<T>({
  datos,
  alIrA,
  fila,
}: {
  datos: { elementos: T[]; pagina: number; porPagina: number; total: number };
  alIrA: (pagina: number) => void;
  fila: (item: T) => ReactNode;
}) {
  if (datos.elementos.length === 0 && datos.total === 0) return <p>No hay resultados.</p>;
  return (
    <>
      <ul className={estilos.lista}>{datos.elementos.map(fila)}</ul>
      <Paginacion pagina={datos} alIrA={alIrA} />
    </>
  );
}

/** Hoy en la zona del centro, "AAAA-MM-DD". Con `new Date()` y no sin fecha: así sigue el reloj
 * que fijan los tests (sin fecha, `Intl` toma el reloj real). */
export function fechaLocal(zona: string) {
  const partes = new Intl.DateTimeFormat("en", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((tipo) => partes.find((parte) => parte.type === tipo)?.value)
    .join("-");
}

export const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
