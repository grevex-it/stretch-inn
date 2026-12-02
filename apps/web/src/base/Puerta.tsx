// Decide qué ve la persona según su sesión: entrar, cambiar la clave temporal, elegir centro o el
// panel. Es experiencia de usuario: la seguridad la aplica la API en cada pedido.
import type { EstadoDeSesion } from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";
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
  const cliente = useQueryClient();
  // Al dejar de ser esta la sesión (hay otra, o ninguna), lo que no llegó a salir no sale nunca.
  useLayoutEffect(
    () => () => {
      descartarCambios(cliente);
    },
    [cliente, sesionId],
  );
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

function pantallaDe(estado: EstadoDeSesion, panel: ReactNode): ReactNode {
  if (estado.debeCambiarClave) return <CambiarClave />;
  if (estado.centroActivo === null) return <ElegirCentro centros={estado.centros} />;
  return panel;
}

export function Puerta({ children }: { children: ReactNode }) {
  const sesion = useSesion();
  if (sesion.isPending) {
    return <TarjetaDeAcceso titulo="Cargando…">{null}</TarjetaDeAcceso>;
  }
  if (sesion.isError) {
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
