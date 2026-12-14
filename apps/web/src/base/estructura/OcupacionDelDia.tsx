// Ocupación del día (0028): una barra por clase no cancelada, con los lugares ocupados arriba y la
// hora abajo. La que está en curso va marcada; las terminadas, apagadas. El número acompaña al
// color: el tono nunca es la única señal.
import estilos from "./OcupacionDelDia.module.css";
import type { EstadoDeClase, Turno } from "./estado-de-clase.ts";

interface Props {
  turnos: Turno[];
  estados: Map<string, EstadoDeClase>;
  hora: (turno: Turno) => string;
}

export function OcupacionDelDia({ turnos, estados, hora }: Props) {
  const activas = turnos.filter((turno) => !turno.cancelada);
  if (activas.length === 0) return null;
  return (
    <section className={estilos.grafico} aria-labelledby="ocupacion-del-dia">
      <h3 id="ocupacion-del-dia" className={estilos.titulo}>
        Ocupación del día
      </h3>
      <ol className={estilos.barras}>
        {activas.map((turno) => (
          <Barra
            key={turno.id}
            turno={turno}
            hora={hora(turno)}
            estado={estados.get(turno.id) ?? "despues"}
          />
        ))}
      </ol>
    </section>
  );
}

function tono(turno: Turno, estado: EstadoDeClase): string {
  if (estado === "terminada") return estilos.terminada ?? "";
  if (turno.inscriptos >= turno.cupo) return estilos.llena ?? "";
  if (turno.inscriptos * 10 >= turno.cupo * 7) return estilos.buena ?? "";
  return estilos.floja ?? "";
}

function Barra({ turno, hora, estado }: { turno: Turno; hora: string; estado: EstadoDeClase }) {
  const parte = turno.cupo === 0 ? 0 : Math.min(1, turno.inscriptos / turno.cupo);
  const lugares = `${String(turno.inscriptos)} de ${String(turno.cupo)} lugares`;
  const ahora = estado === "ahora";
  return (
    <li
      className={ahora ? `${estilos.barra} ${estilos.ahora}` : estilos.barra}
      aria-label={`${hora} · ${turno.nombre}: ${lugares}`}
      aria-current={ahora ? "time" : undefined}
      title={`${hora} · ${turno.nombre} · ${lugares}`}
    >
      <span className={estilos.cuenta} aria-hidden="true">
        {`${String(turno.inscriptos)}/${String(turno.cupo)}`}
      </span>
      <span className={estilos.columna} aria-hidden="true">
        <span
          className={`${estilos.relleno} ${tono(turno, estado)}`}
          style={{ blockSize: `${String(parte * 100)}%` }}
        />
      </span>
      <span className={estilos.hora} aria-hidden="true">
        {hora}
      </span>
    </li>
  );
}
