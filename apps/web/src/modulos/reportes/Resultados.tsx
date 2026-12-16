import estilos from "./SerieDeBalance.module.css";
import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";

export type Props = { datos: Reporte; nombres: { id: string; nombre: string }[] };
const nombre = (nombres: Props["nombres"], id: string) =>
  nombres.find((s) => s.id === id)?.nombre ?? "Sede";
const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });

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
  if (!datos.asistencia.length) return null;
  return (
    <section>
      <h2>Asistencia</h2>
      {datos.asistencia.map((f) => (
        <div key={f.sedeId}>
          <h3>{nombre(nombres, f.sedeId)}</h3>
          <dl className={estilos.asistencia}>
            <div>
              <dt>Presentes</dt>
              <dd>{f.presentes}</dd>
            </div>
            <div>
              <dt>Ausentes</dt>
              <dd>{f.ausentes}</dd>
            </div>
            <div>
              <dt>Avisos</dt>
              <dd>{f.avisos}</dd>
            </div>
            <div>
              <dt>Recuperaciones</dt>
              <dd>{f.recuperaciones}</dd>
            </div>
            <div>
              <dt>Fechas en agenda</dt>
              <dd>{f.fechas}</dd>
            </div>
            <div>
              <dt>Canceladas</dt>
              <dd>{f.canceladas}</dd>
            </div>
          </dl>
        </div>
      ))}
    </section>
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

/** Cupos, ocupados y libres del período, en total y por sede. */
export function OcupacionDelPeriodo({ datos, nombres }: Props) {
  if (datos.ocupacion.length === 0) return null;
  const total = datos.ocupacion.reduce(
    (suma, fila) => ({
      cupos: suma.cupos + fila.cupos,
      ocupados: suma.ocupados + fila.ocupados,
      libres: suma.libres + fila.libres,
    }),
    { cupos: 0, ocupados: 0, libres: 0 },
  );
  return (
    <section>
      <h2>Ocupación y cupos</h2>
      <p>
        Se usa el cupo vigente. Para horarios que ya empezaron, se cuentan solo las fechas armadas.
        También se incluyen los horarios futuros programados. Los avisos de ausencia liberan cupos y
        las recuperaciones los ocupan.
      </p>
      <p>Total: {resumenOcupacion(total)}</p>
      {datos.ocupacion.map((fila) => (
        <p key={fila.sedeId}>
          {nombre(nombres, fila.sedeId)}: {resumenOcupacion(fila)}
        </p>
      ))}
    </section>
  );
}

function resumenOcupacion({
  cupos,
  ocupados,
  libres,
}: Pick<Reporte["ocupacion"][number], "cupos" | "ocupados" | "libres">) {
  if (cupos === 0) return "Sin clases computables en el período.";
  return `${cupos} ${cupos === 1 ? "cupo" : "cupos"} · ${ocupados} ${ocupados === 1 ? "ocupado" : "ocupados"} · ${libres} ${libres === 1 ? "libre" : "libres"} · ${porcentaje.format(ocupados / cupos)}`;
}
