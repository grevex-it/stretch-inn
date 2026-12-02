import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { consultar } from "../api.ts";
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
  const consulta = useQuery({
    queryKey: [...lista, pagina],
    queryFn: () =>
      consultar(ruta + (ruta.includes("?") ? "&" : "?") + "pagina=" + String(pagina), esquema),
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
  // Si falla una recarga, lo que ya estaba no se desmonta: el motivo se suma arriba.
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
