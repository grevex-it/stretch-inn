// Agenda en la compu (0028): el horario fijo de la sede en una grilla día × hora y, al costado
// (debajo si no hay ancho), el panel de lo elegido: una clase o un hueco donde crear una.
import type { Clase } from "@app/contratos";
import { useEffect, useRef, useState } from "react";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { useCamasDeSede } from "./CamasDeLaSede.tsx";
import { todasLasClases } from "./clases-de-la-sede.ts";
import { EditarClase } from "./EditarClase.tsx";
import { GrillaDeHorario, type Eleccion } from "./GrillaDeHorario.tsx";
import { DIAS, horarioDe, resumenDelHorario } from "./horario.ts";
import estilos from "./HorarioFijo.module.css";
import { PanelDeClase } from "./PanelDeClase.tsx";

export function HorarioFijo({ sede, gestionar }: { sede: string; gestionar: boolean }) {
  const consulta = useConsultaDelOrigen({
    queryKey: ["/agenda/clases", sede, "todas"],
    queryFn: (origen) => todasLasClases(sede, origen),
  });
  const camas = useCamasDeSede(sede).data?.camas ?? null;
  const [eleccion, elegir] = useState<Eleccion>();
  const lado = useRef<HTMLDivElement>(null);
  // Sin ancho para el costado, el panel queda debajo de la grilla: se lo trae a la vista.
  useEffect(() => {
    const caja = lado.current?.getBoundingClientRect();
    if (eleccion !== undefined && caja !== undefined && caja.top > window.innerHeight)
      window.scrollBy({ top: caja.top - window.innerHeight / 2, behavior: "smooth" });
  }, [eleccion]);
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <p role="alert">No se pudo cargar el horario.</p>;
  const clases = consulta.data;
  const horario = horarioDe(clases);
  return (
    <div className={estilos.horario}>
      <p className={estilos.leyenda}>
        <span className={estilos.conLugar}>Con lugar</span>
        <span className={estilos.conLlena}>Llena</span>
        <span>{resumenDelHorario(clases, camas)}</span>
      </p>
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
        <div ref={lado} className={estilos.lado}>
          <Elegido eleccion={eleccion} clases={clases} sede={sede} gestionar={gestionar} />
        </div>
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
  eleccion: Eleccion | undefined;
  clases: Clase[];
  sede: string;
  gestionar: boolean;
}) {
  if (eleccion === undefined)
    return (
      <p className={estilos.pista}>
        Tocá una clase para ver sus inscriptos{gestionar ? " o un hueco para crear una" : ""}.
      </p>
    );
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
