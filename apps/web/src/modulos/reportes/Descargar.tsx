// «Descargar reporte» (0028): el reporte del mes elegido como CSV, «reporte-AAAA-MM.csv».
import type { Reporte } from "@app/contratos";
import { bajar, csvDelReporte } from "./descarga.ts";
import estilos from "./Descargar.module.css";

interface Props {
  datos: Reporte;
  nombres: readonly { id: string; nombre: string }[];
  mes: string;
}

export function Descargar({ datos, nombres, mes }: Props) {
  return (
    <button
      type="button"
      className={estilos.descargar}
      aria-label="Descargar reporte"
      title="Descargar reporte"
      onClick={() => {
        bajar(csvDelReporte(datos, nombres), `reporte-${mes}.csv`);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M5 21h14" />
      </svg>
    </button>
  );
}
