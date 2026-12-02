import { useQuery, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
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
function esRechazo(error: unknown) {
  if (!(error instanceof ErrorDeApi)) return false;
  return error.estado >= 400 && error.estado < 500 && error.estado !== 408 && error.estado !== 429;
}

/**
 * Si la API rechaza el pedido, olvida lo guardado de todas las páginas de la lista: no se muestra
 * ahora, ni vuelve con otra falla o mientras se pide de nuevo.
 */
async function olvidandoLoRechazado<T>(cliente: QueryClient, lista: QueryKey, pedido: Promise<T>) {
  try {
    return await pedido;
  } catch (error) {
    if (esRechazo(error)) {
      for (const guardada of cliente.getQueryCache().findAll({ queryKey: lista })) {
        guardada.setState({ data: undefined, status: "pending" });
      }
    }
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
  const consulta = useQuery({
    queryKey: [...lista, pagina],
    queryFn: () => {
      const conPagina = ruta + (ruta.includes("?") ? "&" : "?") + "pagina=" + String(pagina);
      return olvidandoLoRechazado(cliente, lista, consultar(conPagina, esquema));
    },
    // Mientras llega otra página queda la anterior, pero solo si es de la misma lista: nunca se
    // muestran datos de otra ruta, otro centro u otra sede como si fueran los pedidos.
    placeholderData: (datos, anterior) =>
      lista.every((parte, i) => anterior?.queryKey[i] === parte) ? datos : undefined,
  });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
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

export function fechaLocal(zona: string) {
  const partes = new Intl.DateTimeFormat("en", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts();
  return ["year", "month", "day"]
    .map((tipo) => partes.find((parte) => parte.type === tipo)?.value)
    .join("-");
}

export const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
