// Cuántos presentes, ausentes y sin marcar hay en la página de la planilla (0028), contando lo
// marcado que todavía no se guardó.
import type { PlanillaDeAsistencia } from "@app/contratos";
import type { Marcas } from "./lotes.ts";
import estilos from "./ResumenDePlanilla.module.css";

type Renglon = PlanillaDeAsistencia["alumnos"]["elementos"][number];

function contar(cantidad: number, singular: string, plural: string): string {
  return `${String(cantidad)} ${cantidad === 1 ? singular : plural}`;
}

export function ResumenDePlanilla({
  alumnos,
  marcas,
}: {
  alumnos: Renglon[];
  marcas: Marcas | null;
}) {
  let presentes = 0;
  let ausentes = 0;
  for (const item of alumnos) {
    const estado = marcas?.pendientes.get(item.alumnoId) ?? item.estado;
    if (estado === "presente") presentes += 1;
    else if (estado === "ausente") ausentes += 1;
  }
  const sinMarcar = alumnos.length - presentes - ausentes;
  return (
    <div className={estilos.resumen} role="group" aria-label="Resumen de la planilla">
      <span className={`${estilos.dato} ${estilos.presentes}`}>
        {contar(presentes, "presente", "presentes")}
      </span>
      <span className={`${estilos.dato} ${estilos.ausentes}`}>
        {contar(ausentes, "ausente", "ausentes")}
      </span>
      <span className={estilos.dato}>{`${String(sinMarcar)} sin marcar`}</span>
    </div>
  );
}
