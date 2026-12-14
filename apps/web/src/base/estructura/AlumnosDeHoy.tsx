// «Alumnos hoy» y «Para hacer hoy» (0028): quién falta, quién recupera y las cuotas sin pagar de
// la sede, cada una en una fila que se despliega con los alumnos.
import type { DiaDeAsistencia, PaginaDeImpagas } from "@app/contratos";
import { pesos } from "../controles/ListaRemota.tsx";
import estilos from "./AlumnosDeHoy.module.css";
import { FilaDesplegable, type Renglon } from "./FilaDesplegable.tsx";

type AlumnoDelDia = DiaDeAsistencia["faltan"]["elementos"][number];
/** Hora y nombre de cada clase de hoy, por id de la fecha. */
export type ClasesPorFecha = Map<string, { hora: string; nombre: string }>;

const FALTA = (
  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 8l5 5M22 8l-5 5" />
);
const RECUPERA = <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />;
const PLATA = <path d="M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />;

function icono(trazo: React.ReactNode) {
  return <svg viewBox="0 0 24 24">{trazo}</svg>;
}

function nombres(lista: AlumnoDelDia[]): string {
  return lista.map((a) => `${a.nombre} ${a.apellido.charAt(0)}.`).join(", ");
}

function renglones(lista: AlumnoDelDia[], clases: ClasesPorFecha): Renglon[] {
  return lista.map((a) => {
    const clase = clases.get(a.fechaId);
    return {
      id: `${a.alumnoId}-${a.fechaId}`,
      principal: `${a.apellido}, ${a.nombre}`,
      secundario: clase ? `${clase.hora} · ${clase.nombre}` : "",
    };
  });
}

export function AlumnosDeHoy({ dia, clases }: { dia: DiaDeAsistencia; clases: ClasesPorFecha }) {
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
      </div>
    </section>
  );
}

export function ParaHacerHoy({ cuotas }: { cuotas: PaginaDeImpagas }) {
  const renglonesDeCuotas = cuotas.elementos.map((cuota) => ({
    id: cuota.id,
    principal: cuota.alumno
      ? `${cuota.alumno.apellido}, ${cuota.alumno.nombre}`
      : "Alumno que ya no está",
    secundario: `${pesos.format(cuota.monto)} · desde el ${cuota.desde.split("-").reverse().join("/")}`,
  }));
  return (
    <section className={estilos.bloque} aria-labelledby="para-hacer-hoy">
      <h2 id="para-hacer-hoy">Para hacer hoy</h2>
      <div className={estilos.tarjeta}>
        <FilaDesplegable
          titulo="Cuotas sin pagar"
          detalle={
            cuotas.total === 1 ? "1 cuota en la sede" : `${String(cuotas.total)} cuotas en la sede`
          }
          cantidad={pesos.format(cuotas.adeudado)}
          renglones={renglonesDeCuotas}
          icono={icono(PLATA)}
        />
      </div>
    </section>
  );
}
