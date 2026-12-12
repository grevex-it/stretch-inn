// Reportes en pestañas (0028): Resumen siempre, una pestaña por tema que trae el reporte y Clases
// por profe, que hace su propia consulta. Flechas izquierda y derecha pasan de pestaña.
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { ClasesPorProfe } from "./ClasesPorProfe.tsx";
import estilos from "./Reportes.module.css";
import { AlumnosDelCentro, Asistencia, Cuotas, Finanzas, type Props } from "./Resultados.tsx";
import { ResumenDeReportes } from "./ResumenDeReportes.tsx";

type Pestana = { nombre: string; contenido: ReactNode };

function pestanasDe(
  { datos, nombres }: Props,
  periodo: { sede: string; desde: string; hasta: string },
): Pestana[] {
  const temas: (Pestana | false)[] = [
    { nombre: "Resumen", contenido: <ResumenDeReportes datos={datos} /> },
    datos.caja.length + datos.gastos.length > 0 && {
      nombre: "Finanzas",
      contenido: <Finanzas datos={datos} nombres={nombres} />,
    },
    datos.cuotas.length > 0 && {
      nombre: "Cuotas",
      contenido: <Cuotas datos={datos} nombres={nombres} />,
    },
    datos.asistencia.length > 0 && {
      nombre: "Asistencia",
      contenido: <Asistencia datos={datos} nombres={nombres} />,
    },
    datos.alumnos !== null && {
      nombre: "Alumnos",
      contenido: <AlumnosDelCentro alumnos={datos.alumnos} />,
    },
    { nombre: "Clases por profe", contenido: <ClasesPorProfe {...periodo} /> },
  ];
  return temas.filter((tema) => tema !== false);
}

interface PropsDePestanas extends Props {
  sede: string;
  desde: string;
  hasta: string;
}

export function PestanasDeReportes({ datos, nombres, sede, desde, hasta }: PropsDePestanas) {
  const base = useId();
  const pestanas = pestanasDe({ datos, nombres }, { sede, desde, hasta });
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
