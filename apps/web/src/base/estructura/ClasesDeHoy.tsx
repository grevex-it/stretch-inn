// Clases de hoy (0028): cada una con su estado (terminada, ahora, sigue, cancelada), su ocupación
// y el enlace a su planilla. ProximasDeHoy permite desplegar el resto del día.
import type { DiaDeAsistencia, PaginaDeOcurrencias } from "@app/contratos";
import { Link } from "@tanstack/react-router";
import { Boton } from "../controles/Boton.tsx";
import estilos from "./ClasesDeHoy.module.css";
import { ProximasDeHoy } from "./ProximasDeHoy.tsx";
import { partesDelDia, type EstadoDeClase, type Turno } from "./estado-de-clase.ts";

export type Destino = { centro: string; sede: string; tomaAsistencia: boolean };

const ETIQUETAS: Record<EstadoDeClase, string | null> = {
  cancelada: "Cancelada",
  terminada: "Terminada",
  ahora: "Ahora",
  sigue: "Sigue",
  despues: null,
};

interface Props {
  estados: Map<string, EstadoDeClase>;
  dia: DiaDeAsistencia | undefined;
  datos: PaginaDeOcurrencias;
  turnos: Turno[];
  alIrA: (pagina: number) => void;
  zona: string;
  destino: Destino | null;
}

export function ClasesDeHoy({ estados, dia, datos, turnos, alIrA, zona, destino }: Props) {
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
          claseDeLista={estilos.lista ?? ""}
          clase={(turno) => (
            <ClaseDeHoy
              key={turno.id}
              dia={dia}
              turno={turno}
              hora={hora.format(new Date(turno.empiezaEn))}
              estado={estados.get(turno.id) ?? "despues"}
              destacada={turno.id === destacada?.id}
              destino={destino}
            />
          )}
        />
      )}
      <PaginasDeHoy pagina={datos.pagina} puedeSeguir={puedeSeguir} alIrA={alIrA} />
    </>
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
  dia,
  turno,
  hora,
  estado,
  destacada,
  destino,
}: {
  dia: DiaDeAsistencia | undefined;
  turno: Turno;
  hora: string;
  estado: EstadoDeClase;
  destacada: boolean;
  destino: Destino | null;
}) {
  const accion = accionDe(destino, turno);
  const etiqueta = ETIQUETAS[estado];
  const clases = [estilos.turno, destacada ? estilos.destacada : "", estilos[estado] ?? ""];
  return (
    <li className={clases.join(" ")}>
      <div className={estilos.cuando}>
        <time className={estilos.hora} dateTime={turno.empiezaEn}>
          {hora}
        </time>

        {etiqueta !== null && (
          <span className={`${estilos.estado} ${estilos[`estado-${estado}`] ?? ""}`}>
            {etiqueta}
          </span>
        )}
      </div>
      <div className={estilos.clase}>
        <h3>{turno.nombre}</h3>
        <Profe nombre={turno.profe} />
        {dia && !turno.cancelada && <Avisos dia={dia} id={turno.id} />}
      </div>
      <Ocupacion turno={turno} />
      {destino && (
        <Link
          className={estilos.accion}
          title={accion}
          to="/asistencia"
          search={{ planilla: turno.id, centro: destino.centro, sede: destino.sede }}
          aria-label={`${accion} de ${turno.nombre} a las ${hora}`}
        />
      )}
    </li>
  );
}

function Avisos({ dia, id }: { dia: DiaDeAsistencia; id: string }) {
  return (
    <>
      {[dia.faltan, dia.recuperan].map((grupo, i) => {
        const lista = grupo.elementos.filter((a) => a.fechaId === id);
        const primero = lista[0];
        if (!primero) return null;
        const etiqueta = i === 0 ? "Falta" : "Recupera";
        return (
          <span
            key={etiqueta}
            className={i === 0 ? estilos.falta : estilos.recupera}
            title={etiqueta + " · " + lista.map((a) => a.nombre + " " + a.apellido).join(", ")}
          >
            {i === 0 ? "−" : "↻"} {primero.nombre} {primero.apellido.charAt(0)}.
            {lista.length > 1 ? " +" + String(lista.length - 1) : ""}
          </span>
        );
      })}
    </>
  );
}

function accionDe(destino: Destino | null, turno: Turno) {
  return destino?.tomaAsistencia && !turno.cancelada ? "Tomar asistencia" : "Ver planilla";
}
