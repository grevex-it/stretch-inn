// Buscador de alumnos, como en el diseño (0028): filtra mientras se escribe, como en las apps
// conocidas, y espera a que se deje de tipear (300ms) para no pedir una lista por cada letra.
// «Filtrar» abre las opciones (por ahora, mostrar las bajas). El «+» suma un alumno.
import { useEffect, useRef, useState, type ReactNode } from "react";
import estilos from "./Buscador.module.css";

const ESPERA_MS = 300;

interface Props {
  conBajas: boolean;
  /** Cuántos alumnos hay, para decirlo en el campo; sin el dato, no se dice. */
  total: number | undefined;
  alBuscar: (texto: string) => void;
  alCambiarBajas: (conBajas: boolean) => void;
  /** El botón «+», si la persona puede sumar alumnos. */
  sumar?: ReactNode;
}

function useBusquedaDiferida(texto: string, alBuscar: (texto: string) => void) {
  const enviado = useRef("");
  useEffect(() => {
    const limpio = texto.trim();
    if (limpio === enviado.current) return;
    const espera = setTimeout(() => {
      enviado.current = limpio;
      alBuscar(limpio);
    }, ESPERA_MS);
    return () => {
      clearTimeout(espera);
    };
  }, [texto, alBuscar]);
}

function Trazo({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function Bajas({ conBajas, alCambiar }: { conBajas: boolean; alCambiar: (si: boolean) => void }) {
  return (
    <label className={estilos.bajas}>
      <input
        type="checkbox"
        className={estilos.casilla}
        checked={conBajas}
        onChange={(evento) => {
          alCambiar(evento.target.checked);
        }}
      />
      Mostrar bajas
    </label>
  );
}

export function Buscador({ conBajas, total, alBuscar, alCambiarBajas, sumar }: Props) {
  const [texto, setTexto] = useState("");
  const [filtros, setFiltros] = useState(conBajas);
  useBusquedaDiferida(texto, alBuscar);
  const cuantos = total === undefined ? "" : ` entre ${String(total)} alumnos`;
  return (
    <div className={estilos.buscador}>
      <div className={estilos.fila}>
        <label className={estilos.campo}>
          <span className={estilos.oculto}>Buscar</span>
          <Trazo d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-3.5-3.5" />
          <input
            type="search"
            className={estilos.entrada}
            value={texto}
            autoComplete="off"
            placeholder={`Buscar${cuantos} por nombre, DNI o teléfono`}
            onChange={(evento) => {
              setTexto(evento.target.value);
            }}
          />
        </label>
        <button
          type="button"
          className={estilos.filtrar}
          aria-label="Filtrar"
          title="Filtrar"
          aria-expanded={filtros}
          onClick={() => {
            setFiltros(!filtros);
          }}
        >
          <Trazo d="M4 6h16M7 12h10M10 18h4" />
        </button>
        {sumar}
      </div>
      {filtros && <Bajas conBajas={conBajas} alCambiar={alCambiarBajas} />}
    </div>
  );
}
