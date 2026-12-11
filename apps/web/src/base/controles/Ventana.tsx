// Ventana encima de la pantalla (0028): fondo velado, el contenido en una tarjeta y Escape para
// cerrarla. Al abrirse toma el foco, para que el lector de pantalla y el teclado empiecen ahí.
import { useEffect, useRef, type ReactNode } from "react";
import estilos from "./Ventana.module.css";

interface Props {
  /** El id del título de adentro: nombra la ventana. */
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}

export function Ventana({ titulo, alCerrar, children }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const cerrar = useRef(alCerrar);
  useEffect(() => {
    cerrar.current = alCerrar;
  });
  useEffect(() => {
    caja.current?.focus();
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") cerrar.current();
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
    };
  }, []);
  return (
    <div className={estilos.fondo}>
      <div
        ref={caja}
        className={estilos.ventana}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titulo}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
