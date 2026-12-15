// Clases de hoy a la vista (0028): la de ahora (o la que sigue) y todas las que siguen. Un solo
// botón abajo, con las horas que ya pasaron, muestra también las anteriores.
import { useState, type ReactNode } from "react";
import type { PartesDelDia, Turno } from "./estado-de-clase.ts";
import estilos from "./ProximasDeHoy.module.css";

/** Cuántas horas se leen en el botón; si hay más, siguen con «…». */
const HORAS_A_LA_VISTA = 4;

interface Props {
  partes: PartesDelDia;
  /** La hora de una clase, ya en la zona del centro. */
  horaDe: (turno: Turno) => string;
  clase: (turno: Turno) => ReactNode;
  claseDeLista: string;
}

export function ProximasDeHoy({ partes, horaDe, clase, claseDeLista }: Props) {
  const [todas, setTodas] = useState(false);
  const { anteriores, proximas } = partes;
  const visibles = todas ? [...anteriores, ...proximas] : proximas;
  return (
    <div className={estilos.proximas}>
      {visibles.length === 0 ? (
        <p>Ya terminaron las clases de hoy.</p>
      ) : (
        <ul className={claseDeLista} aria-labelledby="clases-de-hoy">
          {visibles.map(clase)}
        </ul>
      )}
      {anteriores.length > 0 && (
        <button
          type="button"
          className={estilos.plegadas}
          aria-expanded={todas}
          onClick={() => {
            setTodas(!todas);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
          {todas ? (
            <span className={estilos.horas}>Ocultar anteriores</span>
          ) : (
            <>
              <span className={estilos.horas}>{horasFuera(anteriores, horaDe)}</span>
              <span className={estilos.cuantas}>Ver anteriores ({String(anteriores.length)})</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

function horasFuera(turnos: Turno[], horaDe: (turno: Turno) => string): string {
  const horas = turnos.slice(0, HORAS_A_LA_VISTA).map(horaDe).join(" · ");
  return turnos.length > HORAS_A_LA_VISTA ? `${horas} …` : horas;
}
