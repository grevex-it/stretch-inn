// Resumen de Hoy (0028): clases que se dan y lugares ocupados, sin contar las canceladas, y con
// la asistencia del día, quiénes vienen (los ocupados, menos los que faltan, más los que
// recuperan), faltan y recuperan.
import type { DiaDeAsistencia } from "@app/contratos";
import estilos from "./ResumenDelDia.module.css";
import type { Turno } from "./estado-de-clase.ts";

export function ResumenDelDia({
  turnos,
  dia,
}: {
  turnos: Turno[];
  dia: DiaDeAsistencia | undefined;
}) {
  const vigentes = turnos.filter((turno) => !turno.cancelada);
  const ocupados = vigentes.reduce((suma, turno) => suma + turno.inscriptos, 0);
  const cupo = vigentes.reduce((suma, turno) => suma + turno.cupo, 0);
  const datos: [string, string][] = [
    ["Clases", String(vigentes.length)],
    ["Lugares ocupados", `${String(ocupados)} de ${String(cupo)}`],
  ];
  if (dia) {
    const vienen = ocupados - dia.faltan.total + dia.recuperan.total;
    datos.push(
      ["Vienen", String(vienen)],
      ["Faltan", String(dia.faltan.total)],
      ["Recuperan", String(dia.recuperan.total)],
    );
  }
  return (
    <section className={estilos.resumen} aria-label="Resumen del día">
      <dl className={estilos.datos}>
        {datos.map(([nombre, valor]) => (
          <div key={nombre} className={estilos.dato}>
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
