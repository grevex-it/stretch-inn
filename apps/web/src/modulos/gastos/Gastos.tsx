import { paginaDeGastos, paginaParaPagar } from "@app/contratos";
import { useState } from "react";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { Icono } from "../../base/estructura/Iconos.tsx";
import { diaYMes } from "./comparar.ts";
import { Filtros, inicial, type Criterios, Coincidencias, Buscar } from "./Filtros.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Gastos.module.css";
import { GastosPorDia } from "./GastosPorDia.tsx";

import { NuevoGasto } from "./NuevoGasto.tsx";
import { ParaPagar } from "./ParaPagar.tsx";

export function Gastos() {
  const permitido = usePermiso("gastos.ver");
  const centro = useSesion().data?.centroActivo;
  if (!permitido || !centro) return <p>No tenés acceso a Gastos.</p>;
  if (centro.sedeActiva === "todas")
    return (
      <>
        <h1 className={estilos.titulo}>Gastos</h1>
        <p>Elegí una sede en la barra para consultar sus gastos.</p>
      </>
    );
  return (
    <Panel key={centro.id + centro.sedeActiva} sede={centro.sedeActiva} zona={centro.zonaHoraria} />
  );
}
function mesActual(zona: string) {
  const hoy = fechaLocal(zona);
  const fin = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0));
  return { desde: hoy.slice(0, 8) + "01", hasta: fin.toISOString().slice(0, 10) };
}

function Panel({ sede, zona }: { sede: string; zona: string }) {
  const cargar = usePermiso("gastos.cargar");
  const [pagos, verPagos] = useState(false);
  const [filtros, cambiar] = useState(() => ({ ...inicial, ...mesActual(zona) }));
  const [abierto, abrir] = useState(false);
  const { desde, hasta } = filtros;
  const valido = periodoValido(filtros);
  const ruta = `/gastos?sede=${sede}&desde=${desde}&hasta=${hasta}`;
  const hoy = fechaLocal(zona);
  return (
    <section className={estilos.gastos} aria-labelledby="titulo-gastos">
      <header className={estilos.barra}>
        <h1 id="titulo-gastos" className={estilos.titulo}>
          Gastos
        </h1>
        <Pestanas pagos={pagos} verPagos={verPagos} />
        {!pagos && <Buscar {...{ filtros, cambiar, abierto, abrir }} />}
        {!pagos && cargar && (
          <AccionEnHoja principal etiqueta="Nuevo gasto" icono={<Icono nombre="mas" />}>
            <NuevoGasto sede={sede} zona={zona} />
          </AccionEnHoja>
        )}
      </header>
      {!pagos && abierto && (
        <Filtros
          filtros={filtros}
          cambiar={cambiar}
          limpiar={() => {
            cambiar({ ...inicial, ...mesActual(zona) });
          }}
        />
      )}
      <Resumen ruta={valido ? ruta : null} sede={sede} hoy={hoy} desde={desde} hasta={hasta} />
      {pagos ? (
        <ParaPagar sede={sede} zona={zona} />
      ) : valido ? (
        <Movimientos key={ruta} {...{ ruta, hoy, filtros }} />
      ) : (
        <p role="alert">Revisá el período. Desde no puede ser posterior a Hasta.</p>
      )}
    </section>
  );
}

function Resumen({
  ruta,
  sede,
  hoy,
  desde,
  hasta,
}: {
  ruta: string | null;
  sede: string;
  hoy: string;
  desde: string;
  hasta: string;
}) {
  return (
    <div className={estilos.resumen}>
      <div>{ruta ? <TotalPeriodo {...{ ruta, desde, hasta }} /> : "Período inválido"}</div>
      <ListaRemota
        ruta={`/gastos/vencimientos?sede=${sede}`}
        esquema={paginaParaPagar}
        mostrar={(datos) => {
          const primero = datos.elementos[0];
          return (
            <>
              <div>
                <p>
                  Por pagar<strong>{pesos.format(datos.aPagar)}</strong>
                  <small>
                    {datos.total} {datos.total === 1 ? "vencimiento" : "vencimientos"}
                  </small>
                </p>
              </div>
              <div>
                <p>
                  Primer vencimiento
                  <strong data-urgente={primero && primero.venceEl <= hoy}>
                    {primero ? diaYMes(primero.venceEl) : "—"}
                  </strong>
                  <small>{primero?.concepto || "Sin pendientes"}</small>
                </p>
              </div>
            </>
          );
        }}
      />
    </div>
  );
}

function Movimientos({ ruta, hoy, filtros }: { ruta: string; hoy: string; filtros: Criterios }) {
  const filtrar = filtros.texto.trim() || filtros.categoria || filtros.medio;
  return (
    <section className={estilos.ultimos} aria-label="Últimos gastos">
      {filtrar ? (
        <Coincidencias {...{ ruta, hoy, filtros }} />
      ) : (
        <ListaDeGastos ruta={ruta} hoy={hoy} />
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

function periodoValido({ desde, hasta }: Criterios) {
  return desde !== "" && hasta !== "" && desde <= hasta;
}
function Pestanas({ pagos, verPagos }: { pagos: boolean; verPagos: (valor: boolean) => void }) {
  return (
    <div className={estilos.tabs}>
      <button
        type="button"
        aria-pressed={!pagos}
        onClick={() => {
          verPagos(false);
        }}
      >
        Movimientos
      </button>
      <button
        type="button"
        aria-pressed={pagos}
        onClick={() => {
          verPagos(true);
        }}
      >
        Por pagar
      </button>
    </div>
  );
}
function TotalPeriodo({ ruta, desde, hasta }: { ruta: string; desde: string; hasta: string }) {
  return (
    <ListaRemota
      key={ruta}
      ruta={ruta}
      esquema={paginaDeGastos}
      mostrar={(datos) => (
        <p>
          Gastado en el período<strong>{pesos.format(datos.gastado)}</strong>
          <small>
            {desde.split("-").reverse().join("/")} – {hasta.split("-").reverse().join("/")}
          </small>
        </p>
      )}
    />
  );
}
