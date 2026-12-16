// Las clases de un día como pestañas (0028): hora, nombre y lugares ocupados; la elegida muestra su
// planilla debajo. Arranca en la clase en curso o en la que sigue; si ya terminaron, en la primera.
// Las flechas del teclado pasan de pestaña, como en el patrón de pestañas de ARIA.
import type { PaginaDeOcurrencias } from "@app/contratos";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Marcas } from "./lotes.ts";
import { Planilla } from "./Planilla.tsx";
import estilos from "./ClasesDelDia.module.css";

type Clase = PaginaDeOcurrencias["elementos"][number];

interface Props {
  clases: Clase[];
  zona: string;
  marcasDe: (fecha: string) => Marcas;
}

function primeraQueSigue(clases: Clase[]): string | undefined {
  const ahora = new Date().toISOString();
  return (clases.find((clase) => !clase.cancelada && clase.terminaEn > ahora) ?? clases[0])?.id;
}

function etiqueta(clase: Clase, hora: string) {
  const estado = clase.cancelada
    ? "cancelada"
    : `${String(clase.inscriptos)} de ${String(clase.cupo)} lugares`;
  return `${hora} · ${clase.nombre} · ${estado}`;
}

/** Qué pestaña está elegida y cómo se pasa a la de al lado con las flechas del teclado. */
function usePestanas(clases: Clase[]) {
  const [elegida, elegir] = useState(() => primeraQueSigue(clases));
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const mover = (evento: KeyboardEvent, indice: number) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -1, ArrowDown: 1 }[evento.key];
    if (paso === undefined) return;
    evento.preventDefault();
    const siguiente = (indice + paso + clases.length) % clases.length;
    const clase = clases[siguiente];
    if (!clase) return;
    elegir(clase.id);
    botones.current[siguiente]?.focus();
  };
  useEffect(() => {
    const activa = botones.current.find((b) => b?.getAttribute("aria-selected") === "true");
    const lista = activa?.parentElement;
    if (activa && lista && lista.scrollWidth > lista.clientWidth)
      lista.scrollLeft = activa.offsetLeft - (lista.clientWidth - activa.offsetWidth) / 2;
  }, [elegida]);
  return { elegida, elegir, botones, mover };
}

const formatoDeHora = (zona: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

export function ClasesDelDia({ clases, zona, marcasDe }: Props) {
  const { elegida, elegir, botones, mover } = usePestanas(clases);
  if (clases.length === 0) return <p>No hay clases este día.</p>;
  const formato = formatoDeHora(zona);
  const actual = clases.find((clase) => clase.id === elegida);
  return (
    <div className={estilos.distribucion}>
      <div className={estilos.clases}>
        <div className={estilos.rotulo}>
          Clases del día <span>{clases.length}</span>
        </div>
        <div className={estilos.pestanas} role="tablist" aria-label="Clases del día">
          {clases.map((clase, indice) => (
            <Pestana
              key={clase.id}
              clase={clase}
              hora={formato.format(new Date(clase.empiezaEn))}
              elegida={clase.id === elegida}
              marcas={marcasDe(clase.id)}
              guardar={(boton) => {
                botones.current[indice] = boton;
              }}
              alElegir={() => {
                elegir(clase.id);
              }}
              alMover={(evento) => {
                mover(evento, indice);
              }}
            />
          ))}
        </div>
      </div>
      {actual && <Panel actual={actual} marcasDe={marcasDe} />}
    </div>
  );
}

function Pestana({
  clase,
  hora,
  elegida,
  marcas,
  guardar,
  alElegir,
  alMover,
}: {
  clase: Clase;
  hora: string;
  elegida: boolean;
  marcas: Marcas;
  guardar: (boton: HTMLButtonElement | null) => void;
  alElegir: () => void;
  alMover: (evento: KeyboardEvent) => void;
}) {
  return (
    <button
      ref={guardar}
      type="button"
      role="tab"
      id={`pestana-${clase.id}`}
      aria-controls="planilla-del-dia"
      aria-selected={elegida}
      data-cancelada={clase.cancelada}
      aria-label={etiqueta(clase, hora)}
      tabIndex={elegida ? 0 : -1}
      className={estilos.pestana}
      onClick={alElegir}
      onKeyDown={alMover}
    >
      <span className={estilos.hora}>{hora}</span>
      <span className={estilos.nombre}>{clase.nombre}</span>
      {clase.profe && <span className={estilos.profe}>{clase.profe}</span>}
      <span className={estilos.detalle}>
        {clase.cancelada ? "Cancelada" : `${String(clase.inscriptos)}/${String(clase.cupo)}`}
      </span>
      <SinGuardar marcas={marcas} />
    </button>
  );
}

/** Una pestaña avisa si en su planilla quedó algo sin guardar. */
function SinGuardar({ marcas: { pendientes, guardando } }: { marcas: Marcas }) {
  if (guardando || pendientes.size === 0) return null;
  const cuantas = pendientes.size === 1 ? "1 marca" : `${String(pendientes.size)} marcas`;
  return <span className={estilos.sinGuardar}>{cuantas} sin guardar</span>;
}

function Panel({ actual, marcasDe }: { actual: Clase; marcasDe: Props["marcasDe"] }) {
  return (
    <div
      role="tabpanel"
      id="planilla-del-dia"
      aria-labelledby={`pestana-${actual.id}`}
      className={estilos.panel}
    >
      <Planilla
        key={actual.id}
        fecha={actual.id}
        nombre={actual.nombre}
        dia={actual.fecha}
        marcas={marcasDe(actual.id)}
        enfocar={false}
      />
    </div>
  );
}
