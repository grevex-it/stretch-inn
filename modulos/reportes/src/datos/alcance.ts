import { id, puede, type ContextoCentro, type Permiso } from "@app/nucleo";

export function alcance(
  quien: ContextoCentro,
  pedidas: readonly string[],
  todas: readonly string[],
) {
  const autorizadas = [...new Set(pedidas)].filter((sede) =>
    puede(quien, "reportes.ver", id<"Sede">(sede)),
  );
  const con = (permiso: Permiso) =>
    autorizadas.filter((sede) => puede(quien, permiso, id<"Sede">(sede)));
  return {
    caja: con("caja.ver"),
    gastos: con("gastos.ver"),
    cuotas: con("abonos.ver"),
    asistencia: autorizadas.filter(
      (sede) =>
        puede(quien, "asistencia.ver", id<"Sede">(sede)) &&
        puede(quien, "agenda.ver", id<"Sede">(sede)),
    ),
    alumnos:
      todas.length > 0 &&
      todas.every(
        (sede) =>
          puede(quien, "personas.ver", id<"Sede">(sede)) &&
          puede(quien, "reportes.ver", id<"Sede">(sede)),
      ),
  };
}
