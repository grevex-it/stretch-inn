import clases from "./Clases.module.css";
import fin from "./Finanzas.module.css";
import estilos from "./Alumnos.module.css";
import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";

export type Props = { datos: Reporte; nombres: { id: string; nombre: string }[] };
const nombre = (nombres: Props["nombres"], id: string) =>
  nombres.find((s) => s.id === id)?.nombre ?? "Sede";
const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });

/** Alumnos del centro: altas, bajas y activos al cierre del período. */
export function AlumnosDelCentro({ alumnos }: { alumnos: NonNullable<Reporte["alumnos"]> }) {
  return (
    <div role="group" aria-label="Alumnos del centro">
      <dl className={estilos.indicadores}>
        <div>
          <dt>Altas</dt>
          <dd>{alumnos.altas}</dd>
        </div>
        <div>
          <dt>Bajas</dt>
          <dd>{alumnos.bajas}</dd>
        </div>
        <div className={estilos.activos}>
          <dt>Activos al cierre</dt>
          <dd>{alumnos.activos}</dd>
        </div>
      </dl>
    </div>
  );
}

function movimientos(datos: Reporte) {
  return [
    {
      titulo: "Cobros",
      filas: datos.caja.map((f) => ({
        ...f,
        monto: f.cobrado,
        cantidad: f.pagos,
        concepto: f.pagos === 1 ? "pago" : "pagos",
      })),
    },
    {
      titulo: "Gastos",
      filas: datos.gastos.map((f) => ({
        ...f,
        monto: f.gastado,
        cantidad: f.gastos,
        concepto: f.gastos === 1 ? "gasto" : "gastos",
      })),
    },
  ];
}

export function Finanzas({ datos, nombres }: Props) {
  const saldo = saldoDe(datos);
  const grupos = movimientos(datos);
  if (!datos.caja.length && !datos.gastos.length) return null;
  return (
    <div className={fin.balance} role="group" aria-label="Balance del período">
      {grupos.map(
        ({ titulo, filas }) =>
          filas.length > 0 && (
            <section key={titulo} aria-label={titulo}>
              <h2>{titulo}</h2>
              <strong>{pesos.format(filas.reduce((total, f) => total + f.monto, 0))}</strong>
              {filas.map((f) => (
                <div className={fin.sede} key={f.sedeId}>
                  <span>
                    {nombre(nombres, f.sedeId)}
                    {(filas.length > 1 || saldo === null) && <>: {pesos.format(f.monto)}</>}
                  </span>
                  <span>
                    {f.cantidad} {f.concepto} · {f.anulados}{" "}
                    {f.anulados === 1 ? "anulado" : "anulados"}
                  </span>
                </div>
              ))}
            </section>
          ),
      )}
      {saldo !== null && (
        <section className={fin.saldo}>
          <h2>Saldo del período</h2>
          <strong>{pesos.format(saldo)}</strong>
          <p>Cobros menos gastos</p>
        </section>
      )}
    </div>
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

export function Cuotas({ datos: { cuotas }, nombres }: Props) {
  if (!cuotas.length) return null;
  return (
    <section aria-labelledby="cuotas-del-periodo" className={fin.cuotas}>
      <h2 id="cuotas-del-periodo">Cuotas</h2>
      <TotalesCuotas cuotas={cuotas} />
      {cuotas.map((f) => (
        <div className={fin.detalle} key={f.sedeId}>
          <div className={fin.sede}>
            <strong>{nombre(nombres, f.sedeId)}</strong>
            <span>
              {f.alumnosConDeuda} {f.alumnosConDeuda === 1 ? "alumno" : "alumnos"} con deuda
            </span>
          </div>
          {cuotas.length > 1 && <TotalesCuotas cuotas={[f]} />}
        </div>
      ))}
    </section>
  );
}

export function Asistencia({ datos, nombres }: Props) {
  if (!datos.asistencia.length) return null;
  return (
    <section className={estilos.sedes} aria-labelledby="asistencia-por-sede">
      <h2 id="asistencia-por-sede">Asistencia por sede</h2>
      {datos.asistencia.map((f) => (
        <div className={estilos.sede} key={f.sedeId}>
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
    <dl className={fin.totales}>
      <div>
        <dt>
          Generadas <span>{generadas}</span>
        </dt>
        <dd>{pesos.format(generado)}</dd>
      </div>
      <div>
        <dt>
          Impagas al cierre <span>{impagas}</span>
        </dt>
        <dd>{pesos.format(adeudado)}</dd>
      </div>
    </dl>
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
    <section className={clases.periodo}>
      <h2>Ocupación y cupos</h2>
      <details>
        <summary>Cómo se calcula</summary>
        <p>
          Se usa el cupo vigente. Para horarios que ya empezaron, se cuentan solo las fechas
          armadas. También se incluyen los horarios futuros programados. Los avisos de ausencia
          liberan cupos y las recuperaciones los ocupan.
        </p>
      </details>
      <div role="group" aria-label="Cupos del período">
        <dl className={clases.indicadores}>
          <div>
            <dt>Cupos</dt>
            <dd>{total.cupos}</dd>
          </div>
          <div>
            <dt>Ocupados</dt>
            <dd>{total.ocupados}</dd>
          </div>
          <div>
            <dt>Libres</dt>
            <dd>{total.libres}</dd>
          </div>
          <div className={clases.principal}>
            <dt>Ocupación</dt>
            <dd>{total.cupos ? porcentaje.format(total.ocupados / total.cupos) : "—"}</dd>
          </div>
        </dl>
      </div>
      {(datos.ocupacion.length > 1 || total.cupos === 0) &&
        datos.ocupacion.map((fila) => (
          <p className={clases.sede} key={fila.sedeId}>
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
