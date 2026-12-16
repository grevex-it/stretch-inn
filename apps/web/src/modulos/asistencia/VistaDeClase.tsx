import type { PlanillaDeAsistencia } from "@app/contratos";
import { useState, type ReactNode } from "react";
import { AccionEnHoja, Hoja } from "../../base/controles/Hoja.tsx";
import { AccionDeAlumno } from "../../base/controles/AccionDeAlumno.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { FormularioProfe } from "../agenda/index.ts";
import { Cama } from "./Cama.tsx";
import { AlumnoDePlanilla } from "./AlumnoDePlanilla.tsx";
import { ReservarRecuperacion } from "./AccionesDeFecha.tsx";
import type { Marcas } from "./lotes.ts";
import estilos from "./VistaDeClase.module.css";

type Props = { datos: PlanillaDeAsistencia; marcas: Marcas | null };
type Fecha = PlanillaDeAsistencia["fecha"];

export function VistaDeClase({ datos, marcas, children }: Props & { children: ReactNode }) {
  const [sala, ver] = useState(false);
  const completa =
    datos.alumnos.total <= datos.alumnos.porPagina &&
    datos.recuperan.total <= datos.recuperan.porPagina;
  return (
    <div className={estilos.vista}>
      <div className={estilos.barra}>
        {completa && !datos.fecha.cancelada && (
          <div className={estilos.modos}>
            <button
              type="button"
              aria-pressed={!sala}
              onClick={() => {
                ver(false);
              }}
            >
              Lista
            </button>
            <button
              type="button"
              aria-pressed={sala}
              onClick={() => {
                ver(true);
              }}
            >
              Sala
            </button>
          </div>
        )}
        <Gestion fecha={datos.fecha} />
      </div>
      {sala && completa && !datos.fecha.cancelada ? (
        <Sala datos={datos} marcas={marcas} />
      ) : (
        children
      )}
    </div>
  );
}

function Gestion({ fecha }: { fecha: Fecha }) {
  const gestionar = usePermiso("agenda.gestionar");
  const inscribir = usePermiso("agenda.inscribir");
  const personas = usePermiso("personas.ver");
  if (!gestionar && !(inscribir && personas)) return null;
  const accion = fecha.cancelada ? "Reactivar clase" : "Cancelar clase";
  return (
    <AccionEnHoja etiqueta="Gestionar clase" titulo={fecha.nombre + " · " + fecha.fecha}>
      {!fecha.cancelada && inscribir && personas && (
        <AccionDeAlumno
          ruta={`/agenda/clases/${fecha.claseId}/inscriptos`}
          etiqueta="Inscribir alumno fijo"
        />
      )}
      {gestionar && (
        <>
          {!fecha.cancelada && (
            <AccionEnHoja etiqueta="Cambiar profe de esta fecha">
              <FormularioProfe
                ruta={`/agenda/ocurrencias/${fecha.id}/profe`}
                sede={fecha.sedeId}
                actual={undefined}
              />
            </AccionEnHoja>
          )}
          <AccionEnHoja etiqueta={accion}>
            {(cerrar) => (
              <FormularioRemoto
                ruta={`/agenda/ocurrencias/${fecha.id}/cancelada`}
                metodo={fecha.cancelada ? "DELETE" : "PUT"}
                cuerpo={() => undefined}
                etiqueta={"Confirmar: " + accion}
                alGuardar={cerrar}
              >
                <p>
                  {fecha.nombre} · {fecha.fecha}. El cambio se aplica solo a esta fecha.
                </p>
              </FormularioRemoto>
            )}
          </AccionEnHoja>
        </>
      )}
    </AccionEnHoja>
  );
}

function Sala({ datos, marcas }: Props) {
  const [id, elegir] = useState<string>();
  const alumnos = [...datos.alumnos.elementos, ...datos.recuperan.elementos];
  const elegido = alumnos.find((a) => a.alumnoId === id);
  const vacias = Math.max(0, datos.fecha.cupo - alumnos.length);
  return (
    <div className={estilos.sala}>
      {alumnos.map((a, i) => {
        const estado = marcas?.pendientes.get(a.alumnoId) ?? a.estado;
        const tipo = a.avisoId ? "aviso" : a.recuperacionId ? "recupera" : "viene";
        return (
          <button
            key={a.alumnoId}
            type="button"
            data-tipo={tipo}
            onClick={() => {
              elegir(a.alumnoId);
            }}
          >
            <Cama />
            <strong>
              {i + 1} · {a.nombre} {a.apellido}
            </strong>
            <small>
              {estado ?? (a.avisoId ? "Avisó ausencia" : a.recuperacionId ? "Recupera" : "Viene")}
            </small>
          </button>
        );
      })}
      {Array.from({ length: vacias }, (_, i) => (
        <Libre key={i} numero={alumnos.length + i + 1} datos={datos} />
      ))}
      {elegido && <Detalle {...{ datos, marcas, elegido, elegir }} />}
    </div>
  );
}

function Detalle({
  datos,
  marcas,
  elegido,
  elegir,
}: Props & {
  elegido: PlanillaDeAsistencia["alumnos"]["elementos"][number];
  elegir: (id: undefined) => void;
}) {
  return (
    <Hoja
      titulo={datos.fecha.nombre}
      alCerrar={() => {
        elegir(undefined);
      }}
    >
      <ul className={estilos.ficha}>
        <AlumnoDePlanilla item={elegido} fecha={datos.fecha.id} cancelada={false} marcas={marcas} />
      </ul>
      {elegido.avisoId && datos.lugares > 0 && <ReservarRecuperacion fecha={datos.fecha.id} />}
      <button
        type="button"
        onClick={() => {
          elegir(undefined);
        }}
      >
        Volver a la sala
      </button>
    </Hoja>
  );
}

function Libre({ numero, datos }: { numero: number; datos: PlanillaDeAsistencia }) {
  const recuperar = usePermiso("asistencia.recuperar");
  const buscar = usePermiso("personas.ver");
  const [abierta, abrir] = useState(false);
  const cama = (
    <>
      <Cama />
      <strong>{numero} · Libre</strong>
    </>
  );
  if (!recuperar || !buscar || datos.lugares < 1) return <div>{cama}</div>;
  return (
    <>
      <button
        type="button"
        data-tipo="libre"
        onClick={() => {
          abrir(true);
        }}
      >
        {cama}
      </button>
      {abierta && (
        <Hoja
          titulo="Lugar disponible"
          alCerrar={() => {
            abrir(false);
          }}
        >
          <p>La recuperación se reserva para la clase, sin asignar una hamaca específica.</p>
          <ReservarRecuperacion fecha={datos.fecha.id} />
        </Hoja>
      )}
    </>
  );
}
