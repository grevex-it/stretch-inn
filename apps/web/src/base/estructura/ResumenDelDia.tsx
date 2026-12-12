// Resumen de Hoy (0028): clases que se dan y lugares ocupados, sin contar las canceladas. Los
// demás números del diseño (vienen, faltan, recuperan, a cobrar) esperan su consulta en la API.
import estilos from "./ResumenDelDia.module.css";
import type { Turno } from "./estado-de-clase.ts";

export function ResumenDelDia({ turnos }: { turnos: Turno[] }) {
  const vigentes = turnos.filter((turno) => !turno.cancelada);
  const ocupados = vigentes.reduce((suma, turno) => suma + turno.inscriptos, 0);
  const cupo = vigentes.reduce((suma, turno) => suma + turno.cupo, 0);
  return (
    <section className={estilos.resumen} aria-label="Resumen del día">
      <dl className={estilos.datos}>
        <div className={estilos.dato}>
          <dt>Clases</dt>
          <dd>{vigentes.length}</dd>
        </div>
        <div className={estilos.dato}>
          <dt>Lugares ocupados</dt>
          <dd>{`${String(ocupados)} de ${String(cupo)}`}</dd>
        </div>
      </dl>
    </section>
  );
}
