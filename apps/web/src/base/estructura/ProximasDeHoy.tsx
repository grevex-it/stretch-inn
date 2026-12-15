// Clases de hoy a la vista (0028): la de ahora (o la que sigue) y las dos siguientes. Las que ya
// pasaron y las de más tarde quedan plegadas en una fila fina con sus horas, como en el
// calendario, que se abre al tocarla.
import { useState, type ReactNode } from "react";
import type { PartesDelDia, Turno } from "./estado-de-clase.ts";
import estilos from "./ProximasDeHoy.module.css";

/** Cuántas horas se leen en una fila plegada; si hay más, siguen con «…». */
const HORAS_A_LA_VISTA = 4;

interface Props {
  partes: PartesDelDia;
  /** La hora de una clase, ya en la zona del centro. */
  horaDe: (turno: Turno) => string;
  clase: (turno: Turno) => ReactNode;
  claseDeLista: string;
}

export function ProximasDeHoy({ partes, horaDe, clase, claseDeLista }: Props) {
  const [conAnteriores, setConAnteriores] = useState(false);
  const [conSiguientes, setConSiguientes] = useState(false);
  const { anteriores, proximas, siguientes } = partes;
  const visibles = [
    ...(conAnteriores ? anteriores : []),
    ...proximas,
    ...(conSiguientes ? siguientes : []),
  ];
  return (
    <div className={estilos.proximas}>
      {anteriores.length > 0 && (
        <Plegadas
          lado="anteriores"
          turnos={anteriores}
          horaDe={horaDe}
          abierta={conAnteriores}
          alCambiar={setConAnteriores}
        />
      )}
      {visibles.length === 0 ? (
        <p>Ya terminaron las clases de hoy.</p>
      ) : (
        <ul className={claseDeLista} aria-labelledby="clases-de-hoy">
          {visibles.map(clase)}
        </ul>
      )}
      {siguientes.length > 0 && (
        <Plegadas
          lado="siguientes"
          turnos={siguientes}
          horaDe={horaDe}
          abierta={conSiguientes}
          alCambiar={setConSiguientes}
        />
      )}
    </div>
  );
}

function horasPlegadas(turnos: Turno[], horaDe: (turno: Turno) => string): string {
  const horas = turnos.slice(0, HORAS_A_LA_VISTA).map(horaDe).join(" · ");
  return turnos.length > HORAS_A_LA_VISTA ? `${horas} …` : horas;
}

type Lado = "anteriores" | "siguientes";

/** Lo que dice la fila plegada: cerrada, cuántas; abierta, cómo volver a plegarlas. */
function textos(lado: Lado, cantidad: number): { cerrada: string; abierta: string } {
  const n = String(cantidad);
  if (lado === "anteriores") {
    return cantidad === 1
      ? { cerrada: "1 anterior", abierta: "Ocultar la anterior" }
      : { cerrada: `${n} anteriores`, abierta: `Ocultar las ${n} anteriores` };
  }
  return cantidad === 1
    ? { cerrada: "1 más tarde", abierta: "Ocultar la de más tarde" }
    : { cerrada: `${n} más tarde`, abierta: `Ocultar las ${n} de más tarde` };
}

function Plegadas({
  lado,
  turnos,
  horaDe,
  abierta,
  alCambiar,
}: {
  lado: Lado;
  turnos: Turno[];
  horaDe: (turno: Turno) => string;
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
}) {
  const { cerrada, abierta: abiertaTexto } = textos(lado, turnos.length);
  const hacia = lado === "anteriores" ? "arriba" : "abajo";
  return (
    <button
      type="button"
      className={estilos.plegadas}
      aria-expanded={abierta}
      onClick={() => {
        alCambiar(!abierta);
      }}
    >
      <svg className={estilos[hacia]} viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6 15 6-6 6 6" />
      </svg>
      {abierta ? (
        <span className={estilos.horas}>{abiertaTexto}</span>
      ) : (
        <>
          <span className={estilos.horas}>{horasPlegadas(turnos, horaDe)}</span>
          <span className={estilos.cuantas}>{cerrada}</span>
        </>
      )}
    </button>
  );
}
