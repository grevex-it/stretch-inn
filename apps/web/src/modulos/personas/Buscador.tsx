// Buscador de alumnos: filtra mientras se escribe, como en las apps conocidas. Espera a que se
// deje de tipear (300ms) para no pedir una lista por cada letra.
import { useEffect, useRef, useState } from "react";
import { Campo } from "../../base/controles/Campo.tsx";
import estilos from "./Buscador.module.css";

const ESPERA_MS = 300;

interface Props {
  conBajas: boolean;
  alBuscar: (texto: string) => void;
  alCambiarBajas: (conBajas: boolean) => void;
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

export function Buscador({ conBajas, alBuscar, alCambiarBajas }: Props) {
  const [texto, setTexto] = useState("");
  useBusquedaDiferida(texto, alBuscar);
  return (
    <div className={estilos.buscador}>
      <div className={estilos.campo}>
        <Campo
          etiqueta="Buscar"
          tipo="search"
          opcional
          valor={texto}
          alCambiar={setTexto}
          autoComplete="off"
          ayuda="Nombre, apellido, documento o teléfono."
        />
      </div>
      <label className={estilos.bajas}>
        <input
          type="checkbox"
          className={estilos.casilla}
          checked={conBajas}
          onChange={(evento) => {
            alCambiarBajas(evento.target.checked);
          }}
        />
        Mostrar bajas
      </label>
    </div>
  );
}
