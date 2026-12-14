// Reportes en pestañas (0028): Resumen siempre, una pestaña por tema que trae el reporte y Clases
// por profe, que hace su propia consulta. Flechas izquierda y derecha pasan de pestaña.
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { ClasesPorProfe } from "./ClasesPorProfe.tsx";
import estilos from "./Reportes.module.css";
import { AlumnosDelCentro, Asistencia, Cuotas, Finanzas, type Props } from "./Resultados.tsx";
import { ResumenDeReportes } from "./ResumenDeReportes.tsx";
import { SerieDeBalance } from "./SerieDeBalance.tsx";
import type { Alcance } from "./serie.ts";

type Pestana = { nombre: string; contenido: ReactNode };
type Periodo = { sede: string; desde: string; hasta: string; mes: string };

/** Las del diseño, en su orden; cada tema solo si el reporte lo trae. */
function pestanasDe({ datos, nombres }: Props, periodo: Periodo, alcance: Alcance): Pestana[] {
  const { sede, desde, hasta, mes } = periodo;
  const temas: (Pestana | false)[] = [
    { nombre: "Resumen", contenido: <ResumenDeReportes datos={datos} /> },
    datos.cuotas.length > 0 && {
      nombre: "Cobranza",
      contenido: <Cuotas datos={datos} nombres={nombres} />,
    },
    datos.alumnos !== null && {
      nombre: "Alumnos",
      contenido: <AlumnosDelCentro alumnos={datos.alumnos} />,
    },
    datos.caja.length + datos.gastos.length > 0 && {
      nombre: "Balance",
      contenido: (
        <>
          <SerieDeBalance mes={mes} alcance={alcance} />
          <Finanzas datos={datos} nombres={nombres} />
        </>
      ),
    },
    datos.asistencia.length > 0 && {
      nombre: "Asistencia",
      contenido: <Asistencia datos={datos} nombres={nombres} />,
    },
    {
      nombre: "Clases por profe",
      contenido: <ClasesPorProfe sede={sede} desde={desde} hasta={hasta} />,
    },
  ];
  return temas.filter((tema) => tema !== false);
}

interface PropsDePestanas extends Props {
  periodo: Periodo;
  alcance: Alcance;
}

export function PestanasDeReportes({ datos, nombres, periodo, alcance }: PropsDePestanas) {
  const base = useId();
  const pestanas = pestanasDe({ datos, nombres }, periodo, alcance);
  const [elegida, elegir] = useState(0);
  const actual = Math.min(elegida, pestanas.length - 1);
  const alTeclear = (evento: KeyboardEvent) => {
    const paso = evento.key === "ArrowRight" ? 1 : evento.key === "ArrowLeft" ? -1 : 0;
    if (paso === 0) return;
    const siguiente = (actual + paso + pestanas.length) % pestanas.length;
    elegir(siguiente);
    document.getElementById(`${base}-pestana-${String(siguiente)}`)?.focus();
  };
  return (
    <div className={estilos.resultados}>
      <div
        className={estilos.pestanas}
        role="tablist"
        aria-label="Secciones de reportes"
        onKeyDown={alTeclear}
      >
        {pestanas.map((pestana, i) => (
          <button
            key={pestana.nombre}
            id={`${base}-pestana-${String(i)}`}
            type="button"
            role="tab"
            className={estilos.pestana}
            aria-selected={i === actual}
            aria-controls={`${base}-panel`}
            tabIndex={i === actual ? 0 : -1}
            onClick={() => {
              elegir(i);
            }}
          >
            {pestana.nombre}
          </button>
        ))}
      </div>
      <div
        id={`${base}-panel`}
        className={estilos.panel}
        role="tabpanel"
        aria-labelledby={`${base}-pestana-${String(actual)}`}
      >
        {pestanas[actual]?.contenido}
      </div>
    </div>
  );
}
