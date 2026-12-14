// «Ocupación por horario» del Resumen (0028): los primeros seis horarios del día, cada uno con su
// clase típica (fijos sobre cupo) y una barra en tres niveles; arriba, el promedio de la semana,
// que abre Ocupación, y abajo la leyenda. Las clases salen de la agenda: necesita agenda.ver y una
// sede.
import { useId } from "react";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { usePermiso } from "../../base/sesion.ts";
import { todasLasClases } from "../agenda/index.ts";
import { Icono } from "./iconos.tsx";
import {
  NIVELES,
  nivel,
  ocupacionDe,
  porcentaje,
  porClase,
  type Horario,
  type Nivel,
} from "./ocupacion.ts";
import estilos from "./Paneles.module.css";

const color = (n: Nivel) => estilos[n] ?? "";
const A_LA_VISTA = 6;

function Fila({ horario }: { horario: Horario }) {
  const clase = porClase(horario);
  const ancho = Math.min(100, porcentaje(clase.inscriptos, clase.cupo));
  return (
    <li className={estilos.horario}>
      <span className={estilos.hora}>{horario.hora}</span>{" "}
      <span className={estilos.clase}>
        <span className={estilos.nombreDeClase}>{horario.nombre}</span>
        <span className={estilos.barra} aria-hidden="true">
          <span
            className={`${estilos.relleno} ${color(nivel(clase))}`}
            style={{ inlineSize: `${String(ancho)}%` }}
          />
        </span>
      </span>{" "}
      <span className={estilos.fraccion}>
        {clase.inscriptos}/{clase.cupo}
      </span>
    </li>
  );
}

function Leyenda() {
  return (
    <div className={estilos.pie}>
      {NIVELES.map(({ nivel: n, nombre }) => (
        <span key={n} className={estilos.leyenda}>
          <span className={`${estilos.punto} ${color(n)}`} aria-hidden="true" />
          {nombre}
        </span>
      ))}
    </div>
  );
}

interface Propiedades {
  sede: string;
  irA: (pestana: string) => void;
}

interface PropsDeEncabezado {
  titulo: string;
  promedio: string | null;
  irA: Propiedades["irA"];
}

function Encabezado({ titulo, promedio, irA }: PropsDeEncabezado) {
  return (
    <div className={estilos.encabezado}>
      <h2 id={titulo} className={estilos.titulo}>
        <span className={estilos.icono}>
          <Icono nombre="ocupacion" />
        </span>
        Ocupación por horario
      </h2>
      {promedio && (
        <button
          type="button"
          className={`${estilos.ver} ${estilos.porcentaje}`}
          aria-label={`${promedio}: ver ocupación`}
          onClick={() => {
            irA("Ocupación");
          }}
        >
          {promedio}
          <Icono nombre="ver" tamano={16} />
        </button>
      )}
    </div>
  );
}

function Contenido({ sede, irA, titulo }: Propiedades & { titulo: string }) {
  const consulta = useConsultaDelOrigen({
    queryKey: ["/agenda/clases", sede, "todas"],
    queryFn: (origen) => todasLasClases(sede, origen),
  });
  const datos = consulta.data ? ocupacionDe(consulta.data) : null;
  const promedio = datos ? `${String(porcentaje(datos.inscriptos, datos.cupo))}%` : null;
  return (
    <>
      <Encabezado titulo={titulo} promedio={datos?.horarios.length ? promedio : null} irA={irA} />
      {consulta.isPending ? (
        <p className={estilos.vacio} role="status">
          Cargando…
        </p>
      ) : consulta.isError ? (
        <p className={estilos.vacio} role="alert">
          No se pudo cargar la ocupación.
        </p>
      ) : datos && datos.horarios.length > 0 ? (
        <ul className={estilos.lista}>
          {datos.horarios.slice(0, A_LA_VISTA).map((h) => (
            <Fila key={`${h.hora} ${h.nombre}`} horario={h} />
          ))}
        </ul>
      ) : (
        <p className={estilos.vacio}>La sede todavía no tiene clases.</p>
      )}
      <Leyenda />
    </>
  );
}

export function PanelDeOcupacion(propiedades: Propiedades) {
  const titulo = useId();
  const permitido = usePermiso("agenda.ver");
  if (!permitido || propiedades.sede === "todas") return null;
  return (
    <section aria-labelledby={titulo} className={estilos.tarjeta}>
      <Contenido {...propiedades} titulo={titulo} />
    </section>
  );
}
