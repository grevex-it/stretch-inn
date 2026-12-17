import { mesCorto, moverMes } from "./periodo.ts";
import { useReportesDeMeses, type Alcance } from "./serie.ts";
import { saldoDe } from "./Resultados.tsx";
import { SerieDeBalance } from "./SerieDeBalance.tsx";
import { pesos } from "../../base/controles/ListaRemota.tsx";
// El resumen del mes (0028): una tarjeta por tema que trae el reporte, que abre la pestaña del tema,
// y debajo los paneles Deudores y Ocupación por horario, cada uno con su permiso y una sede.
import type { Reporte } from "@app/contratos";
import { Icono } from "./iconos.tsx";
import { PanelDeDeudores } from "./PanelDeDeudores.tsx";
import { PanelDeOcupacion } from "./PanelDeOcupacion.tsx";
import paneles from "./Paneles.module.css";
import estilos from "./ResumenDeReportes.module.css";
import { principales, tarjetasDe, type Tarjeta } from "./tarjetas.tsx";

function Barra({ parte, total }: NonNullable<Tarjeta["barra"]>) {
  const ancho = total === 0 ? 100 : Math.round((parte / total) * 100);
  return (
    <span className={estilos.barraDeCuotas} aria-hidden="true">
      <span className={estilos.alDia} style={{ inlineSize: `${String(ancho)}%` }} />
    </span>
  );
}

function Numero({ tarjeta, irA }: { tarjeta: Tarjeta; irA: (pestana: string) => void }) {
  const clase = tarjeta.destacada ? `${estilos.numero} ${estilos.destacada}` : estilos.numero;
  return (
    <button
      type="button"
      className={clase}
      aria-label={`${tarjeta.nombre}: ver reporte`}
      onClick={() => {
        irA(tarjeta.pestana);
      }}
    >
      <span className={estilos.nombreDelNumero}>
        <Icono nombre={tarjeta.icono} />
        {tarjeta.nombre}
      </span>{" "}
      <span className={estilos.filaDelValor}>
        <span className={estilos.valor}>{tarjeta.valor}</span>
        {tarjeta.falta && (
          <>
            {" "}
            <span className={estilos.falta}>{tarjeta.falta}</span>
          </>
        )}
      </span>{" "}
      {tarjeta.barra && <Barra {...tarjeta.barra} />}
      <span className={estilos.detalleDelNumero}>{tarjeta.detalle}</span>
    </button>
  );
}

interface Propiedades {
  datos: Reporte;
  sede: string;
  mes: string;
  alcance: Alcance;
  irA: (pestana: string) => void;
}

function Categorias({ datos }: { datos: Reporte }) {
  const totales = new Map<string, number>();
  for (const fila of datos.gastos) {
    for (const [nombre, monto] of Object.entries(fila.porCategoria))
      totales.set(nombre, (totales.get(nombre) ?? 0) + monto);
  }
  const filas = [...totales].filter(([, monto]) => monto !== 0).sort((a, b) => b[1] - a[1]);
  const total = filas.reduce((s, f) => s + f[1], 0);
  return (
    <details className={estilos.categorias}>
      <summary>Gastos por categoría</summary>
      {total === 0 ? (
        <p>Sin gastos en el período.</p>
      ) : (
        filas.map(([nombre, monto]) => (
          <div key={nombre}>
            <span>{nombre.replaceAll("_", " ")}</span>
            <strong>{pesos.format(monto)}</strong>
            <span className={estilos.pista}>
              <span style={{ width: String((100 * monto) / total) + "%" }} />
            </span>
          </div>
        ))
      )}
    </details>
  );
}

export function ResumenDeReportes({ datos, sede, mes, alcance, irA }: Propiedades) {
  const anterior = moverMes(mes, -1);
  const [previo] = useReportesDeMeses([anterior], alcance);
  const indicadores = principales(datos, previo, mesCorto(anterior).toLowerCase());
  const tarjetas = tarjetasDe(datos);
  const { hoy } = alcance;
  return (
    <>
      {indicadores.length + tarjetas.length === 0 && (
        <p>No tenés permisos para consultar datos en las sedes elegidas.</p>
      )}
      {indicadores.length > 0 && (
        <div className={estilos.numeros} role="group" aria-label="Indicadores del mes">
          {indicadores.map((t) => (
            <Numero key={t.nombre} tarjeta={t} irA={irA} />
          ))}
        </div>
      )}
      {(datos.gastos.length > 0 || tarjetas.length > 0) && (
        <div className={estilos.graficos}>
          {saldoDe(datos) !== null && <SerieDeBalance mes={mes} alcance={alcance} compacto />}
          <div className={estilos.secundarias}>
            {tarjetas.map((t) => (
              <Numero key={t.nombre} tarjeta={t} irA={irA} />
            ))}
            {datos.gastos.length > 0 && <Categorias datos={datos} />}
          </div>
        </div>
      )}
      {mes === hoy.slice(0, 7) && (
        <div className={paneles.paneles}>
          {datos.cuotas.length > 0 && <PanelDeDeudores sede={sede} hoy={hoy} irA={irA} />}
          <PanelDeOcupacion sede={sede} irA={irA} />
        </div>
      )}
    </>
  );
}
