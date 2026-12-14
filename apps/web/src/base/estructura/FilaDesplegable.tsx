// Una fila de Hoy que se despliega (0028): título, detalle y cantidad, y al tocarla, la lista.
import { useId, useState, type ReactNode } from "react";
import estilos from "./FilaDesplegable.module.css";

export interface Renglon {
  id: string;
  principal: string;
  secundario: string;
}

interface Props {
  titulo: string;
  detalle: string;
  cantidad: string;
  renglones: Renglon[];
  icono: ReactNode;
}

export function FilaDesplegable({ titulo, detalle, cantidad, renglones, icono }: Props) {
  const [abierta, setAbierta] = useState(false);
  const lista = useId();
  return (
    <div className={estilos.fila}>
      <button
        type="button"
        className={estilos.boton}
        aria-expanded={abierta}
        aria-controls={lista}
        onClick={() => {
          setAbierta(!abierta);
        }}
      >
        <span className={estilos.icono} aria-hidden="true">
          {icono}
        </span>
        <span className={estilos.textos}>
          <span className={estilos.titulo}>{titulo}</span>
          <span className={estilos.detalle}>{detalle}</span>
        </span>
        <span className={estilos.cantidad}>{cantidad}</span>
        <svg className={estilos.flecha} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {abierta && (
        <ul id={lista} className={estilos.lista}>
          {renglones.map((renglon) => (
            <li key={renglon.id}>
              <span>{renglon.principal}</span>
              <span className={estilos.secundario}>{renglon.secundario}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
