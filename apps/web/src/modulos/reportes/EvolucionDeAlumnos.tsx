import { mesCorto, ultimosMeses } from "./periodo.ts";
import { useReportesDeMeses, type Alcance } from "./serie.ts";
import alumnos from "./Alumnos.module.css";
import estilos from "./SerieDeBalance.module.css";

export function EvolucionDeAlumnos({ mes, alcance }: { mes: string; alcance: Alcance }) {
  const meses = ultimosMeses(mes, 6);
  const reportes = useReportesDeMeses(meses, alcance);
  const filas = reportes.map((r) => r?.alumnos);
  const maximo = Math.max(1, ...filas.map((f) => Math.max(f?.altas ?? 0, f?.bajas ?? 0)));
  return (
    <section className={alumnos.evolucion}>
      <h2>Evolución de alumnos del centro</h2>
      <ul className={estilos.leyenda} aria-label="Referencias">
        <li className={estilos.ingresos}>Altas</li>
        <li className={estilos.gastos}>Bajas</li>
      </ul>
      <div className={estilos.grafico} aria-hidden="true">
        {meses.map((m, i) => {
          const fila = filas[i];
          return (
            <div key={m} className={estilos.columna}>
              <div className={estilos.barras}>
                {fila ? (
                  <>
                    <span
                      className={`${estilos.barra} ${estilos.ingresos}`}
                      title={`Altas: ${String(fila.altas)}`}
                      style={{ blockSize: String((100 * fila.altas) / maximo) + "%" }}
                    />
                    <span
                      className={`${estilos.barra} ${estilos.gastos}`}
                      title={`Bajas: ${String(fila.bajas)}`}
                      style={{ blockSize: String((100 * fila.bajas) / maximo) + "%" }}
                    />
                  </>
                ) : (
                  "—"
                )}
              </div>
              <span className={estilos.eje}>{mesCorto(m)}</span>
            </div>
          );
        })}
      </div>
      <Tabla meses={meses} reportes={reportes} />
      <p>Las reactivaciones no conservan la baja anterior.</p>
    </section>
  );
}

function Tabla({
  meses,
  reportes,
}: {
  meses: string[];
  reportes: ReturnType<typeof useReportesDeMeses>;
}) {
  return (
    <div className={estilos.desborde}>
      <table className={estilos.tabla} aria-label="Alumnos por mes">
        <thead>
          <tr>
            <th scope="col">Mes</th>
            <th scope="col">Altas</th>
            <th scope="col">Bajas</th>
            <th scope="col">Activos</th>
          </tr>
        </thead>
        <tbody>
          {meses.map((m, i) => {
            const datos = reportes[i]?.alumnos;
            return (
              <tr key={m}>
                <th scope="row">
                  {mesCorto(m)} {m.slice(0, 4)}
                </th>
                <td>{datos?.altas ?? "—"}</td>
                <td>{datos?.bajas ?? "—"}</td>
                <td>{datos?.activos ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
