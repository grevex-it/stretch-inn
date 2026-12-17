import fin from "./Finanzas.module.css";
import { EvolucionDeAlumnos } from "./EvolucionDeAlumnos.tsx";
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
  saldoDe,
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
  Finanzas: "balance",
  Alumnos: "alumnos",
  Clases: "ocupacion",
};

function finanzasDelMes(
  { datos, nombres }: Props,
  { mes, sede }: Periodo,
  alcance: Alcance,
  actual: boolean,
): Pestana | false {
  return (
    datos.caja.length + datos.gastos.length + datos.cuotas.length > 0 && {
      nombre: "Finanzas",
      contenido: (
        <>
          <Finanzas datos={datos} nombres={nombres} />
          {saldoDe(datos) !== null && <SerieDeBalance mes={mes} alcance={alcance} />}
          {datos.cuotas.length > 0 && (
            <div className={fin.cobranza}>
              <Cuotas datos={datos} nombres={nombres} />
              {actual && <Deudores sede={sede} hoy={alcance.hoy} />}
            </div>
          )}
        </>
      ),
    }
  );
}
function pestanasDe(
  { datos, nombres }: Props,
  periodo: Periodo,
  alcance: Alcance,
  irA: (nombre: string) => void,
  permisos: { agenda: boolean; gestiona: boolean },
): Pestana[] {
  const { mes, sede, desde, hasta } = periodo;
  const actual = mes === alcance.hoy.slice(0, 7);
  const grilla = [permisos.agenda, sede !== "todas", actual].every(Boolean);
  const temas: (Pestana | false)[] = [
    {
      nombre: "Resumen",
      contenido: (
        <ResumenDeReportes datos={datos} sede={sede} mes={mes} alcance={alcance} irA={irA} />
      ),
    },
    finanzasDelMes({ datos, nombres }, periodo, alcance, actual),
    (datos.alumnos !== null || datos.asistencia.length > 0) && {
      nombre: "Alumnos",
      contenido: (
        <>
          {datos.alumnos && (
            <>
              <AlumnosDelCentro alumnos={datos.alumnos} />
              <EvolucionDeAlumnos mes={mes} alcance={alcance} />
            </>
          )}
          <Asistencia datos={datos} nombres={nombres} />
        </>
      ),
    },
    [datos.ocupacion.length > 0, grilla, permisos.gestiona].some(Boolean) && {
      nombre: "Clases",
      contenido: (
        <>
          <OcupacionDelPeriodo datos={datos} nombres={nombres} />
          {grilla && <Ocupacion sede={sede} />}
          <ClasesPorProfe sede={sede} desde={desde} hasta={hasta} />
        </>
      ),
    },
  ];
  return temas.filter((t) => t !== false);
}

interface PropsDePestanas extends Props {
  cargando: boolean;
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
    const indice = pestanas.findIndex((p) => p.nombre === nombre);
    elegir(Math.max(0, indice));
  };
  const pestanas = pestanasDe({ datos, nombres }, periodo, alcance, irA, {
    agenda: veAgenda,
    gestiona: usePermiso("agenda.gestionar"),
  });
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
        {propiedades.cargando ? (
          <p role="status">Cargando reporte…</p>
        ) : (
          pestanas[actual]?.contenido
        )}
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
