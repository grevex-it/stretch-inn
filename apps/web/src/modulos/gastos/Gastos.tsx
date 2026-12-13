import { paginaDeGastos } from "@app/contratos";
import { useState } from "react";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { NuevoGasto } from "./NuevoGasto.tsx";
import { GastosPorDia } from "./GastosPorDia.tsx";
import estilos from "./Gastos.module.css";

export function Gastos() {
  const permitido = usePermiso("gastos.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.gastos} aria-labelledby="titulo-gastos">
      <div className={estilos.encabezado}>
        <h1 id="titulo-gastos" className={estilos.titulo}>
          Gastos
        </h1>
        {permitido && centro && centro.sedeActiva !== "todas" && (
          <NuevoGasto
            key={centro.id + centro.sedeActiva}
            sede={centro.sedeActiva}
            zona={centro.zonaHoraria}
          />
        )}
      </div>
      {!permitido || !centro ? (
        <p>No tenés acceso a Gastos.</p>
      ) : centro.sedeActiva === "todas" ? (
        <p>Elegí una sede en la barra para consultar sus gastos.</p>
      ) : (
        <GastosDeSede
          key={centro.id + centro.sedeActiva}
          sede={centro.sedeActiva}
          zona={centro.zonaHoraria}
        />
      )}
    </section>
  );
}

function mesActual(zona: string) {
  const hoy = fechaLocal(zona);
  const fin = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0));
  return { desde: hoy.slice(0, 8) + "01", hasta: fin.toISOString().slice(0, 10) };
}

function GastosDeSede({ sede, zona }: { sede: string; zona: string }) {
  const [periodo, cambiar] = useState(() => mesActual(zona));
  const { desde, hasta } = periodo;
  const valido = desde !== "" && hasta !== "" && desde <= hasta;
  const ruta = `/gastos?sede=${sede}&desde=${desde}&hasta=${hasta}`;
  return (
    <>
      <div className={estilos.filtros}>
        <Campo
          etiqueta="Desde"
          tipo="date"
          valor={desde}
          alCambiar={(valor) => {
            cambiar({ ...periodo, desde: valor });
          }}
        />
        <Campo
          etiqueta="Hasta"
          tipo="date"
          valor={hasta}
          alCambiar={(valor) => {
            cambiar({ ...periodo, hasta: valor });
          }}
        />
      </div>
      {!valido ? (
        <p>Elegí un período válido: Desde no puede ser posterior a Hasta.</p>
      ) : (
        <ListaDeGastos key={ruta} ruta={ruta} />
      )}
    </>
  );
}

function ListaDeGastos({ ruta }: { ruta: string }) {
  return (
    <ListaRemota
      key={ruta}
      ruta={ruta}
      esquema={paginaDeGastos}
      mostrar={(datos, alIrA) => (
        <>
          <div className={estilos.tarjeta}>
            <h2 className={estilos.total}>
              Total gastado: <span className={estilos.monto}>{pesos.format(datos.gastado)}</span>
            </h2>
            <p className={estilos.dato}>Total del período completo, sin gastos anulados.</p>
          </div>
          {datos.total === 0 ? (
            <p>No hay gastos en este período.</p>
          ) : (
            <>
              <GastosPorDia gastos={datos.elementos} />
              <Paginacion pagina={datos} alIrA={alIrA} />
            </>
          )}
        </>
      )}
    />
  );
}
