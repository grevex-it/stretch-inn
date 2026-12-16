import { Icono } from "../../base/estructura/Iconos.tsx";
import { ProfesDeAgenda } from "./ProfesDeAgenda.tsx";
import { AccionDeAlumno } from "../../base/controles/AccionDeAlumno.tsx";
import type { Clase } from "@app/contratos";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { CamasDeLaSede } from "./CamasDeLaSede.tsx";
import { EditarClase } from "./EditarClase.tsx";
import { paginaDeClases, paginaDeInscriptos } from "@app/contratos";
import { useId, useState, type ReactNode } from "react";
import { ListaRemota, Resultados } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Agenda.module.css";
import { useEsAngosta } from "../../base/estructura/pantalla.ts";
import { HorarioFijo } from "./HorarioFijo.tsx";
import { ResumenDelHorario } from "./ResumenDelHorario.tsx";

const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function Agenda() {
  const { data } = useSesion();
  const centro = data?.centroActivo;
  const permitido = usePermiso("agenda.ver");
  if (!permitido || !centro) return <p>No tenés acceso a Agenda.</p>;
  const sede = centro.sedeActiva;
  return (
    <AgendaDeSede
      key={centro.id + sede}
      sede={sede}
      sedes={centro.sedes}
      zona={centro.zonaHoraria}
    />
  );
}

function AgendaDeSede({
  sede,
  sedes,
  zona,
}: {
  sede: string;
  zona: string;
  sedes: readonly { id: string; nombre: string }[];
}) {
  const gestionar = usePermiso("agenda.gestionar");
  const angosta = useEsAngosta();
  const [abierta, abrir] = useState<string>();
  const ruta = sede === "todas" ? "/agenda/clases" : "/agenda/clases?sede=" + sede;
  // En la compu, con una sede, el horario fijo en grilla; en celular y tablet, la lista.
  if (!angosta && sede !== "todas")
    return <AgendaEnGrilla sede={sede} gestionar={gestionar} zona={zona} />;
  return (
    <section className={estilos.agenda}>
      <Encabezado sede={sede} gestionar={gestionar} zona={zona} />
      <ListaRemota
        ruta={ruta}
        esquema={paginaDeClases}
        mostrar={(datos, alIrA) => (
          <Resultados
            datos={datos}
            alIrA={alIrA}
            fila={(item) => (
              <FichaDeClase
                key={item.id}
                item={item}
                sede={sedes.find((s) => s.id === item.sedeId)?.nombre}
                gestionar={gestionar}
                abierta={abierta === item.id}
                alTocar={() => {
                  abrir((actual) => (actual === item.id ? undefined : item.id));
                }}
              />
            )}
          />
        )}
      />
    </section>
  );
}

/** Los inscriptos de la clase abierta, dentro de su tarjeta y debajo de sus botones. */
function Inscriptos({ clase, id }: { clase: Clase; id: string }) {
  const inscribir = usePermiso("agenda.inscribir");
  const buscar = usePermiso("personas.ver");
  return (
    <section id={id} className={estilos.inscriptos}>
      <h2 className={estilos.subtitulo}>Inscriptos</h2>
      {inscribir && buscar && clase.activa && (
        <AccionDeAlumno
          ruta={`/agenda/clases/${clase.id}/inscriptos`}
          etiqueta="Inscribir alumno"
        />
      )}
      <ListaRemota
        ruta={`/agenda/clases/${clase.id}/inscriptos`}
        esquema={paginaDeInscriptos}
        mostrar={(datos, alIrA) =>
          datos.total === 0 ? (
            <p className={estilos.vacio}>Todavía no hay inscriptos.</p>
          ) : (
            <Resultados
              datos={datos}
              alIrA={alIrA}
              fila={(item) => (
                <li key={item.id} className={estilos.inscripto}>
                  {item.nombre} {item.apellido}
                  {inscribir && <BajaInscripcion id={item.id} />}
                </li>
              )}
            />
          )
        }
      />
    </section>
  );
}

