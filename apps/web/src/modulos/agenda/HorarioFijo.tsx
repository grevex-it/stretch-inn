import { Hoja } from "../../base/controles/Hoja.tsx";
import type { Clase } from "@app/contratos";
import { useState } from "react";
import { useClasesDeLaSede } from "./clases-de-la-sede.ts";
import { EditarClase } from "./EditarClase.tsx";
import { GrillaDeHorario, type Eleccion } from "./GrillaDeHorario.tsx";
import { DIAS, horarioDe } from "./horario.ts";
import estilos from "./HorarioFijo.module.css";
import { PanelDeClase } from "./PanelDeClase.tsx";

export function HorarioFijo({ sede, gestionar }: { sede: string; gestionar: boolean }) {
  const consulta = useClasesDeLaSede(sede);
  const [eleccion, elegir] = useState<Eleccion>();

  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <p role="alert">No se pudo cargar el horario.</p>;
  const clases = consulta.data;
  const horario = horarioDe(clases);
  return (
    <div className={estilos.horario}>
      <div className={estilos.cuerpo}>
        <div className={estilos.tarjeta}>
          {horario.horas.length === 0 && !gestionar ? (
            <p>La sede todavía no tiene clases.</p>
          ) : (
            <GrillaDeHorario
              horario={horario.horas.length === 0 ? { ...horario, horas: ["08:00"] } : horario}
              gestionar={gestionar}
              eleccion={eleccion}
              alElegir={elegir}
            />
          )}
        </div>
        {eleccion && ("dia" in eleccion || clases.some((c) => c.id === eleccion.clase)) && (
          <Hoja
            titulo={"dia" in eleccion ? "Agregar al horario" : "Detalle de clase"}
            alCerrar={() => {
              elegir(undefined);
            }}
          >
            <Elegido eleccion={eleccion} clases={clases} sede={sede} gestionar={gestionar} />
          </Hoja>
        )}{" "}
      </div>
    </div>
  );
}
function Elegido({
  eleccion,
  clases,
  sede,
  gestionar,
}: {
  eleccion: Eleccion;
  clases: Clase[];
  sede: string;
  gestionar: boolean;
}) {
  if ("dia" in eleccion)
    return (
      <section className={estilos.nueva} aria-labelledby="nueva-clase">
        <h2 id="nueva-clase" className={estilos.tituloNueva}>
          Nueva clase
        </h2>
        <p
          className={estilos.pista}
        >{`El ${DIAS[eleccion.dia - 1] ?? ""} a las ${eleccion.hora}`}</p>
        <EditarClase
          key={`${String(eleccion.dia)} ${eleccion.hora}`}
          sede={sede}
          dia={eleccion.dia}
          hora={eleccion.hora}
        />
      </section>
    );
  const clase = clases.find((una) => una.id === eleccion.clase);
  if (clase === undefined) return null;
  return <PanelDeClase key={clase.id} clase={clase} gestionar={gestionar} />;
}
