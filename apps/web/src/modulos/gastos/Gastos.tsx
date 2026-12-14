// Pantalla Gastos, como en el diseño (0028): a la izquierda cargar un gasto (siempre a la vista)
// y a la derecha lo que hay que pagar (`ParaPagar.tsx`) y los últimos, agrupados por día, con el total del período y «Filtrar» para
// elegirlo (el mes actual de entrada). En el celular, uno debajo del otro.
import { paginaDeGastos } from "@app/contratos";
import { useState } from "react";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Gastos.module.css";
import { GastosPorDia } from "./GastosPorDia.tsx";
import { Trazo } from "./iconos.tsx";
import { NuevoGasto } from "./NuevoGasto.tsx";
import { ParaPagar } from "./ParaPagar.tsx";

export function Gastos() {
  const permitido = usePermiso("gastos.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.gastos} aria-labelledby="titulo-gastos">
      <h1 id="titulo-gastos" className={estilos.titulo}>
        Gastos
      </h1>
      {!permitido || !centro ? (
        <p>No tenés acceso a Gastos.</p>
      ) : centro.sedeActiva === "todas" ? (
        <p>Elegí una sede en la barra para consultar sus gastos.</p>
      ) : (
        <div className={estilos.columnas} key={centro.id + centro.sedeActiva}>
          <NuevoGasto sede={centro.sedeActiva} zona={centro.zonaHoraria} />
          <div className={estilos.costado}>
            <ParaPagar sede={centro.sedeActiva} zona={centro.zonaHoraria} />
            <GastosDeSede sede={centro.sedeActiva} zona={centro.zonaHoraria} />
          </div>
        </div>
      )}
    </section>
  );
}

function mesActual(zona: string) {
  const hoy = fechaLocal(zona);
  const fin = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0));
  return { desde: hoy.slice(0, 8) + "01", hasta: fin.toISOString().slice(0, 10) };
}

function Periodo(props: {
  periodo: { desde: string; hasta: string };
  alCambiar: (periodo: { desde: string; hasta: string }) => void;
}) {
  const { periodo, alCambiar } = props;
  return (
    <div className={estilos.filtros}>
      <Campo
        etiqueta="Desde"
        tipo="date"
        valor={periodo.desde}
        alCambiar={(valor) => {
          alCambiar({ ...periodo, desde: valor });
        }}
      />
      <Campo
        etiqueta="Hasta"
        tipo="date"
        valor={periodo.hasta}
        alCambiar={(valor) => {
          alCambiar({ ...periodo, hasta: valor });
        }}
      />
    </div>
  );
}

function GastosDeSede({ sede, zona }: { sede: string; zona: string }) {
  const [periodo, cambiar] = useState(() => mesActual(zona));
  const [filtrando, setFiltrando] = useState(false);
  const { desde, hasta } = periodo;
  const valido = desde !== "" && hasta !== "" && desde <= hasta;
  const ruta = `/gastos?sede=${sede}&desde=${desde}&hasta=${hasta}`;
  return (
    <section className={estilos.ultimos} aria-labelledby="titulo-ultimos">
      <div className={estilos.cabecera}>
        <h2 id="titulo-ultimos" className={estilos.subtitulo}>
          Últimos gastos
        </h2>
        <button
          type="button"
          className={estilos.filtrar}
          aria-label="Filtrar"
          title="Filtrar"
          aria-expanded={filtrando}
          onClick={() => {
            setFiltrando(!filtrando);
          }}
        >
          <Trazo d="M4 6h16M7 12h10M10 18h4" tamano={20} />
        </button>
      </div>
      {filtrando && <Periodo periodo={periodo} alCambiar={cambiar} />}
      {!valido ? (
        <p className={estilos.mensaje}>
          Elegí un período válido: Desde no puede ser posterior a Hasta.
        </p>
      ) : (
        <ListaDeGastos key={ruta} ruta={ruta} hoy={fechaLocal(zona)} />
      )}
    </section>
  );
}

function ListaDeGastos({ ruta, hoy }: { ruta: string; hoy: string }) {
  return (
    <ListaRemota
      key={ruta}
      ruta={ruta}
      esquema={paginaDeGastos}
      mostrar={(datos, alIrA) => (
        <>
          <p className={estilos.gastado}>
            Gastado en el período{" "}
            <strong className={estilos.montoTotal}>{pesos.format(datos.gastado)}</strong>
          </p>
          {datos.total === 0 ? (
            <p className={estilos.mensaje}>No hay gastos en este período.</p>
          ) : (
            <>
              <GastosPorDia gastos={datos.elementos} hoy={hoy} />
              <Paginacion pagina={datos} alIrA={alIrA} />
            </>
          )}
        </>
      )}
    />
  );
}
