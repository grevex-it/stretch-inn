import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import estilos from "./Reportes.module.css";

type Props = { datos: Reporte; nombres: { id: string; nombre: string }[] };
const nombre = (nombres: Props["nombres"], id: string) =>
  nombres.find((s) => s.id === id)?.nombre ?? "Sede";

export function Resultados({ datos, nombres }: Props) {
  return (
    <div className={estilos.resultados}>
      <Finanzas datos={datos} nombres={nombres} />
      <Actividad datos={datos} nombres={nombres} />
      {datos.alumnos && (
        <section>
          <h2>Alumnos del centro</h2>
          <p>
            {datos.alumnos.altas} altas · {datos.alumnos.bajas} bajas · {datos.alumnos.activos}{" "}
            activos al cierre
          </p>
          <p>Las reactivaciones no conservan la baja anterior.</p>
        </section>
      )}
      {datos.caja.length + datos.gastos.length + datos.cuotas.length + datos.asistencia.length ===
        0 &&
        !datos.alumnos && <p>No tenés permisos para consultar datos en las sedes elegidas.</p>}
    </div>
  );
}

function Finanzas({ datos, nombres }: Props) {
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

function Saldo({ datos }: { datos: Reporte }) {
  const cajaIds = datos.caja
    .map((s) => s.sedeId)
    .sort()
    .join(",");
  const gastoIds = datos.gastos
    .map((s) => s.sedeId)
    .sort()
    .join(",");
  if (cajaIds === "" || cajaIds !== gastoIds) return null;
  const cobrado = datos.caja.reduce((s, f) => s + f.cobrado, 0);
  const gastado = datos.gastos.reduce((s, f) => s + f.gastado, 0);
  return (
    <section>
      <h2>Saldo del período</h2>
      <p>
        <strong>{pesos.format(cobrado - gastado)}</strong> · cobros menos gastos de las mismas sedes
      </p>
    </section>
  );
}

function Actividad({ datos, nombres }: Props) {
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
