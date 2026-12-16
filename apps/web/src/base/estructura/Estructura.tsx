import { Vistas } from "./Navegacion.tsx";
// Estructura del panel con un centro elegido: el menú lateral (en pantalla angosta, pestañas abajo
// y «Más»), avisos de la sesión y la pantalla actual.
import type { EstadoDeSesion } from "@app/contratos";
import { Outlet } from "@tanstack/react-router";
import { useId, useState } from "react";
import { Aviso } from "../controles/Aviso.tsx";
import { useSesion } from "../sesion.ts";
import { Barra, SelectorDeSede } from "./Barra.tsx";
import estilos from "./Estructura.module.css";
import { useEsAngosta } from "./pantalla.ts";
import { Pestanas } from "./Pestanas.tsx";

type CentroActivo = NonNullable<EstadoDeSesion["centroActivo"]>;

export function Estructura() {
  const { data: sesion } = useSesion();
  const centro = sesion?.centroActivo;
  // La puerta solo monta la estructura con un centro activo.
  if (sesion === undefined || sesion === null || centro === undefined || centro === null) {
    return null;
  }
  return <ConCentro centros={sesion.centros} centro={centro} />;
}

function ConCentro({
  centros,
  centro,
}: {
  centros: EstadoDeSesion["centros"];
  centro: CentroActivo;
}) {
  const [abierto, setAbierto] = useState(false);
  const angosta = useEsAngosta();
  const idPanel = useId();
  function cerrar() {
    setAbierto(false);
  }
  return (
    <div className={estilos.estructura}>
      <Barra
        centros={centros}
        centro={centro}
        angosta={angosta}
        abierto={abierto}
        idPanel={idPanel}
        alElegir={cerrar}
      />
      {angosta && abierto && <div className={estilos.fondo} aria-hidden="true" onClick={cerrar} />}
      <main className={estilos.contenido}>
        <div className={estilos.superior}>
          <Vistas />
          {!angosta && (
            <div className={estilos.ubicacion}>
              <SelectorDeSede centro={centro} />
            </div>
          )}
        </div>{" "}
        <SedeCambiada centro={centro} />
        <Outlet />
      </main>
      {angosta && (
        <Pestanas
          abierto={abierto}
          idPanel={idPanel}
          alAlternar={() => {
            setAbierto((antes) => !antes);
          }}
          alElegir={cerrar}
        />
      )}
    </div>
  );
}

function SedeCambiada({ centro }: { centro: CentroActivo }) {
  if (!centro.sedeCambiada) return null;
  const activa = centro.sedes.find((sede) => sede.id === centro.sedeActiva);
  return (
    <Aviso tono="alerta">
      Ya no tenés permisos en la sede que tenías elegida. Ahora estás en{" "}
      {activa?.nombre ?? "todas tus sedes"}.
    </Aviso>
  );
}
