// Decide qué ve la persona según su sesión: entrar, cambiar la clave temporal, elegir centro o el
// panel. Es experiencia de usuario: la seguridad la aplica la API en cada pedido.
import type { EstadoDeSesion } from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CambiarClave } from "./acceso/CambiarClave.tsx";
import { ElegirCentro } from "./acceso/ElegirCentro.tsx";
import { Login } from "./acceso/Login.tsx";
import { SesionCambiada } from "./acceso/SesionCambiada.tsx";
import { TarjetaDeAcceso } from "./acceso/TarjetaDeAcceso.tsx";
import { Aviso, mensajeDe } from "./controles/Aviso.tsx";
import { Boton } from "./controles/Boton.tsx";
import { descartarCambios } from "./consultas.ts";
import { ContextoDelOrigen, type OrigenDelPanel } from "./origen.ts";
import {
  CLAVE_DE_SESION,
  conservaContexto,
  esperarMontaje,
  perteneceA,
  reintentarConfirmacion,
  transicionDe,
  useTransicion,
} from "./recarga-sesion.ts";
import { useSesion } from "./sesion.ts";

/** El montaje y todas sus operaciones llevan el mismo origen hasta que se descartan. */
function Montaje({ clave, children }: { clave: OrigenDelPanel["clave"]; children: ReactNode }) {
  const cliente = useQueryClient();
  const [origen] = useState(() => {
    const [sesionId, centroId, revision] = clave;
    let desmontaje = new AbortController();
    const origen = {
      clave,
      sesionId,
      centroId,
      activo: () =>
        !desmontaje.signal.aborted &&
        transicionDe(cliente).revision === revision &&
        perteneceA(origen, cliente.getQueryData(CLAVE_DE_SESION)),
      vigente: () => origen.activo() && transicionDe(cliente).fase === "lista",
      esperarConfirmacion: () => esperarMontaje(cliente, origen.activo, desmontaje.signal),
      montar: () => {
        if (desmontaje.signal.aborted) desmontaje = new AbortController();
        const ciclo = desmontaje;
        return () => {
          ciclo.abort();
        };
      },
    };
    return origen;
  });
  useLayoutEffect(() => origen.montar(), [origen]);
  return <ContextoDelOrigen.Provider value={origen}>{children}</ContextoDelOrigen.Provider>;
}

function ConSesion({ clave, children }: { clave: OrigenDelPanel["clave"]; children: ReactNode }) {
  const [sesionId, centroId, revision] = clave;
  const [montada, setMontada] = useState(sesionId);
  const [anterior, setAnterior] = useState({ centroId, revision });
  const { ambito } = useTransicion();
  const [aviso, setAviso] = useState<string | null>(null);
  if (anterior.centroId !== centroId || anterior.revision !== revision) {
    setAnterior({ centroId, revision });
    const mismoCentro = anterior.centroId === centroId;
    const contexto = mismoCentro && ambito === "sede" ? "la sede" : "el centro";
    setAviso(anterior.centroId === null ? null : contexto);
  }
  if (montada !== sesionId) {
    return (
      <SesionCambiada
        alSeguir={() => {
          setMontada(sesionId);
          setAviso(null);
        }}
      />
    );
  }
  return (
    <Montaje key={JSON.stringify(clave)} clave={clave}>
      {aviso && (
        <Aviso tono="alerta">Actualizamos {aviso}. Se descartaron los cambios pendientes.</Aviso>
      )}
      {children}
    </Montaje>
  );
}

/** Al cambiar el montaje se borra su caché antes de volver a habilitar el trabajo. */
function useDescartarSiCambia(estado: EstadoDeSesion | null | undefined, revision: number) {
  const cliente = useQueryClient();
  const vista = useRef<string | undefined>(undefined);
  const clave: OrigenDelPanel["clave"] | undefined = estado
    ? [estado.sesionId, estado.centroActivo?.id ?? null, revision]
    : undefined;
  const id = clave && JSON.stringify(clave);
  useLayoutEffect(() => {
    if (estado === undefined) return;
    const antes = vista.current;
    vista.current = id;
    if (antes === undefined || antes === id) return;
    cliente.removeQueries({
      predicate: (consulta) => JSON.stringify(consulta.queryKey.at(-1)) === antes,
    });
    descartarCambios(cliente);
  }, [cliente, estado, id]);
  return clave;
}

function pantallaDe(estado: EstadoDeSesion, panel: ReactNode): ReactNode {
  if (estado.debeCambiarClave) return <CambiarClave />;
  if (estado.centroActivo === null) return <ElegirCentro centros={estado.centros} />;
  return panel;
}

function ConfirmandoContexto() {
  const cliente = useQueryClient();
  const { fase, falla, ambito } = useTransicion();
  return (
    <TarjetaDeAcceso titulo={ambito === "sede" ? "Confirmando la sede" : "Confirmando el centro"}>
      {fase === "fallo" ? (
        <>
          <Aviso tono="error">{mensajeDe(falla ?? null)}</Aviso>
          <Boton alHacerClic={() => void reintentarConfirmacion(cliente)}>Reintentar</Boton>
        </>
      ) : (
        <p role="status">Consultando la sesión…</p>
      )}
    </TarjetaDeAcceso>
  );
}

function RechazoDelSelector({ estado }: { estado: EstadoDeSesion | null | undefined }) {
  const { rechazo } = useTransicion();
  if (rechazo === undefined || !conservaContexto(rechazo, estado)) return null;
  return <Aviso tono="error">{mensajeDe(rechazo.error)}</Aviso>;
}

function Contenido({
  estado,
  clave,
  children,
}: {
  estado: EstadoDeSesion | null | undefined;
  clave: OrigenDelPanel["clave"] | undefined;
  children: ReactNode;
}) {
  if (estado === undefined) return null;
  if (estado === null) return <Login />;
  return clave && <ConSesion clave={clave}>{pantallaDe(estado, children)}</ConSesion>;
}

export function Puerta({ children }: { children: ReactNode }) {
  const sesion = useSesion();
  const transicion = useTransicion();
  const clave = useDescartarSiCambia(sesion.data, transicion.revision);
  const bloqueada = transicion.fase !== "lista";
  if (sesion.isPending && !bloqueada) {
    return <TarjetaDeAcceso titulo="Cargando…">{null}</TarjetaDeAcceso>;
  }
  // Con una sesión ya leída, una recarga fallida no desmonta el panel ni lo escrito en él.
  if (sesion.isError && !sesion.data && !bloqueada) {
    return (
      <TarjetaDeAcceso titulo="No pudimos abrir el panel">
        <Aviso tono="error">{mensajeDe(sesion.error)}</Aviso>
        <Boton alHacerClic={() => void sesion.refetch()}>Reintentar</Boton>
      </TarjetaDeAcceso>
    );
  }
  const estado = sesion.data;
  return (
    <>
      {bloqueada && <ConfirmandoContexto />}
      <div hidden={bloqueada} inert={bloqueada}>
        {!bloqueada && <RechazoDelSelector estado={estado} />}
        <Contenido estado={estado} clave={clave}>
          {children}
        </Contenido>
      </div>
    </>
  );
}
