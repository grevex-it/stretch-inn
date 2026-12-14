// «Alumnos hoy» (0028): quién falta (y si es por un viaje), quién recupera, quién está de viaje y
// cuándo vuelve, y, con personas.ver, los alumnos con datos incompletos. Cada lista en una fila que
// se despliega con los alumnos.
import type { DiaDeAsistencia, PaginaDeAlumnos } from "@app/contratos";
import estilos from "./AlumnosDeHoy.module.css";
import { FilaDesplegable, type Renglon } from "./FilaDesplegable.tsx";
import { FALTA, FICHA, icono, RECUPERA, TORTA, VIAJE } from "./iconos-de-hoy.tsx";

type AlumnoDelDia = DiaDeAsistencia["faltan"]["elementos"][number];
/** Hora y nombre de cada clase de hoy, por id de la fecha. */
export type ClasesPorFecha = Map<string, { hora: string; nombre: string }>;

const diaYMes = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

function nombres(lista: AlumnoDelDia[]): string {
  return lista.map((a) => `${a.nombre} ${a.apellido.charAt(0)}.`).join(", ");
}

function renglones(lista: AlumnoDelDia[], clases: ClasesPorFecha): Renglon[] {
  return lista.map((a) => {
    const clase = clases.get(a.fechaId);
    const deViaje = a.viajeHasta === null ? "" : " · de viaje";
    return {
      id: `${a.alumnoId}-${a.fechaId}`,
      principal: `${a.apellido}, ${a.nombre}`,
      secundario: (clase ? `${clase.hora} · ${clase.nombre}` : "") + deViaje,
    };
  });
}

/** Una vez por alumno: puede faltar a más de una clase del día por el mismo viaje. */
function deViaje(faltan: AlumnoDelDia[]) {
  const porAlumno = new Map<string, AlumnoDelDia & { viajeHasta: string }>();
  for (const a of faltan) {
    if (a.viajeHasta !== null) porAlumno.set(a.alumnoId, { ...a, viajeHasta: a.viajeHasta });
  }
  return [...porAlumno.values()];
}

function DeViaje({ faltan }: { faltan: AlumnoDelDia[] }) {
  const viajan = deViaje(faltan);
  if (viajan.length === 0) return null;
  return (
    <FilaDesplegable
      titulo="De viaje"
      detalle={viajan
        .map((a) => `${a.nombre} ${a.apellido}, vuelve el ${diaYMes(a.viajeHasta)}`)
        .join(" · ")}
      cantidad={String(viajan.length)}
      renglones={viajan.map((a) => ({
        id: a.alumnoId,
        principal: `${a.apellido}, ${a.nombre}`,
        secundario: `vuelve el ${diaYMes(a.viajeHasta)}`,
      }))}
      icono={icono(VIAJE)}
    />
  );
}

function queFalta(alumno: PaginaDeAlumnos["elementos"][number]): string {
  const falta = [
    alumno.telefono === null ? "celular" : null,
    alumno.fichaMedicaFirmada ? null : "ficha médica",
  ].filter((dato) => dato !== null);
  return falta.join(" y ");
}

function Cumpleanos({ cumplen }: { cumplen: PaginaDeAlumnos }) {
  if (cumplen.total === 0) return null;
  const [primero] = cumplen.elementos;
  const detalle =
    cumplen.total === 1 && primero
      ? `${primero.nombre} ${primero.apellido} cumple hoy`
      : `${String(cumplen.total)} alumnos cumplen hoy`;
  return (
    <FilaDesplegable
      titulo="Cumpleaños"
      detalle={detalle}
      cantidad={String(cumplen.total)}
      renglones={cumplen.elementos.map((a) => ({
        id: a.id,
        principal: `${a.apellido}, ${a.nombre}`,
        secundario: a.telefono ?? "Sin celular",
      }))}
      icono={icono(TORTA)}
    />
  );
}

function FaltanDatos({ incompletos }: { incompletos: PaginaDeAlumnos }) {
  if (incompletos.total === 0) return null;
  return (
    <FilaDesplegable
      titulo="Faltan datos"
      detalle={
        incompletos.total === 1
          ? "1 alumno con datos incompletos"
          : `${String(incompletos.total)} alumnos con datos incompletos`
      }
      cantidad={String(incompletos.total)}
      renglones={incompletos.elementos.map((a) => ({
        id: a.id,
        principal: `${a.apellido}, ${a.nombre}`,
        secundario: queFalta(a),
      }))}
      icono={icono(FICHA)}
    />
  );
}

export function AlumnosDeHoy({
  dia,
  clases,
  incompletos,
  cumplen,
}: {
  dia: DiaDeAsistencia;
  clases: ClasesPorFecha;
  incompletos: PaginaDeAlumnos | undefined;
  cumplen: PaginaDeAlumnos | undefined;
}) {
  const { faltan, recuperan } = dia;
  return (
    <section className={estilos.bloque} aria-labelledby="alumnos-hoy">
      <h2 id="alumnos-hoy">Alumnos hoy</h2>
      <div className={estilos.tarjeta}>
        <FilaDesplegable
          titulo="Faltan hoy"
          detalle={faltan.total === 0 ? "Nadie avisó que falta" : nombres(faltan.elementos)}
          cantidad={String(faltan.total)}
          renglones={renglones(faltan.elementos, clases)}
          icono={icono(FALTA)}
        />
        <FilaDesplegable
          titulo="Recuperan hoy"
          detalle={recuperan.total === 0 ? "Nadie recupera hoy" : nombres(recuperan.elementos)}
          cantidad={String(recuperan.total)}
          renglones={renglones(recuperan.elementos, clases)}
          icono={icono(RECUPERA)}
        />
        <DeViaje faltan={faltan.elementos} />
        {cumplen && <Cumpleanos cumplen={cumplen} />}
        {incompletos && <FaltanDatos incompletos={incompletos} />}
      </div>
    </section>
  );
}
