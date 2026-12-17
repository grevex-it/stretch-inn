import { useState } from "react";
import { saldoDe } from "./Resultados.tsx";
// «Ingresos y gastos» del diseño (0028): los últimos seis meses hasta el elegido, en barras de a
// pares (ingresos y gastos, un solo eje) y en una tabla con el resultado de cada mes.
import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { mesCorto, nombreDelMes, ultimosMeses } from "./periodo.ts";
import { useReportesDeMeses, type Alcance } from "./serie.ts";
import estilos from "./SerieDeBalance.module.css";

interface Fila {
  mes: string;
  ingresos: number;
  gastos: number;
}

function filaDe(mes: string, datos: Reporte | undefined): Fila | null {
  if (!datos || saldoDe(datos) === null) return null;
  return {
    mes,
    ingresos: datos.caja.reduce((s, f) => s + f.cobrado, 0),
    gastos: datos.gastos.reduce((s, f) => s + f.gastado, 0),
  };
}

interface PropsSerie {
  mes: string;
  alcance: Alcance;
  compacto?: boolean;
}
export function SerieDeBalance({ mes, alcance, compacto }: PropsSerie) {
  const meses = ultimosMeses(mes, 6);
  const reportes = useReportesDeMeses(meses, alcance);
  const filas = meses.map((m, i) => filaDe(m, reportes[i]));
  const maximo = Math.max(1, ...filas.map((f) => (f ? Math.max(f.ingresos, f.gastos) : 0)));
  return (
    <section
      className={compacto ? estilos.serie : `${estilos.serie} ${estilos.completa}`}
      aria-labelledby="ingresos-y-gastos"
    >
      <h2 id="ingresos-y-gastos">Ingresos y gastos</h2>
      <ul className={estilos.leyenda} aria-label="Referencias">
        <li className={estilos.ingresos}>Ingresos</li>
        <li className={estilos.gastos}>Gastos</li>
      </ul>
      <div className={estilos.grafico} aria-hidden="true">
        {filas.map((fila, i) => (
          <div key={meses[i]} className={estilos.columna}>
            <div className={estilos.barras}>
              {!fila && "—"}
              {fila && (
                <>
                  <span
                    className={`${estilos.barra} ${estilos.ingresos}`}
                    style={{ blockSize: `${String((fila.ingresos / maximo) * 100)}%` }}
                    title={`Ingresos de ${nombreDelMes(fila.mes)}: ${pesos.format(fila.ingresos)}`}
                  />
                  <span
                    className={`${estilos.barra} ${estilos.gastos}`}
                    style={{ blockSize: `${String((fila.gastos / maximo) * 100)}%` }}
                    title={`Gastos de ${nombreDelMes(fila.mes)}: ${pesos.format(fila.gastos)}`}
                  />
                </>
              )}
            </div>
            <span className={estilos.eje}>{mesCorto(meses[i] ?? mes)}</span>
          </div>
        ))}
      </div>
      {compacto ? (
        <details>
          <summary>Ver importes por mes</summary>
          <TablaDeBalance meses={meses} filas={filas} />
        </details>
      ) : (
        <DetalleMensual meses={meses} filas={filas} />
      )}
    </section>
  );
}

function DetalleMensual(props: { meses: string[]; filas: (Fila | null)[] }) {
  const [abierto, mostrar] = useState(false);
  return (
    <>
      <button
        type="button"
        className={estilos.alternar}
        aria-expanded={abierto}
        onClick={() => {
          mostrar(!abierto);
        }}
      >
        {abierto ? "Ocultar importes por mes" : "Ver importes por mes"}
      </button>
      <TablaDeBalance {...props} />
    </>
  );
}

function TablaDeBalance({ meses, filas }: { meses: string[]; filas: (Fila | null)[] }) {
  return (
    <div className={estilos.desborde}>
      <table className={estilos.tabla} aria-label="Ingresos y gastos por mes">
        <thead>
          <tr>
            <th scope="col">Mes</th>
            <th scope="col">Ingresos</th>
            <th scope="col">Gastos</th>
            <th scope="col">Resultado</th>
          </tr>
        </thead>
        <tbody>
          {meses.map((m, i) => {
            const fila = filas[i];
            return (
              <tr key={m}>
                <th scope="row">
                  <abbr title={nombreDelMes(m)}>{`${mesCorto(m)} ${m.slice(0, 4)}`}</abbr>
                </th>
                <td data-etiqueta="Ingresos">{fila ? pesos.format(fila.ingresos) : "—"}</td>
                <td data-etiqueta="Gastos">{fila ? pesos.format(fila.gastos) : "—"}</td>
                <td data-etiqueta="Resultado">
                  {fila ? pesos.format(fila.ingresos - fila.gastos) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
