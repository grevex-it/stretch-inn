import { z } from "zod";

const numero = z.number().int();
const dinero = numero;
const porSede = { sedeId: z.uuid() };
export const pedidoDeReporte = z
  .object({
    desde: z.iso.date(),
    hasta: z.iso.date(),
    sedes: z.string().min(1),
  })
  .refine(
    ({ desde, hasta }) => desde <= hasta && (Date.parse(hasta) - Date.parse(desde)) / 86400000 < 62,
    "Elegí un período de hasta 62 días.",
  );
export const reporte = z.object({
  caja: z.array(
    z.object({
      ...porSede,
      cobrado: dinero,
      porMedio: z.record(z.string(), dinero),
      pagos: numero,
      anulados: numero,
    }),
  ),
  gastos: z.array(
    z.object({
      ...porSede,
      gastado: dinero,
      porCategoria: z.record(z.string(), dinero),
      gastos: numero,
      anulados: numero,
    }),
  ),
  cuotas: z.array(
    z.object({
      ...porSede,
      generadas: numero,
      generado: dinero,
      impagas: numero,
      adeudado: dinero,
      alumnosConDeuda: numero,
    }),
  ),
  ocupacion: z.array(
    z.object({
      ...porSede,
      cupos: numero.nonnegative(),
      ocupados: numero.nonnegative(),
      libres: numero.nonnegative(),
    }),
  ),
  asistencia: z.array(
    z.object({
      ...porSede,
      fechas: numero,
      canceladas: numero,
      presentes: numero,
      ausentes: numero,
      avisos: numero,
      recuperaciones: numero,
    }),
  ),
  alumnos: z.object({ altas: numero, bajas: numero, activos: numero }).nullable(),
});
export type Reporte = z.infer<typeof reporte>;
