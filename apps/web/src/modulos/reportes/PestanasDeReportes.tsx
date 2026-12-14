// Reportes en pestañas (0028): Resumen siempre, una pestaña por tema que trae el reporte y Clases
// por profe, que hace su propia consulta. Las pestañas van en una fila con las acciones del mes,
// como botones con su ícono. Flechas izquierda y derecha pasan de pestaña.
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePermiso } from "../../base/sesion.ts";
import { ClasesPorProfe } from "./ClasesPorProfe.tsx";
import { Ocupacion } from "./Ocupacion.tsx";
import { Deudores } from "./Deudores.tsx";
import { Icono, type IconoDeReportes } from "./iconos.tsx";
import estilos from "./Reportes.module.css";
import {
  AlumnosDelCentro,
  Asistencia,
  Cuotas,
  Finanzas,
  OcupacionDelPeriodo,
  type Props,
} from "./Resultados.tsx";
import { ResumenDeReportes } from "./ResumenDeReportes.tsx";
import { SerieDeBalance } from "./SerieDeBalance.tsx";
import type { Alcance } from "./serie.ts";

type Pestana = { nombre: string; contenido: ReactNode };
type Periodo = { sede: string; desde: string; hasta: string; mes: string };

const ICONOS: Record<string, IconoDeReportes> = {
  Resumen: "resumen",
  Cobranza: "cobranza",
  Alumnos: "alumnos",
  Balance: "balance",
  Recuperaciones: "recuperaciones",
  Ocupación: "ocupacion",
  "Clases por profe": "profes",
};

/** Ocupación: la del período si el reporte la trae y, con una sede y agenda, la grilla. */
function pestanaDeOcupacion(
  { datos, nombres }: Props,
  sede: string,
  veAgenda: boolean,
): Pestana | false {
  const grilla = veAgenda && sede !== "todas";
  if (datos.ocupacion.length === 0 && !grilla) return false;
  return {
    nombre: "Ocupación",
    contenido: (
      <>
        <OcupacionDelPeriodo datos={datos} nombres={nombres} />
        {grilla && <Ocupacion sede={sede} />}
      </>
    ),
  };
}

/** Las del diseño, en su orden; cada tema solo si el reporte lo trae. */
function pestanasDe(
  { datos, nombres }: Props,
  periodo: Periodo,
  alcance: Alcance,
  irA: (pestana: string) => void,
  veAgenda: boolean,
): Pestana[] {
  const { sede, desde, hasta, mes } = periodo;
  const temas: (Pestana | false)[] = [
    {
      nombre: "Resumen",
      contenido: <ResumenDeReportes datos={datos} sede={sede} hoy={alcance.hoy} irA={irA} />,
    },
    datos.cuotas.length > 0 && {
      nombre: "Cobranza",
      contenido: (
        <>
          <Deudores sede={sede} hoy={alcance.hoy} />
          <Cuotas datos={datos} nombres={nombres} />
        </>
      ),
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
      nombre: "Recuperaciones",
      contenido: <Asistencia datos={datos} nombres={nombres} />,
    },
    pestanaDeOcupacion({ datos, nombres }, sede, veAgenda),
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
  /** El mes y la descarga, en la misma fila que las pestañas. */
  acciones: ReactNode;
}

export function PestanasDeReportes(propiedades: PropsDePestanas) {
  const { datos, nombres, periodo, alcance, acciones } = propiedades;
  const base = useId();
  const [elegida, elegir] = useState(0);
  const veAgenda = usePermiso("agenda.ver");
  const irA = (nombre: string) => {
    elegir(
      Math.max(
        0,
        pestanas.findIndex((p) => p.nombre === nombre),
      ),
    );
  };
  const pestanas = pestanasDe({ datos, nombres }, periodo, alcance, irA, veAgenda);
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
      <div className={estilos.encabezado}>
        <FilaDePestanas
          base={base}
          nombres={pestanas.map((p) => p.nombre)}
          actual={actual}
          elegir={elegir}
          alTeclear={alTeclear}
        />
        {acciones}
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

interface PropsDeFila {
  base: string;
  nombres: string[];
  actual: number;
  elegir: (i: number) => void;
  alTeclear: (evento: KeyboardEvent) => void;
}

function FilaDePestanas({ base, nombres, actual, elegir, alTeclear }: PropsDeFila) {
  return (
    <div
      className={estilos.pestanas}
      role="tablist"
      aria-label="Secciones de reportes"
      onKeyDown={alTeclear}
    >
      {nombres.map((nombre, i) => (
        <button
          key={nombre}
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
          <Icono nombre={ICONOS[nombre] ?? "resumen"} />
          {nombre}
        </button>
      ))}
    </div>
  );
}
