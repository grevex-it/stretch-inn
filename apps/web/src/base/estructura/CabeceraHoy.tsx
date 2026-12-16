import type { DiaDeAsistencia, PaginaDeImpagas } from "@app/contratos";
import { pesos } from "../controles/ListaRemota.tsx";
import type { Turno } from "./estado-de-clase.ts";
import { icono, RELOJ, GRUPO, FALTA, RECUPERA, PLATA } from "./iconos-de-hoy.tsx";
import estilos from "./Inicio.module.css";

interface Props {
  hoy: string;
  turnos?: Turno[];
  dia?: DiaDeAsistencia | undefined;
  cuotas?: PaginaDeImpagas | undefined;
  parcial?: boolean;
}

export function CabeceraHoy({ hoy, turnos, dia, cuotas, parcial }: Props) {
  const fecha = fechaLarga(hoy);
  const activas = parcial ? undefined : turnos?.filter((t) => !t.cancelada);
  const inscriptos = activas?.reduce((n, t) => n + t.inscriptos, 0);
  return (
    <header className={estilos.cabecera}>
      <div>
        <h1 id="titulo-inicio">Hoy</h1>
        <time dateTime={hoy}>{fecha}</time>
      </div>
      {turnos && (
        <dl>
          {activas && (
            <div>
              <dt>{icono(RELOJ)}Clases</dt>
              <dd>{activas.length}</dd>
            </div>
          )}
          {dia && inscriptos !== undefined && (
            <div title="Inscripciones menos ausencias avisadas más recuperaciones">
              <dt>{icono(GRUPO)}Vienen</dt>
              <dd>{Math.max(0, inscriptos - dia.faltan.total + dia.recuperan.total)}</dd>
            </div>
          )}
          {dia && (
            <>
              <div>
                <dt>{icono(FALTA)}Faltan</dt>
                <dd>{dia.faltan.total}</dd>
              </div>
              <div>
                <dt>{icono(RECUPERA)}Recuperan</dt>
                <dd>{dia.recuperan.total}</dd>
              </div>
            </>
          )}
          {cuotas && (
            <div>
              <dt>{icono(PLATA)}A cobrar</dt>
              <dd>{pesos.format(cuotas.adeudado)}</dd>
            </div>
          )}
        </dl>
      )}
    </header>
  );
}

function fechaLarga(hoy: string) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })
    .format(new Date(hoy))
    .replace(",", "");
}
