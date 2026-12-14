import { fechaLegible } from "./fecha-legible.ts";
import { useLotes, type Marcas } from "./lotes.ts";
import { Planilla } from "./Planilla.tsx";
import { AvisarViaje } from "./AvisarViaje.tsx";
import { ReglasDeLaSede } from "./ReglasDeLaSede.tsx";
import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal, ListaRemota } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Asistencia.module.css";

export function Asistencia() {
  const { data } = useSesion();
  const centro = data?.centroActivo;
  const puedeVer = usePermiso("asistencia.ver");
  const puedeVerAgenda = usePermiso("agenda.ver");
  return (
    <section className={estilos.asistencia}>
      <h1 className={estilos.titulo}>Asistencia</h1>
      {puedeVer && puedeVerAgenda && centro ? (
        centro.sedeActiva === "todas" ? (
          <p>Elegí una sede en la barra para ver sus clases.</p>
        ) : (
          <AsistenciaDeSede
            key={centro.id + centro.sedeActiva}
            centro={centro.id}
            sede={centro.sedeActiva}
            zona={centro.zonaHoraria}
          />
        )
      ) : (
        <p>Necesitás acceso a Asistencia y Agenda para consultar las planillas.</p>
      )}
    </section>
  );
}

const rutaDeAsistencia = getRouteApi("/asistencia");

function AsistenciaDeSede({ centro, sede, zona }: { centro: string; sede: string; zona: string }) {
  const destino = rutaDeAsistencia.useSearch();
  const marcasDe = useLotes();
  if (destino.planilla && destino.centro === centro && destino.sede === sede) {
    return (
      <>
        <nav className={estilos.volver} aria-label="Volver desde la planilla">
          <Link to="/">Volver a Hoy</Link>
          <Link to="/asistencia" search={{}}>
            Ver otras clases
          </Link>
        </nav>
        <Planilla
          key={destino.planilla}
          fecha={destino.planilla}
          sede={sede}
          marcas={marcasDe(destino.planilla)}
        />
      </>
    );
  }
  return (
    <>
      <div className={estilos.ajustes}>
        <AvisarViaje sede={sede} />
        <ReglasDeLaSede sede={sede} />
      </div>
      <Fechas sede={sede} zona={zona} marcasDe={marcasDe} />
    </>
  );
}

function horaLocal(instante: string, zona: string) {
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return hora.format(new Date(instante));
}

function Fechas({
  sede,
  zona,
  marcasDe,
}: {
  sede: string;
  zona: string;
  marcasDe: (fecha: string) => Marcas;
}) {
  const [desde, cambiarFecha] = useState(() => fechaLocal(zona));
  const [fecha, elegir] = useState<string>();
  const ruta = `/agenda/ocurrencias?sede=${sede}&desde=${desde}`;
  return (
    <>
      <div className={estilos.semana}>
        <Campo
          etiqueta="Semana desde"
          tipo="date"
          valor={desde}
          alCambiar={(valor) => {
            cambiarFecha(valor);
            elegir(undefined);
          }}
        />
      </div>
      {desde && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={paginaDeOcurrencias}
          mostrar={(datos, alIrA) => (
            <ClasesDeSemana
              datos={datos}
              alIrA={alIrA}
              zona={zona}
              marcasDe={marcasDe}
              elegida={fecha}
              alElegir={elegir}
            />
          )}
        />
      )}
    </>
  );
}

function ClasesDeSemana({
  datos,
  alIrA,
  zona,
  marcasDe,
  elegida,
  alElegir,
}: {
  datos: PaginaDeOcurrencias;
  alIrA: (pagina: number) => void;
  zona: string;
  marcasDe: (fecha: string) => Marcas;
  elegida: string | undefined;
  alElegir: (id: string) => void;
}) {
  if (datos.elementos.length === 0 && datos.total === 0) return <p>No hay clases en esa semana.</p>;
  return (
    <>
      <ul className={estilos.lista} aria-label="Clases de la semana">
        {datos.elementos.map((item) => (
          <FichaDeFecha
            key={item.id}
            item={item}
            zona={zona}
            marcas={marcasDe(item.id)}
            elegida={elegida === item.id}
            alElegir={alElegir}
          />
        ))}
      </ul>
      <Paginacion pagina={datos} alIrA={alIrA} />
    </>
  );
}

type Ocurrencia = PaginaDeOcurrencias["elementos"][number];

/** Una fila por clase, con la planilla debajo cuando está abierta. */
function FichaDeFecha({
  item,
  zona,
  marcas,
  elegida,
  alElegir,
}: {
  item: Ocurrencia;
  zona: string;
  marcas: Marcas;
  elegida: boolean;
  alElegir: (id: string) => void;
}) {
  return (
    <li className={estilos.fecha}>
      <div>
        <strong className={estilos.nombre}>{item.nombre}</strong>
        <p className={estilos.detalle}>
          {fechaLegible(item.fecha)} · {horaLocal(item.empiezaEn, zona)}
          {item.cancelada && " · Cancelada"}
        </p>
        {!elegida && <SinGuardar marcas={marcas} />}
      </div>
      <button
        type="button"
        className={estilos.ver}
        aria-pressed={elegida}
        onClick={() => {
          alElegir(item.id);
        }}
      >
        Ver planilla
      </button>
      {elegida && (
        <Planilla fecha={item.id} nombre={item.nombre} dia={item.fecha} marcas={marcas} />
      )}
    </li>
  );
}

/** Una clase cerrada sigue mostrando si quedó algo sin guardar. */
function SinGuardar({ marcas: { pendientes, guardando } }: { marcas: Marcas }) {
  if (guardando || pendientes.size === 0) return null;
  const cuantas = pendientes.size === 1 ? "1 marca" : `${String(pendientes.size)} marcas`;
  return <p className={estilos.detalle}>{cuantas} sin guardar</p>;
}
