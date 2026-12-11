// Botón: el principal en oliva, el secundario con borde (0018).
import type { ReactNode } from "react";
import estilos from "./Boton.module.css";

interface Props {
  children: ReactNode;
  variante?: "principal" | "secundario";
  tipo?: "button" | "submit";
  /** No se puede usar ahora. */
  deshabilitado?: boolean;
  /** Está haciendo lo que se le pidió: tampoco se puede tocar, y se anuncia. */
  ocupado?: boolean;
  "aria-expanded"?: boolean;
  "aria-pressed"?: boolean;
  /** El nombre que se anuncia cuando el botón muestra solo un símbolo. */
  etiqueta?: string;
  alHacerClic?: () => void;
}

export function Boton({
  children,
  variante = "principal",
  tipo = "button",
  deshabilitado = false,
  ocupado = false,
  "aria-expanded": expandido,
  "aria-pressed": presionado,
  etiqueta,
  alHacerClic,
}: Props) {
  return (
    <button
      type={tipo}
      className={`${estilos.boton} ${estilos[variante]}`}
      disabled={deshabilitado || ocupado}
      aria-busy={ocupado || undefined}
      aria-expanded={expandido}
      aria-pressed={presionado}
      aria-label={etiqueta}
      onClick={alHacerClic}
    >
      {children}
    </button>
  );
}
