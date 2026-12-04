// Un alumno, su estado y la acción para cambiarlo.
import type { PlanillaDeAsistencia } from "@app/contratos";
import { useRef } from "react";
import { AnularRecuperacion, AvisoDeAusencia } from "./AccionesDeFecha.tsx";
import type { Estado, Marcas } from "./lotes.ts";
import estilos from "./Asistencia.module.css";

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

function DatosDeAlumno({ item, marcas }: { item: Renglon; marcas: Marcas | null }) {
  const borrador = marcas?.pendientes.get(item.alumnoId);
  const pendiente = borrador !== undefined && borrador !== item.estado;
  return (
    <div>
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

function Marca({ item, marcas, nombre, elegido, pendiente }: PropsDeMarca) {
  const botonDeFila = useRef<HTMLButtonElement>(null);
  const siguiente = elegido === "ausente" ? "presente" : "ausente";
  const deshabilitado = marcas.guardando || (marcas.lleno && !pendiente);
  const accion = `Marcar ${siguiente}`;
  return (
    <div className={estilos.marca}>
      <button
        type="button"
        ref={botonDeFila}
        className={estilos.ver}
        aria-label={`${accion} a ${nombre}`}
        disabled={deshabilitado}
        onClick={() => {
          marcas.marcar(item.alumnoId, siguiente, item.estado);
        }}
      >
        {accion}
      </button>
      {elegido === null && (
        <button
          type="button"
          className={estilos.accionSuave}
          aria-label={`Marcar presente a ${nombre}`}
          disabled={deshabilitado}
          onClick={() => {
            marcas.marcar(item.alumnoId, "presente", item.estado);
            botonDeFila.current?.focus();
          }}
        >
          Marcar presente
        </button>
      )}
    </div>
  );
}
