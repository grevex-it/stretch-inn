// La grilla del horario fijo (0028): una columna por día y una fila por hora. Cada clase muestra su
// nombre, «8/8 · llena» y una barra (verde con lugar, ámbar llena: el texto acompaña al color). Con
// agenda.gestionar, un hueco ofrece crear la clase ese día y a esa hora.
import type { Clase } from "@app/contratos";
import { Icono } from "../../base/estructura/Iconos.tsx";
import { DIAS, DIAS_CORTOS, estaLlena, type Horario } from "./horario.ts";
import estilos from "./HorarioFijo.module.css";

/** Lo elegido en la grilla: una clase o un hueco donde crear una. */
export type Eleccion = { clase: string } | { dia: number; hora: string };

interface Props {
  horario: Horario;
  gestionar: boolean;
  eleccion: Eleccion | undefined;
  alElegir: (eleccion: Eleccion) => void;
}

export function GrillaDeHorario({ horario, gestionar, eleccion, alElegir }: Props) {
  return (
    <table className={estilos.grilla} role="grid" aria-label="Horario fijo">
      <thead>
        <tr>
          <th scope="col" className={estilos.esquina} />
          {horario.dias.map((dia) => (
            <th key={dia} scope="col">
              {DIAS_CORTOS[dia - 1]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {horario.horas.map((hora) => (
          <tr key={hora}>
            <th scope="row">{hora}</th>
            {horario.dias.map((dia) => (
              <td key={dia}>
                <Celda
                  clases={horario.clasesEn(dia, hora)}
                  dia={dia}
                  hora={hora}
                  gestionar={gestionar}
                  eleccion={eleccion}
                  alElegir={alElegir}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Celda({
  clases,
  dia,
  hora,
  gestionar,
  eleccion,
  alElegir,
}: { clases: Clase[]; dia: number; hora: string } & Omit<Props, "horario">) {
  if (clases.length > 0)
    return (
      <div className={estilos.celda}>
        {clases.map((clase) => (
          <ClaseDeLaGrilla
            key={clase.id}
            clase={clase}
            hora={hora}
            elegida={eleccion !== undefined && "clase" in eleccion && eleccion.clase === clase.id}
            alElegir={() => {
              alElegir({ clase: clase.id });
            }}
          />
        ))}
      </div>
    );
  if (!gestionar) return <div className={estilos.vacio} aria-hidden="true" />;
  const elegido =
    eleccion !== undefined && "dia" in eleccion && eleccion.dia === dia && eleccion.hora === hora;
  return (
    <button
      type="button"
      className={estilos.hueco}
      aria-label={`Nueva clase el ${DIAS[dia - 1] ?? ""} a las ${hora}`}
      aria-pressed={elegido}
      onClick={() => {
        alElegir({ dia, hora });
      }}
    >
      <Icono nombre="mas" />
    </button>
  );
}

function ClaseDeLaGrilla({
  clase,
  hora,
  elegida,
  alElegir,
}: {
  clase: Clase;
  hora: string;
  elegida: boolean;
  alElegir: () => void;
}) {
  const llena = estaLlena(clase);
  const parte = clase.cupo === 0 ? 0 : Math.min(100, (clase.inscriptos * 100) / clase.cupo);
  const lugares = `${String(clase.inscriptos)} de ${String(clase.cupo)}${llena ? ", llena" : ""}`;
  return (
    <button
      type="button"
      className={estilos.clase}
      title={clase.nombre}
      data-llena={llena}
      aria-pressed={elegida}
      aria-label={`${clase.nombre}, ${DIAS[clase.dia - 1] ?? ""} ${hora}: ${lugares}`}
      onClick={alElegir}
    >
      <span className={estilos.nombre}>{clase.nombre}</span>
      <span className={estilos.cuenta}>
        {`${String(clase.inscriptos)}/${String(clase.cupo)}`}
        {llena && " · llena"}
      </span>
      <span className={estilos.barra}>
        <span
          className={llena ? `${estilos.relleno} ${estilos.llena}` : estilos.relleno}
          style={{ inlineSize: `${String(parte)}%` }}
        />
      </span>
    </button>
  );
}
