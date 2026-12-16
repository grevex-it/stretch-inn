import { paginaDeGastos, type Gasto } from "@app/contratos";
import { useState } from "react";
import { consultar, type Origen } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { Campo } from "../../base/controles/Campo.tsx";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { GastosPorDia } from "./GastosPorDia.tsx";
import { categorias, medios } from "./textos.ts";
import { Trazo } from "./iconos.tsx";
import estilos from "./Gastos.module.css";

export const inicial = { texto: "", categoria: "", medio: "" };
export type Criterios = typeof inicial & { desde: string; hasta: string };
type Props = { filtros: Criterios; cambiar: (f: Criterios) => void };

export function Buscar({
  filtros,
  cambiar,
  abierto,
  abrir,
}: Props & { abierto: boolean; abrir: (valor: boolean) => void }) {
  return (
    <>
      <label className={estilos.buscar}>
        <Trazo d="M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0" tamano={18} />
        <input
          aria-label="Buscar gasto"
          type="search"
          placeholder="Buscar gasto"
          value={filtros.texto}
          onChange={(e) => {
            cambiar({ ...filtros, texto: e.target.value });
          }}
        />
      </label>
      <button
        type="button"
        className={estilos.filtrar}
        aria-label="Filtrar"
        title="Filtrar"
        aria-expanded={abierto}
        data-activo={Boolean(filtros.categoria || filtros.medio)}
        onClick={() => {
          abrir(!abierto);
        }}
      >
        <Trazo d="M4 6h16M7 12h10M10 18h4" tamano={20} />
      </button>
    </>
  );
}

export function Filtros({ filtros, cambiar, limpiar }: Props & { limpiar: () => void }) {
  return (
    <div className={estilos.filtros}>
      <Fechas {...{ filtros, cambiar }} />
      <label>
        Categoría
        <select
          value={filtros.categoria}
          onChange={(e) => {
            cambiar({ ...filtros, categoria: e.target.value });
          }}
        >
          <option value="">Todas</option>
          {Object.entries(categorias).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        Medio de pago
        <select
          value={filtros.medio}
          onChange={(e) => {
            cambiar({ ...filtros, medio: e.target.value });
          }}
        >
          <option value="">Todos</option>
          {Object.entries(medios).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={limpiar}>
        Limpiar
      </button>
    </div>
  );
}

async function delPeriodo(ruta: string, origen: Origen, signal: AbortSignal) {
  const gastos: Gasto[] = [];
  for (let pagina = 1; ; pagina++) {
    const datos = await consultar(
      ruta + "&pagina=" + String(pagina),
      paginaDeGastos,
      origen,
      signal,
    );
    gastos.push(...datos.elementos);
    if (pagina * datos.porPagina >= datos.total || !datos.elementos.length) return gastos;
  }
}
function normalizar(texto: string) {
  return texto.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
export function Coincidencias({
  ruta,
  hoy,
  filtros,
}: {
  ruta: string;
  hoy: string;
  filtros: Criterios;
}) {
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta, "periodo"],
    queryFn: (origen, ctx) => delPeriodo(ruta, origen, ctx.signal),
  });
  if (consulta.isError)
    return (
      <p role="alert" className={estilos.mensaje}>
        No se pudo completar la búsqueda.{" "}
        <button
          type="button"
          onClick={() => {
            void consulta.refetch();
          }}
        >
          Reintentar
        </button>
      </p>
    );
  if (!consulta.data)
    return (
      <p role="status" className={estilos.mensaje}>
        Buscando…
      </p>
    );
  const texto = normalizar(filtros.texto);
  const gastos = consulta.data.filter(
    (g) =>
      (!filtros.categoria || g.categoria === filtros.categoria) &&
      (!filtros.medio || g.medio === filtros.medio) &&
      normalizar([g.descripcion, categorias[g.categoria], medios[g.medio]].join(" ")).includes(
        texto,
      ),
  );
  return <Resultados key={JSON.stringify(filtros)} gastos={gastos} hoy={hoy} />;
}

function Resultados({ gastos, hoy }: { gastos: Gasto[]; hoy: string }) {
  const [actual, ir] = useState(1);
  const total = gastos.length;
  if (!total) return <p className={estilos.mensaje}>No hay gastos con esos filtros.</p>;
  const porPagina = 50;
  const pagina = Math.min(actual, Math.ceil(total / porPagina));
  const monto = gastos.reduce((s, g) => (g.anuladoEn ? s : s + g.monto), 0);
  return (
    <>
      <p className={estilos.gastado}>
        {total} {total === 1 ? "resultado" : "resultados"}
        <strong>{pesos.format(monto)}</strong>
      </p>
      <GastosPorDia gastos={gastos.slice((pagina - 1) * porPagina, pagina * porPagina)} hoy={hoy} />
      <Paginacion pagina={{ pagina, porPagina, total }} alIrA={ir} />
    </>
  );
}

function Fechas({ filtros, cambiar }: Props) {
  return (
    <>
      <Campo
        etiqueta="Desde"
        tipo="date"
        valor={filtros.desde}
        alCambiar={(desde) => {
          cambiar({ ...filtros, desde });
        }}
      />
      <Campo
        etiqueta="Hasta"
        tipo="date"
        valor={filtros.hasta}
        alCambiar={(hasta) => {
          cambiar({ ...filtros, hasta });
        }}
      />
    </>
  );
}
