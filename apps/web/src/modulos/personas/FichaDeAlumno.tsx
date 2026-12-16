import { AsistenciaDelAlumno } from "./AsistenciaDelAlumno.tsx";
import { Secciones } from "./Secciones.tsx";
// Alta, edición y vista de un alumno, con sus antecedentes de salud y sus cuotas. Lo obligatorio:
// nombre y apellido; sin celular el alumno queda pendiente de completar (0022). La edición manda la versión que se vio (0013): si alguien la
// cambió en el medio, la API avisa y no se pisa nada. Sin personas.editar se abre en solo lectura.
import type { Alumno, FichaDeAlumno as Ficha } from "@app/contratos";
import { useEffect, useId, useRef, useState } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { Formulario } from "../../base/controles/Formulario.tsx";
import { CuotasDelAlumno } from "../abonos/index.ts";
import { AnularPago } from "../caja/index.ts";
import { BajaDelAlumno } from "./BajaDelAlumno.tsx";
import { useCrearAlumno, useEditarAlumno } from "./consultas.ts";
import { DatosDelAlumno, type CampoDe } from "./DatosDelAlumno.tsx";
import estilos from "./FichaDeAlumno.module.css";
import { fichaDe, formularioDe } from "./formulario.ts";
import { edadDe, fechaDe, iniciales, ResumenDeAlumno } from "./ResumenDeAlumno.tsx";
import { SaludDelAlumno } from "./SaludDelAlumno.tsx";

interface Props {
  /** El alumno a editar o ver, o undefined para sumar uno nuevo. */
  alumno: Alumno | undefined;
  /** Sin personas.editar: se ve la ficha, sin guardar. */
  soloLectura?: boolean;
  /** Con personas.dar-de-baja: «Dar de baja» o «Reactivar», al pie de la ficha. */
  daDeBaja?: boolean;
  /** Después del alta llega el id del alumno nuevo, para dejar su ficha abierta. */
  alGuardar: (nombreCompleto: string, idNuevo?: string) => void;
  alCancelar: () => void;
}

function useGuardar(alumno: Alumno | undefined) {
  const crear = useCrearAlumno();
  const editar = useEditarAlumno();
  const enCurso = alumno === undefined ? crear : editar;
  return {
    enviando: enCurso.isPending,
    error: mensajeDe(enCurso.error),
    guardar: (ficha: Ficha, alTerminar: (idNuevo?: string) => void) => {
      if (alumno === undefined)
        crear.mutate(ficha, {
          onSuccess: ({ id }) => {
            alTerminar(id);
          },
        });
      else
        editar.mutate(
          { ...ficha, id: alumno.id, version: alumno.version },
          {
            onSuccess: () => {
              alTerminar();
            },
          },
        );
    },
  };
}

function tituloDe(alumno: Alumno | undefined): string {
  if (alumno === undefined) return "Sumar alumno";
  const nombre = `${alumno.nombre} ${alumno.apellido}`;
  return `Editar a ${nombre}`;
}

function Acciones({ enviando, alCancelar }: { enviando: boolean; alCancelar: () => void }) {
  return (
    <div className={estilos.acciones}>
      <Boton tipo="submit" deshabilitado={enviando}>
        Guardar
      </Boton>
      <Boton variante="secundario" alHacerClic={alCancelar}>
        Cancelar
      </Boton>
    </div>
  );
}

function FormularioDeFicha({ alumno, alGuardar, alCancelar }: Omit<Props, "soloLectura">) {
  const [formulario, setFormulario] = useState(() => formularioDe(alumno));
  const [invalido, setInvalido] = useState<string>();
  const { enviando, error, guardar } = useGuardar(alumno);
  const campo: CampoDe = (clave) => ({
    valor: formulario[clave],
    alCambiar: (valor) => {
      setFormulario((actual) => ({ ...actual, [clave]: valor }));
    },
  });
  const enviar = () => {
    const armada = fichaDe(formulario);
    setInvalido("error" in armada ? armada.error : undefined);
    if ("error" in armada) return;
    guardar(armada.ficha, (idNuevo) => {
      alGuardar(`${formulario.nombre.trim()} ${formulario.apellido.trim()}`, idNuevo);
    });
  };
  const mensaje = invalido ?? error;

  return (
    <Formulario alEnviar={enviar}>
      <DatosDelAlumno campo={campo} alumno={alumno} soloLectura={false} />
      {mensaje !== undefined && <Aviso tono="error">{mensaje}</Aviso>}
      <Acciones enviando={enviando} alCancelar={alCancelar} />
    </Formulario>
  );
}

