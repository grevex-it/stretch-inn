// Un alumno de la planilla: el dato arriba, su marca y, debajo, sus acciones en una fila.
import type { PlanillaDeAsistencia } from "@app/contratos";
import { Boton } from "../../base/controles/Boton.tsx";
import { AnularRecuperacion, AvisoDeAusencia } from "./AccionesDeFecha.tsx";
import type { Estado, Marcas } from "./lotes.ts";
import estilos from "./Asistencia.module.css";

type Renglon = PlanillaDeAsistencia["alumnos"]["elementos"][number];

/** Cada estado con la palabra que lo nombra. */
const PALABRAS = { presente: "Presente", ausente: "Ausente", "sin-marcar": "Sin marcar" } as const;

export function AlumnoDePlanilla({
  item,
  fecha,
  cancelada,
  marcas,
}: {
  item: Renglon;
  fecha: string;
  cancelada: boolean;
  /** null si no puede tomar asistencia de esta fecha. */
  marcas: Marcas | null;
}) {
  const estado = item.estado ?? "sin-marcar";
  return (
    <li className={estilos.alumno}>
      <p className={estilos.detalle}>
        <strong className={estilos.nombre}>
          {item.nombre} {item.apellido}
        </strong>{" "}
        · <span className={`${estilos.estado} ${estilos[estado]}`}>{PALABRAS[estado]}</span>
        {item.avisoId && " · Avisó ausencia"}
      </p>
      {marcas && <Marca item={item} fecha={fecha} marcas={marcas} />}
      <div className={estilos.acciones}>
        {item.recuperacionId && (
          <AnularRecuperacion
            id={item.recuperacionId}
            alAnular={() => {
              marcas?.quitar(item.alumnoId);
            }}
          />
        )}
        {!cancelada && (
          <AvisoDeAusencia fecha={fecha} alumnoId={item.alumnoId} avisoId={item.avisoId} />
        )}
      </div>
    </li>
  );
}

const OPCIONES: Estado[] = ["presente", "ausente"];

/**
 * Presente o Ausente. Sin elegir ninguno, el alumno queda sin marcar. Lo elegido que difiere de lo
 * guardado se señala y se puede quitar.
 */
function Marca({ item, fecha, marcas }: { item: Renglon; fecha: string; marcas: Marcas }) {
  const borrador = marcas.pendientes.get(item.alumnoId);
  const elegido = borrador ?? item.estado;
  const noEntra = marcas.lleno && borrador === undefined;
  return (
    <>
      <div
        className={estilos.marca}
        role="radiogroup"
        aria-label={`Asistencia de ${item.nombre} ${item.apellido}`}
      >
        {OPCIONES.map((valor) => (
          <label key={valor} className={estilos.opcion}>
            <input
              type="radio"
              name={`marca-${fecha}-${item.alumnoId}`}
              checked={elegido === valor}
              disabled={marcas.guardando || noEntra}
              onChange={() => {
                marcas.marcar(item.alumnoId, valor, item.estado);
              }}
            />
            {PALABRAS[valor]}
          </label>
        ))}
      </div>
      {borrador !== undefined && borrador !== item.estado && (
        <div className={estilos.borrador}>
          <span>Sin guardar</span>
          <Boton
            variante="secundario"
            alHacerClic={() => {
              marcas.quitar(item.alumnoId);
            }}
          >
            Quitar marca
          </Boton>
        </div>
      )}
    </>
  );
}
