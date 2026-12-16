// Una fila de Hoy que se despliega (0028): título, detalle y cantidad, y al tocarla, la lista:
// tres a la vista y «Ver N más» para el resto.
import { useId, useState, type ReactNode } from "react";
import estilos from "./FilaDesplegable.module.css";

export interface Renglon {
  id: string;
  principal: string;
  secundario: string;
}

const A_LA_VISTA = 3;

interface Props {
  titulo: string;
  detalle: string;
  cantidad: string;
  renglones?: Renglon[];
  children?: ReactNode;
  icono: ReactNode;
  tono?: "cobro" | "pago" | "ausencia" | "azul" | "aviso";
}

export function FilaDesplegable({
  titulo,
  detalle,
  cantidad,
  renglones,
  icono,
  tono,
  children,
}: Props) {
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
        <span data-tono={tono} className={estilos.icono} aria-hidden="true">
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
      {abierta &&
        (renglones ? <Lista id={lista} renglones={renglones} /> : <div id={lista}>{children}</div>)}
    </div>
  );
}

function Lista({ id, renglones }: { id: string; renglones: Renglon[] }) {
  const [todos, setTodos] = useState(false);
  const resto = renglones.length - A_LA_VISTA;
  const visibles = todos ? renglones : renglones.slice(0, A_LA_VISTA);
  return (
    <div id={id}>
      <ul className={estilos.lista}>
        {visibles.map((renglon) => (
          <li key={renglon.id}>
            <span>{renglon.principal}</span>
            <span className={estilos.secundario}>{renglon.secundario}</span>
          </li>
        ))}
      </ul>
      {resto > 0 && (
        <button
          type="button"
          className={estilos.verMas}
          aria-expanded={todos}
          onClick={() => {
            setTodos(!todos);
          }}
        >
          {todos ? "Ver menos" : `Ver ${String(resto)} más`}
        </button>
      )}
    </div>
  );
}
