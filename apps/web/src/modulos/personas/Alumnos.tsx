// Pantalla Alumnos: lista con buscador, alta, edición y baja (0011). Sin personas.editar, la ficha
// se abre en solo lectura. Ocultar botones es solo UX: la API aplica cada regla.
import type { Alumno } from "@app/contratos";
import { useCallback, useState, type ReactNode } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./Alumnos.module.css";
import { Buscador } from "./Buscador.tsx";
import { useAlumno, useAlumnos, type Filtro } from "./consultas.ts";
import { FichaDeAlumno } from "./FichaDeAlumno.tsx";
import { TablaDeAlumnos } from "./TablaDeAlumnos.tsx";

/**
 * Qué ficha está abierta: ninguna, una nueva, la de un alumno de la lista o la del que se acaba
 * de sumar (por su id: así se cargan enseguida sus datos de salud).
 */
type Editando = { alumno: Alumno | undefined } | { id: string } | null;

type PropsDeFicha = Omit<Parameters<typeof FichaDeAlumno>[0], "alumno">;

/** La ficha del alumno recién sumado: se pide a la API para tenerla con su versión. */
function FichaDelNuevo({ id, ...props }: PropsDeFicha & { id: string }) {
  const alumno = useAlumno(id);
  if (alumno.error !== null) return <Aviso tono="error">{mensajeDe(alumno.error)}</Aviso>;
  if (alumno.data === undefined) return null;
  return <FichaDeAlumno alumno={alumno.data} {...props} />;
}

function Ficha({ editando, ...props }: PropsDeFicha & { editando: NonNullable<Editando> }) {
  if ("id" in editando) return <FichaDelNuevo key={editando.id} id={editando.id} {...props} />;
  return <FichaDeAlumno key={editando.alumno?.id ?? "nuevo"} alumno={editando.alumno} {...props} />;
}

/** El buscador y la tabla. Cambiar la búsqueda o las bajas vuelve a la página 1. */
interface PropsDeLista {
  /** Con personas.editar: el estado vacío dice cómo sumar el primero. */
  puedeSumar: boolean;
  /** El botón «+», al lado del buscador. */
  sumar: ReactNode;
  alAbrir: (alumno: Alumno) => void;
}

function Lista({ puedeSumar, sumar, alAbrir }: PropsDeLista) {
  const [filtro, setFiltro] = useState<Filtro>({ pagina: 1, buscar: "", conBajas: false });
  const filtrar = useCallback((cambio: Partial<Filtro>) => {
    setFiltro((actual) => ({ ...actual, pagina: 1, ...cambio }));
  }, []);
  const buscar = useCallback(
    (texto: string) => {
      filtrar({ buscar: texto });
    },
    [filtrar],
  );
  const alumnos = useAlumnos(filtro);
  const sinFiltro = filtro.buscar === "" && !filtro.conBajas;
  return (
    <>
      <Buscador
        conBajas={filtro.conBajas}
        total={sinFiltro ? alumnos.data?.total : undefined}
        alBuscar={buscar}
        alCambiarBajas={(conBajas) => {
          filtrar({ conBajas });
        }}
        sumar={sumar}
      />
      {alumnos.error !== null && <Aviso tono="error">{mensajeDe(alumnos.error)}</Aviso>}
      {alumnos.data !== undefined && (
        <TablaDeAlumnos
          pagina={alumnos.data}
          buscar={filtro.buscar}
          puedeSumar={puedeSumar}
          alAbrir={alAbrir}
          alIrA={(pagina) => {
            filtrar({ pagina });
          }}
        />
      )}
    </>
  );
}

/** Sumar alumno: el «+» del diseño, solo con el ícono de persona nueva. */
function Sumar({ alSumar }: { alSumar: () => void }) {
  return (
    <button
      type="button"
      className={estilos.sumar}
      aria-label="Sumar alumno"
      title="Sumar alumno"
      onClick={alSumar}
    >
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a8 8 0 0 1 13-6.2M19 15v6m-3-3h6" />
      </svg>
    </button>
  );
}

export function Alumnos() {
  const edita = usePermiso("personas.editar");
  const daDeBaja = usePermiso("personas.dar-de-baja");
  const [editando, setEditando] = useState<Editando>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const abrir = (alumno: Alumno | undefined) => {
    setGuardado(null);
    setEditando({ alumno });
  };
  const sumar =
    edita && editando === null ? (
      <Sumar
        alSumar={() => {
          abrir(undefined);
        }}
      />
    ) : null;
  return (
    <section className={estilos.alumnos} aria-labelledby="titulo-alumnos">
      <h1 id="titulo-alumnos" className={estilos.titulo}>
        Alumnos
      </h1>
      {guardado !== null && <Aviso tono="ok">Guardamos a {guardado}.</Aviso>}
      {editando !== null && (
        <Ficha
          editando={editando}
          soloLectura={!edita}
          daDeBaja={daDeBaja}
          alGuardar={(nombre, idNuevo) => {
            setEditando(idNuevo === undefined ? null : { id: idNuevo });
            setGuardado(nombre);
          }}
          alCancelar={() => {
            setEditando(null);
          }}
        />
      )}
      <Lista puedeSumar={edita} sumar={sumar} alAbrir={abrir} />
    </section>
  );
}
