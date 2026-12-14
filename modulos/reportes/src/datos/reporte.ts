import { cuotasEnPeriodo } from "@app/abonos";
import { asistenciaEnPeriodo, ocupacionEnPeriodo } from "@app/asistencia";
import { cobradoEnPeriodo } from "@app/caja";
import { gastadoEnPeriodo } from "@app/gastos";
import { sedesDelCentro } from "@app/identidad";
import { alumnosEnPeriodo } from "@app/personas";
import type { ContextoCentro } from "@app/nucleo";
import { enContexto, type Base } from "@app/plataforma";
import { alcance } from "./alcance.ts";

export function consultarReporte(
  base: Base,
  quien: ContextoCentro,
  filtro: { sedes: string[]; desde: string; hasta: string },
) {
  return enContexto(base, quien, async (tx) => {
    const autorizadas = alcance(quien, filtro.sedes, await sedesDelCentro(tx));
    const periodo = { desde: filtro.desde, hasta: filtro.hasta };
    // Una conexión de transacción ejecuta consultas secuenciales.
    const caja = await cobradoEnPeriodo(tx, { ...periodo, sedes: autorizadas.caja });
    const gastos = await gastadoEnPeriodo(tx, { ...periodo, sedes: autorizadas.gastos });
    const cuotas = await cuotasEnPeriodo(tx, { ...periodo, sedes: autorizadas.cuotas });
    const asistencia = await asistenciaEnPeriodo(tx, { ...periodo, sedes: autorizadas.asistencia });
    const ocupacion = await ocupacionEnPeriodo(tx, { ...periodo, sedes: autorizadas.asistencia });
    const alumnos = autorizadas.alumnos ? await alumnosEnPeriodo(tx, periodo) : null;
    return { caja, gastos, cuotas, asistencia, ocupacion, alumnos };
  });
}
