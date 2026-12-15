// Clases de hoy (0028): cada una con su estado (terminada, ahora, sigue, cancelada), su ocupación
// y el enlace a su planilla. La que está en curso, o si no la que sigue, lleva la acción principal.
// A la vista quedan esa y las dos siguientes; las anteriores y las que vienen después, con un botón.
import type { PaginaDeOcurrencias } from "@app/contratos";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Boton } from "../controles/Boton.tsx";
import estilos from "./ClasesDeHoy.module.css";
import { OcupacionDelDia } from "./OcupacionDelDia.tsx";
import {
  estadosDeClases,
  partesDelDia,
  type EstadoDeClase,
  type PartesDelDia,
  type Turno,
} from "./estado-de-clase.ts";

export type Destino = { centro: string; sede: string; tomaAsistencia: boolean };

const ETIQUETAS: Record<EstadoDeClase, string | null> = {
  cancelada: "Cancelada",
  terminada: "Terminada",
  ahora: "Ahora",
  sigue: "Sigue",
  despues: null,
};

interface Props {
  datos: PaginaDeOcurrencias;
  turnos: Turno[];
  alIrA: (pagina: number) => void;
  zona: string;
  destino: Destino | null;
}

export function ClasesDeHoy({ datos, turnos, alIrA, zona, destino }: Props) {
  const estados = estadosDeClases(turnos, new Date().toISOString());
  const destacada =
    turnos.find((turno) => estados.get(turno.id) === "ahora") ??
    turnos.find((turno) => estados.get(turno.id) === "sigue");
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const puedeSeguir =
    turnos.length === datos.porPagina && datos.pagina * datos.porPagina < datos.total;
  return (
    <>
      {turnos.length === 0 ? (
        <p>{datos.pagina === 1 ? "No hay clases para hoy." : "No hay más clases para hoy."}</p>
      ) : (
        <ProximasDeHoy
          partes={partesDelDia(turnos, estados)}
          clase={(turno) => (
            <ClaseDeHoy
              key={turno.id}
              turno={turno}
              hora={hora.format(new Date(turno.empiezaEn))}
              estado={estados.get(turno.id) ?? "despues"}
              destacada={turno.id === destacada?.id}
              destino={destino}
            />
          )}
        />
      )}
      <OcupacionDelDia
        turnos={turnos}
        estados={estados}
        hora={(turno) => hora.format(new Date(turno.empiezaEn))}
      />
      <PaginasDeHoy pagina={datos.pagina} puedeSeguir={puedeSeguir} alIrA={alIrA} />
    </>
  );
}

/** A la vista, la clase de ahora (o la que sigue) y las dos siguientes; el resto, con un botón. */
function ProximasDeHoy({
  partes,
  clase,
}: {
  partes: PartesDelDia;
  clase: (turno: Turno) => ReactNode;
}) {
  const [conAnteriores, setConAnteriores] = useState(false);
  const [conSiguientes, setConSiguientes] = useState(false);
  const { anteriores, proximas, siguientes } = partes;
  const visibles = [
    ...(conAnteriores ? anteriores : []),
    ...proximas,
    ...(conSiguientes ? siguientes : []),
  ];
  return (
    <>
      {anteriores.length > 0 && (
        <Desplegar abierto={conAnteriores} alCambiar={setConAnteriores}>
          {conAnteriores
            ? "Ocultar clases anteriores"
            : `Ver clases anteriores (${String(anteriores.length)})`}
        </Desplegar>
      )}
      {visibles.length === 0 ? (
        <p>Ya terminaron las clases de hoy.</p>
      ) : (
        <ul className={estilos.lista} aria-labelledby="clases-de-hoy">
          {visibles.map(clase)}
        </ul>
      )}
      {siguientes.length > 0 && (
        <Desplegar abierto={conSiguientes} alCambiar={setConSiguientes}>
          {conSiguientes
            ? "Ocultar las siguientes"
            : `Ver ${String(siguientes.length)} ${siguientes.length === 1 ? "clase" : "clases"} más`}
        </Desplegar>
      )}
    </>
  );
}

function Desplegar({
  abierto,
  alCambiar,
  children,
}: {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className={estilos.desplegar}>
      <Boton
        variante="secundario"
        aria-expanded={abierto}
        alHacerClic={() => {
          alCambiar(!abierto);
        }}
      >
        {children}
      </Boton>
    </div>
  );
}

function PaginasDeHoy({
  pagina,
  puedeSeguir,
  alIrA,
}: {
  pagina: number;
  puedeSeguir: boolean;
  alIrA: (pagina: number) => void;
}) {
  if (pagina === 1 && !puedeSeguir) return null;
  return (
    <div className={estilos.paginas}>
      <Boton
        variante="secundario"
        deshabilitado={pagina === 1}
        alHacerClic={() => {
          alIrA(pagina - 1);
        }}
      >
        Anterior
      </Boton>
      <Boton
        variante="secundario"
        deshabilitado={!puedeSeguir}
        alHacerClic={() => {
          alIrA(pagina + 1);
        }}
      >
        Siguiente
      </Boton>
    </div>
  );
}

/** Quién da la clase: sus iniciales y su nombre; nada si no tiene profe. */
function Profe({ nombre }: { nombre: string | null }) {
  if (nombre === null) return null;
  return (
    <span className={estilos.profe}>
      <span className={estilos.iniciales} aria-hidden="true">
        {iniciales(nombre)}
      </span>
      {nombre}
    </span>
  );
}

function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

function Ocupacion({ turno }: { turno: Turno }) {
  const lugares = `${String(turno.inscriptos)} de ${String(turno.cupo)} lugares`;
  const parte = turno.cupo === 0 ? 0 : Math.min(1, turno.inscriptos / turno.cupo);
  return (
    <div className={estilos.ocupacion}>
      <div className={estilos.barra} role="img" aria-label={lugares} title={lugares}>
        <div className={estilos.relleno} style={{ inlineSize: `${String(parte * 100)}%` }} />
      </div>
      <span aria-hidden="true">{`${String(turno.inscriptos)}/${String(turno.cupo)}`}</span>
    </div>
  );
}

function ClaseDeHoy({
  turno,
  hora,
  estado,
  destacada,
  destino,
}: {
  turno: Turno;
  hora: string;
  estado: EstadoDeClase;
  destacada: boolean;
  destino: Destino | null;
}) {
  const accion = destino?.tomaAsistencia && !turno.cancelada ? "Tomar asistencia" : "Ver planilla";
  const etiqueta = ETIQUETAS[estado];
  const clases = [estilos.turno, destacada ? estilos.destacada : "", estilos[estado] ?? ""];
  return (
    <li className={clases.join(" ")}>
      <time className={estilos.hora} dateTime={turno.empiezaEn}>
        {hora}
      </time>
      <div className={estilos.clase}>
        {etiqueta !== null && (
          <span className={`${estilos.estado} ${estilos[`estado-${estado}`] ?? ""}`}>
            {etiqueta}
          </span>
        )}
        <h3>{turno.nombre}</h3>
        <Profe nombre={turno.profe} />
      </div>
      <Ocupacion turno={turno} />
      {destino && (
        <Link
          className={destacada ? `${estilos.accion} ${estilos.principal}` : estilos.accion}
          to="/asistencia"
          search={{ planilla: turno.id, centro: destino.centro, sede: destino.sede }}
          aria-label={`${accion} de ${turno.nombre} a las ${hora}`}
        >
          {accion}
        </Link>
      )}
    </li>
  );
}