function Identidad({ alumno, titulo }: { alumno: Alumno; titulo: string }) {
  const nacimiento = fechaDe(alumno.fechaNacimiento);
  const edad = edadDe(alumno.fechaNacimiento);
  return (
    <>
      <span className={estilos.avatar} aria-hidden="true">
        {iniciales(alumno.nombre, alumno.apellido)}
      </span>
      <div className={estilos.identidad}>
        <div className={estilos.nombre}>
          <h2
            id={titulo}
            className={estilos.titulo}
            aria-label={`Ficha de ${alumno.nombre} ${alumno.apellido}`}
          >
            {alumno.apellido}, {alumno.nombre}
          </h2>
          <span className={alumno.activo ? estilos.activo : estilos.baja}>
            {alumno.activo ? "Activo" : "De baja"}
          </span>
        </div>
        <p className={estilos.subtitulo}>
          {[`DNI ${alumno.documento ?? "sin cargar"}`, edad, nacimiento && `Nac. ${nacimiento}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </>
  );
}

function EditarFicha({ alEditar }: { alEditar: () => void }) {
  return (
    <Boton variante="secundario" alHacerClic={alEditar}>
      <svg
        aria-hidden="true"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4" />
      </svg>
      Editar
    </Boton>
  );
}

function Extras({
  alumno,
  resumen,
  soloLectura,
  daDeBaja,
  alCerrar,
}: {
  alumno: Alumno;
  resumen: boolean;
  soloLectura: boolean;
  /** Con personas.dar-de-baja: al pie del resumen; al terminar la baja o la reactivación, cierra. */
  daDeBaja: boolean;
  alCerrar: () => void;
}) {
  const [vista, elegir] = useState("Resumen");
  const ver = !resumen ? "Resumen" : vista;
  return (
    <>
      {resumen && <Secciones vista={vista} elegir={elegir} />}
      {["Resumen", "Salud"].includes(ver) && (
        <SaludDelAlumno alumnoId={alumno.id} resumen={resumen} edicionIndependiente={soloLectura} />
      )}
      {resumen && <DatosDeResumen alumno={alumno} ver={ver} />}
      {["Resumen", "Abonos y pagos"].includes(ver) && (
        <CuotasDelAlumno
          alumnoId={alumno.id}
          accion={(cuota) => <AnularPago id={cuota.pagoId} />}
        />
      )}
      {ver === "Asistencia" && <AsistenciaDelAlumno alumno={alumno.id} />}
      {resumen && ver === "Resumen" && daDeBaja && (
        <BajaDelAlumno alumno={alumno} alTerminar={alCerrar} />
      )}
    </>
  );
}
function useDialogo() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const elemento = ref.current;
    if (elemento === null) return;
    if (typeof elemento.showModal !== "function") {
      elemento.setAttribute("open", "");
      return;
    }
    elemento.showModal();
    return () => {
      elemento.close();
    };
  }, []);
  return ref;
}

/** Escape cierra la ficha por el mismo camino que «Cerrar». */
function cerrarConEscape(alCerrar: () => void) {
  return (evento: { preventDefault: () => void }) => {
    evento.preventDefault();
    alCerrar();
  };
}

/** Arriba: la identidad del alumno (o el título del formulario), «Editar» y cerrar. */
function Encabezado(props: {
  /** El alumno en el resumen; en el formulario, undefined. */
  alumno: Alumno | undefined;
  titulo: string;
  textoDeTitulo: string;
  puedeEditar: boolean;
  alEditar: () => void;
  alCerrar: () => void;
}) {
  return (
    <header className={estilos.encabezado}>
      {props.alumno ? (
        <Identidad alumno={props.alumno} titulo={props.titulo} />
      ) : (
        <h2 id={props.titulo} className={estilos.titulo}>
          {props.textoDeTitulo}
        </h2>
      )}
      {props.puedeEditar && <EditarFicha alEditar={props.alEditar} />}
      <button type="button" className={estilos.cerrar} aria-label="Cerrar" onClick={props.alCerrar}>
        <span aria-hidden="true">×</span>
      </button>
    </header>
  );
}

export function FichaDeAlumno({
  alumno,
  soloLectura = false,
  daDeBaja = false,
  alGuardar,
  alCancelar,
}: Props) {
  const titulo = useId();
  const dialogo = useDialogo();
  const [editando, setEditando] = useState(alumno === undefined);
  const resumen = alumno !== undefined && !editando;
  const cancelarEdicion = () => {
    if (alumno === undefined) alCancelar();
    else setEditando(false);
  };
  return (
    <dialog
      ref={dialogo}
      className={estilos.ficha}
      aria-labelledby={titulo}
      onCancel={cerrarConEscape(alCancelar)}
    >
      <Encabezado
        alumno={resumen ? alumno : undefined}
        titulo={titulo}
        textoDeTitulo={tituloDe(alumno)}
        puedeEditar={resumen && !soloLectura}
        alEditar={() => {
          setEditando(true);
        }}
        alCerrar={alCancelar}
      />
      <div className={estilos.contenido}>
        {!resumen && (
          <FormularioDeFicha alumno={alumno} alGuardar={alGuardar} alCancelar={cancelarEdicion} />
        )}
        {alumno !== undefined && (
          <Extras
            alumno={alumno}
            resumen={resumen}
            soloLectura={soloLectura}
            daDeBaja={daDeBaja}
            alCerrar={alCancelar}
          />
        )}
      </div>
    </dialog>
  );
}

function DatosDeResumen({ alumno, ver }: { alumno: Alumno; ver: string }) {
  return (
    <>
      {ver === "Resumen" && <ResumenDeAlumno alumno={alumno} />}
      {(ver === "Notas" || (ver === "Resumen" && alumno.notas)) && (
        <section className={estilos.tarjeta}>
          <h3>Notas</h3>
          <p>{alumno.notas || "Sin notas."}</p>
        </section>
      )}
    </>
  );
}
