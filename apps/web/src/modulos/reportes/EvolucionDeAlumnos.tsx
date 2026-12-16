import { mesCorto, ultimosMeses } from "./periodo.ts";
import { useReportesDeMeses, type Alcance } from "./serie.ts";
import estilos from "./SerieDeBalance.module.css";

export function EvolucionDeAlumnos({ mes, alcance }: { mes: string; alcance: Alcance }) {
  const meses = ultimosMeses(mes, 6);
  const reportes = useReportesDeMeses(meses, alcance);
  return (
    <section>
      <h2>Evolución de alumnos</h2>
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
    </section>
  );
}