/** La agenda de la compu: el resumen del horario al lado del título y debajo la grilla. */
function AgendaEnGrilla({
  sede,
  gestionar,
  zona,
}: {
  sede: string;
  gestionar: boolean;
  zona: string;
}) {
  return (
    <section className={estilos.agenda}>
      <Titulo
        zona={zona}
        sede={sede}
        gestionar={gestionar}
        resumen={<ResumenDelHorario sede={sede} />}
      />
      <HorarioFijo sede={sede} gestionar={gestionar} />
    </section>
  );
}

function Encabezado({ sede, gestionar, zona }: { sede: string; gestionar: boolean; zona: string }) {
  return (
    <>
      <Titulo zona={zona} sede={sede} gestionar={gestionar} />
    </>
  );
}

function Titulo({
  sede,
  gestionar,
  resumen,
}: {
  sede: string;
  gestionar: boolean;
  zona: string;
  resumen?: ReactNode;
}) {
  return (
    <div className={estilos.encabezado}>
      <div className={estilos.cabecera}>
        <h1 className={estilos.titulo}>Horarios fijos</h1>
        {resumen}
      </div>
      {gestionar && sede !== "todas" && (
        <div className={estilos.herramientas}>
          <AccionEnHoja
            icono={
              <>
                <Icono nombre="mas" />
                <span className={estilos.oculto}>Nueva clase</span>
              </>
            }
            etiqueta="Nueva clase"
            principal
          >
            <EditarClase sede={sede} />
          </AccionEnHoja>
        </div>
      )}
    </div>
  );
}

/** Los ajustes de la sede (camas y profes), en una fila de botones. */
export function Ajustes({ sede, zona }: { sede: string; zona: string }) {
  return (
    <div className={estilos.ajustes}>
      <CamasDeLaSede sede={sede} />
      <ProfesDeAgenda sede={sede} zona={zona} />
    </div>
  );
}

/** Una clase: el nombre, debajo el dato (horario, sede, lugares y estado), después «Editar
 * clase» y «Ver inscriptos» en la misma fila y, si está abierta, sus inscriptos. */
function FichaDeClase({
  item,
  sede,
  gestionar,
  abierta,
  alTocar,
}: {
  item: Clase;
  sede: string | undefined;
  gestionar: boolean;
  abierta: boolean;
  alTocar: () => void;
}) {
  const id = useId();
  return (
    <li className={estilos.clase}>
      <strong className={estilos.nombre}>{item.nombre}</strong>
      <p className={estilos.detalle}>
        {dias[item.dia - 1]} · {item.hora} · {item.duracionMinutos} min · {sede}
      </p>
      <p className={estilos.detalle}>
        {item.inscriptos} de {item.cupo} lugares ocupados · {item.activa ? "Activa" : "De baja"}
      </p>
      <div className={estilos.acciones}>
        {gestionar && <Edicion item={item} />}
        <button
          type="button"
          className={estilos.ver}
          aria-expanded={abierta}
          aria-controls={abierta ? id : undefined}
          onClick={alTocar}
        >
          Ver inscriptos
        </button>
      </div>
      {abierta && <Inscriptos clase={item} id={id} />}
    </li>
  );
}

function Edicion({ item }: { item: Clase }) {
  return (
    <AccionEnHoja
      icono={
        <>
          <Icono nombre="agenda" />
          <span className={estilos.oculto}>Editar clase</span>
        </>
      }
      etiqueta="Editar clase"
    >
      <EditarClase clase={item} sede={item.sedeId} />
    </AccionEnHoja>
  );
}

function BajaInscripcion({ id }: { id: string }) {
  return (
    <AccionEnHoja etiqueta="Dar de baja inscripción">
      <FormularioRemoto
        ruta={`/agenda/inscripciones/${id}`}
        metodo="DELETE"
        etiqueta="Confirmar baja"
        cuerpo={() => undefined}
      />
    </AccionEnHoja>
  );
}
