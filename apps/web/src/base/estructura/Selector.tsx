// Selector con etiqueta para el menú lateral del panel (centro y sede).
import { useId, type ReactNode } from "react";
import estilos from "./Selector.module.css";

interface Props {
  etiqueta: string;
  ocultarEtiqueta?: boolean;
  valor: string;
  opciones: { valor: string; texto: string }[];
  alCambiar: (valor: string) => void;
  deshabilitado?: boolean;
  /** Un ícono a la izquierda, dentro de la caja (la sede lleva el de ubicación). */
  icono?: ReactNode;
}

export function Selector({
  etiqueta,
  valor,
  opciones,
  alCambiar,
  deshabilitado = false,
  ocultarEtiqueta = false,
  icono,
}: Props) {
  const id = useId();
  return (
    <div className={estilos.selector}>
      <label className={estilos.etiqueta} htmlFor={id} hidden={ocultarEtiqueta}>
        {etiqueta}
      </label>
      <span className={estilos.caja}>
        {icono}
        <select
          id={id}
          aria-label={ocultarEtiqueta ? etiqueta : undefined}
          className={icono === undefined ? estilos.lista : `${estilos.lista} ${estilos.conIcono}`}
          value={valor}
          disabled={deshabilitado}
          onChange={(evento) => {
            alCambiar(evento.target.value);
          }}
        >
          {opciones.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.texto}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}
