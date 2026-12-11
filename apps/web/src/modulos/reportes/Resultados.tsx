import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";

export type Props = { datos: Reporte; nombres: { id: string; nombre: string }[] };
const nombre = (nombres: Props["nombres"], id: string) =>
  nombres.find((s) => s.id === id)?.nombre ?? "Sede";

/** Alumnos del centro: altas, bajas y activos al cierre del período. */
export function AlumnosDelCentro({ alumnos }: { alumnos: NonNullable<Reporte["alumnos"]> }) {
  return (
    <section>
      <h2>Alumnos del centro</h2>
      <p>
        {alumnos.altas} altas · {alumnos.bajas} bajas · {alumnos.activos} activos al cierre
      </p>
      <p>Las reactivaciones no conservan la baja anterior.</p>
    </section>
  );
}

export function Finanzas({ datos, nombres }: Props) {
  const cobrado = datos.caja.reduce((s, f) => s + f.cobrado, 0);
  const gastado = datos.gastos.reduce((s, f) => s + f.gastado, 0);
  return (
    <>
      {datos.caja.length > 0 && (
        <section>
          <h2>Cobros</h2>
          <p>
            Total cobrado: <strong>{pesos.format(cobrado)}</strong>
          </p>
          {datos.caja.map((f) => (
            <p key={f.sedeId}>
              {nombre(nombres, f.sedeId)}: {pesos.format(f.cobrado)} · {f.pagos} pagos ·{" "}
              {f.anulados} anulados
            </p>
          ))}
        </section>
      )}
      {datos.gastos.length > 0 && (
        <section>
          <h2>Gastos</h2>
          <p>
            Total gastado: <strong>{pesos.format(gastado)}</strong>
          </p>
          {datos.gastos.map((f) => (
            <p key={f.sedeId}>
              {nombre(nombres, f.sedeId)}: {pesos.format(f.gastado)} · {f.gastos} gastos ·{" "}
              {f.anulados} anulados
            </p>
          ))}
        </section>
      )}
      <Saldo datos={datos} />
    </>
  );
}

export function saldoDe(datos: Reporte): number | null {
  const ids = (filas: { sedeId: string }[]) =>
    filas
      .map((s) => s.sedeId)
      .sort()
      .join(",");
  if (ids(datos.caja) === "" || ids(datos.caja) !== ids(datos.gastos)) return null;
  const cobrado = datos.caja.reduce((s, f) => s + f.cobrado, 0);
  return cobrado - datos.gastos.reduce((s, f) => s + f.gastado, 0);
}

function Saldo({ datos }: { datos: Reporte }) {
  const saldo = saldoDe(datos);
  if (saldo === null) return null;
  return (
    <section>
      <h2>Saldo del período</h2>
      <p>
        <strong>{pesos.format(saldo)}</strong> · cobros menos gastos de las mismas sedes
      </p>
    </section>
  );
}

export function Cuotas({ datos, nombres }: Props) {
  return (
    <>
      {datos.cuotas.length > 0 && (
        <section>
          <h2>Cuotas</h2>
          <TotalesCuotas cuotas={datos.cuotas} />
          {datos.cuotas.map((f) => (
            <p key={f.sedeId}>
              {nombre(nombres, f.sedeId)}: {f.generadas} generadas ({pesos.format(f.generado)}); al
              cierre, {f.impagas} impagas ({pesos.format(f.adeudado)}), {f.alumnosConDeuda} alumnos
              con deuda
            </p>
          ))}
        </section>
      )}
    </>
  );
}

export function Asistencia({ datos, nombres }: Props) {
  return (
    <>
      {datos.asistencia.length > 0 && (
        <section>
          <h2>Asistencia</h2>
          <p>Fechas ya armadas en agenda.</p>
          {datos.asistencia.map((f) => (
            <p key={f.sedeId}>
              {nombre(nombres, f.sedeId)}: {f.fechas} fechas, {f.canceladas} canceladas;{" "}
              {f.presentes} presentes, {f.ausentes} ausentes, {f.avisos} avisos y {f.recuperaciones}{" "}
              recuperaciones
            </p>
          ))}
        </section>
      )}
    </>
  );
}

function TotalesCuotas({ cuotas }: { cuotas: Reporte["cuotas"] }) {
  const generadas = cuotas.reduce((total, fila) => total + fila.generadas, 0);
  const generado = cuotas.reduce((total, fila) => total + fila.generado, 0);
  const impagas = cuotas.reduce((total, fila) => total + fila.impagas, 0);
  const adeudado = cuotas.reduce((total, fila) => total + fila.adeudado, 0);
  return (
    <p>
      Total: {generadas} generadas ({pesos.format(generado)}); al cierre, {impagas} impagas (
      {pesos.format(adeudado)}).
    </p>
  );
}
