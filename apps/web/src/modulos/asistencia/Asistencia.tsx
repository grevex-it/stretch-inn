import { fechaLegible } from "./fecha-legible.ts";
import { useLotes, type Marcas } from "./lotes.ts";
import { Planilla } from "./Planilla.tsx";
import { ReglasDeLaSede } from "./ReglasDeLaSede.tsx";
import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { Fragment, useState } from "react";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal, ListaRemota, Resultados } from "../../base/controles/ListaRemota.tsx";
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
          // Una sola clave para las dos: cambiar de centro o de sede las vuelve a armar juntas.
          <Fragment key={centro.id + centro.sedeActiva}>
            <ReglasDeLaSede sede={centro.sedeActiva} />
            <Fechas sede={centro.sedeActiva} zona={centro.zonaHoraria} />
          </Fragment>
        )
      ) : (
        <p>Necesitás acceso a Asistencia y Agenda para consultar las planillas.</p>
      )}
    </section>
  );
}

function horaLocal(instante: string, zona: string) {
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
  });
  return hora.format(new Date(instante));
}

function Fechas({ sede, zona }: { sede: string; zona: string }) {
  const [desde, cambiarFecha] = useState(() => fechaLocal(zona));
  const [fecha, elegir] = useState<string>();
  const marcasDe = useLotes();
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
            <Resultados
              datos={datos}
              alIrA={alIrA}
              fila={(item) => (
                <FichaDeFecha
                  key={item.id}
                  item={item}
                  zona={zona}
                  marcas={marcasDe(item.id)}
                  elegida={fecha === item.id}
                  alElegir={elegir}
                />
              )}
            />
          )}
        />
      )}
    </>
  );
}

type Ocurrencia = PaginaDeOcurrencias["elementos"][number];

/** Una fecha: el nombre, el día y la hora, «Ver planilla» y, al tocarlo, su planilla debajo. */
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
      <strong className={estilos.nombre}>{item.nombre}</strong>
      <p className={estilos.detalle}>
        {fechaLegible(item.fecha)} · {horaLocal(item.empiezaEn, zona)}
        {item.cancelada && " · Cancelada"}
      </p>
      {!elegida && <SinGuardar marcas={marcas} />}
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

/** En una tarjeta cerrada: que lo marcado y sin guardar no se olvide. */
function SinGuardar({ marcas: { pendientes, guardando } }: { marcas: Marcas }) {
  if (guardando || pendientes.size === 0) return null;
  const cuantas = pendientes.size === 1 ? "1 marca" : `${String(pendientes.size)} marcas`;
  return <p className={estilos.detalle}>{cuantas} sin guardar</p>;
}
