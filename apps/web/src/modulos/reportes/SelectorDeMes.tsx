// Elegir el mes con flechas, como en el diseño (0028). No hay mes siguiente al actual.
import { moverMes, nombreDelMes } from "./periodo.ts";
import estilos from "./SelectorDeMes.module.css";

interface Props {
  mes: string;
  actual: string;
  alCambiar: (mes: string) => void;
}

export function SelectorDeMes({ mes, actual, alCambiar }: Props) {
  return (
    <div className={estilos.selector} role="group" aria-label="Mes del reporte">
      <button
        type="button"
        className={estilos.flecha}
        aria-label="Mes anterior"
        onClick={() => {
          alCambiar(moverMes(mes, -1));
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <p className={estilos.mes} aria-live="polite">
        {nombreDelMes(mes)}
      </p>
      <button
        type="button"
        className={estilos.flecha}
        aria-label="Mes siguiente"
        disabled={mes >= actual}
        onClick={() => {
          alCambiar(moverMes(mes, 1));
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}
