import { useLotes, type Marcas } from "./lotes.ts";
import { Planilla } from "./Planilla.tsx";
import { AvisarViaje } from "./AvisarViaje.tsx";
import { ReglasDeLaSede } from "./ReglasDeLaSede.tsx";
import { ClasesDelDia } from "./ClasesDelDia.tsx";
import { ElegirDia } from "./ElegirDia.tsx";
import { paginaDeOcurrencias } from "@app/contratos";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";
import { fechaLocal, ListaRemota } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Asistencia.module.css";

export function Asistencia() {
  const { data } = useSesion();
  const centro = data?.centroActivo;
  const puedeVer = usePermiso("asistencia.ver");
  const puedeVerAgenda = usePermiso("agenda.ver");
  return (
    <section className={estilos.asistencia}>
      {(!puedeVer || !puedeVerAgenda || !centro || centro.sedeActiva === "todas") && <Titulo />}
      {puedeVer && puedeVerAgenda && centro ? (
        centro.sedeActiva === "todas" ? (
          <p>Elegí una sede arriba para ver sus clases.</p>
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
        <Titulo />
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
  return <DiaDeAsistencia sede={sede} zona={zona} marcasDe={marcasDe} />;
}

/** El día elegido (hoy, de entrada) y sus clases como pestañas. */
function DiaDeAsistencia({
  sede,
  zona,
  marcasDe,
}: {
  sede: string;
  zona: string;
  marcasDe: (fecha: string) => Marcas;
}) {
  const [dia, cambiarDia] = useState(() => fechaLocal(zona));
  const ruta = `/agenda/ocurrencias?sede=${sede}&desde=${dia}`;
  return (
    <>
      <header className={estilos.encabezado}>
        <Titulo />
        <div className={estilos.fecha}>
          <ElegirDia dia={dia} alCambiar={cambiarDia} />
        </div>
        <div className={estilos.ajustes}>
          <AvisarViaje sede={sede} />
          <ReglasDeLaSede sede={sede} />
        </div>
      </header>
      {dia && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={paginaDeOcurrencias}
          mostrar={(datos) => (
            <ClasesDelDia
              clases={datos.elementos.filter((clase) => clase.fecha === dia)}
              zona={zona}
              marcasDe={marcasDe}
            />
          )}
        />
      )}
    </>
  );
}

function Titulo() {
  return <h1 className={estilos.titulo}>Clases</h1>;
}
