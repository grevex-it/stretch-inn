// Decide qué ve la persona según su sesión: entrar, cambiar la clave temporal, elegir centro o el
// panel. Es experiencia de usuario: la seguridad la aplica la API en cada pedido.
import type { EstadoDeSesion } from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CambiarClave } from "./acceso/CambiarClave.tsx";
import { ElegirCentro } from "./acceso/ElegirCentro.tsx";
import { Login } from "./acceso/Login.tsx";
import { SesionCambiada } from "./acceso/SesionCambiada.tsx";
import { TarjetaDeAcceso } from "./acceso/TarjetaDeAcceso.tsx";
import { Aviso, mensajeDe } from "./controles/Aviso.tsx";
import { Boton } from "./controles/Boton.tsx";
import { fijarSesionDelPanel } from "./api.ts";
import { descartarCambios } from "./consultas.ts";
import { useSesion } from "./sesion.ts";

/**
 * Lo que está en pantalla es de la sesión con la que se montó. Si pasa a haber otra sin pasar por
 * el login (entraron en otra pestaña), se desmonta todo, con sus formularios y borradores.
 */
function ConSesion({ sesionId, children }: { sesionId: string; children: ReactNode }) {
  const [montada, setMontada] = useState(sesionId);
  // La montada y no la última leída: mientras lo viejo siga en pantalla, la API se lo rechaza.
  useLayoutEffect(() => {
    fijarSesionDelPanel(montada);
    return () => {
      fijarSesionDelPanel(undefined);
    };
  }, [montada]);
  if (montada !== sesionId) {
    return (
      <SesionCambiada
        alSeguir={() => {
          setMontada(sesionId);
        }}
      />
    );
  }
  return <Fragment key={montada}>{children}</Fragment>;
}

/**
 * Lo que no llegó a salir se descarta solo cuando la API dijo que la sesión es otra o terminó. Ni
 * un desmontaje ni una recarga fallida dicen eso.
 */
function useDescartarSiCambia(estado: EstadoDeSesion | null | undefined): void {
  const cliente = useQueryClient();
  const vista = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    // Todavía sin respuesta: no se sabe nada.
    if (estado === undefined) return;
    const antes = vista.current;
    vista.current = estado?.sesionId;
    if (antes !== undefined && antes !== estado?.sesionId) descartarCambios(cliente);
  }, [cliente, estado]);
}

function pantallaDe(estado: EstadoDeSesion, panel: ReactNode): ReactNode {
  if (estado.debeCambiarClave) return <CambiarClave />;
  if (estado.centroActivo === null) return <ElegirCentro centros={estado.centros} />;
  return panel;
}

export function Puerta({ children }: { children: ReactNode }) {
  const sesion = useSesion();
  useDescartarSiCambia(sesion.data);
  if (sesion.isPending) {
    return <TarjetaDeAcceso titulo="Cargando…">{null}</TarjetaDeAcceso>;
  }
  // Con una sesión ya leída, una recarga fallida no desmonta el panel ni lo escrito en él.
  if (sesion.isError && !sesion.data) {
    return (
      <TarjetaDeAcceso titulo="No pudimos abrir el panel">
        <Aviso tono="error">{mensajeDe(sesion.error)}</Aviso>
        <Boton alHacerClic={() => void sesion.refetch()}>Reintentar</Boton>
      </TarjetaDeAcceso>
    );
  }
  const estado = sesion.data;
  if (estado === null) return <Login />;
  return <ConSesion sesionId={estado.sesionId}>{pantallaDe(estado, children)}</ConSesion>;
}
