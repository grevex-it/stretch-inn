import { useState, type ReactNode } from "react";
import type { PartesDelDia, Turno } from "./estado-de-clase.ts";
import estilos from "./ProximasDeHoy.module.css";

const LIMITE = 5;
interface Props {
  partes: PartesDelDia;
  clase: (turno: Turno) => ReactNode;
  claseDeLista: string;
}

export function ProximasDeHoy({ partes, clase, claseDeLista }: Props) {
  const [todas, setTodas] = useState(false);
  const { anteriores, proximas } = partes;
  const turnos = [...anteriores, ...proximas];
  const inicio = Math.max(0, Math.min(anteriores.length, turnos.length - LIMITE));
  const visibles = todas ? turnos : turnos.slice(inicio, inicio + LIMITE);
  return (
    <>
      <ul className={claseDeLista} aria-labelledby="clases-de-hoy">
        {visibles.map(clase)}
      </ul>
      {turnos.length > LIMITE && (
        <button
          type="button"
          className={estilos.plegadas}
          aria-expanded={todas}
          onClick={() => {
            setTodas(!todas);
          }}
        >
          {todas ? "Ver menos" : "Ver las " + String(turnos.length) + " clases de hoy"}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
    </>
  );
}
