// Un alumno de la planilla, como en el diseño (0028): sus iniciales y su nombre, su estado, presente
// y ausente a la vista, y los avisos y recuperaciones.
import type { PlanillaDeAsistencia } from "@app/contratos";
import { AnularRecuperacion, AvisoDeAusencia } from "./AccionesDeFecha.tsx";
import type { Estado, Marcas } from "./lotes.ts";
import estilos from "./Asistencia.module.css";
import propios from "./AlumnoDePlanilla.module.css";

type Renglon = PlanillaDeAsistencia["alumnos"]["elementos"][number];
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
  marcas: Marcas | null;
}) {
  const nombre = `${item.nombre} ${item.apellido}`;
  const borrador = marcas?.pendientes.get(item.alumnoId);
  const elegido = borrador ?? item.estado;
  const pendiente = borrador !== undefined && borrador !== item.estado;
  return (
    <li className={estilos.alumno}>
      <DatosDeAlumno item={item} marcas={marcas} />
      {marcas && (
        <Marca
          item={item}
          marcas={marcas}
          nombre={nombre}
          elegido={elegido}
          pendiente={pendiente}
        />
      )}
      <div className={estilos.acciones}>
        {item.recuperacionId && (
          <AnularRecuperacion
            nombre={nombre}
            id={item.recuperacionId}
            alAnular={() => {
              marcas?.quitar(item.alumnoId);
            }}
          />
        )}
        {!cancelada && (
          <AvisoDeAusencia
            nombre={nombre}
            fecha={fecha}
            alumnoId={item.alumnoId}
            avisoId={item.avisoId}
          />
        )}
      </div>
    </li>
  );
}

function DatosDeAlumno({ item, marcas }: { item: Renglon; marcas: Marcas | null }) {
  const borrador = marcas?.pendientes.get(item.alumnoId);
  const pendiente = borrador !== undefined && borrador !== item.estado;
  return (
    <div className={propios.datos}>
      <span className={propios.avatar} aria-hidden="true">
        {`${item.nombre.charAt(0)}${item.apellido.charAt(0)}`.toUpperCase()}
      </span>
      <div className={propios.texto}>
        <strong className={estilos.nombre}>
          {item.nombre} {item.apellido}
        </strong>
        <EstadosDeAlumno
          item={item}
          borrador={pendiente ? borrador : undefined}
          fallo={marcas?.error != null}
        />
        {pendiente && marcas && (
          <button
            type="button"
            className={estilos.deshacerFila}
            disabled={marcas.guardando}
            onClick={() => {
              marcas.quitar(item.alumnoId);
            }}
          >
            Quitar marca
          </button>
        )}
      </div>
    </div>
  );
}

function EstadosDeAlumno({
  item,
  borrador,
  fallo,
}: {
  item: Renglon;
  borrador: Estado | undefined;
  fallo: boolean;
}) {
  return (
    <p className={estilos.estados}>
      <EstadoDeFila estado={fallo ? item.estado : (borrador ?? item.estado)} />
      {fallo && borrador && (
        <span>
          Borrador: <EstadoDeFila estado={borrador} />
        </span>
      )}
      {borrador && <span>Sin guardar</span>}
      {item.recuperacionId && <span>Recupera</span>}
      {item.avisoId && <span>Avisó ausencia</span>}
    </p>
  );
}

function EstadoDeFila({ estado }: { estado: Estado | null }) {
  const clase = estado ?? "sin-marcar";
  return <span className={`${estilos.estado} ${estilos[clase]}`}>{PALABRAS[clase]}</span>;
}

interface PropsDeMarca {
  item: Renglon;
  marcas: Marcas;
  nombre: string;
  elegido: Estado | null;
  pendiente: boolean;
}

function Trazo({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

/** Presente y ausente a la vista, como en el diseño (0028): el elegido queda apretado. */
function Marca({ item, marcas, nombre, elegido, pendiente }: PropsDeMarca) {
  const deshabilitado = marcas.guardando || (marcas.lleno && !pendiente);
  return (
    <div className={propios.marca} role="group" aria-label={`Asistencia de ${nombre}`}>
      {(["presente", "ausente"] as const).map((estado) => (
        <button
          key={estado}
          type="button"
          className={`${propios.opcion} ${propios[estado]}`}
          aria-label={`Marcar ${estado} a ${nombre}`}
          title={PALABRAS[estado]}
          aria-pressed={elegido === estado}
          disabled={deshabilitado}
          onClick={() => {
            marcas.marcar(item.alumnoId, estado, item.estado);
          }}
        >
          <Trazo d={estado === "presente" ? "M20 6 9 17l-5-5" : "M18 6 6 18M6 6l12 12"} />
          <span aria-hidden="true">{PALABRAS[estado]}</span>
        </button>
      ))}
    </div>
  );
}
