// Las tres tarjetas del diseño (0028): el total del día en verde oscuro y una por medio de pago,
// con su parte del total en una barra. Todo sin contar los anulados.
import type { DiaDeCaja } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import estilos from "./TotalesDeCaja.module.css";

const MEDIOS = [
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
] as const;

function parte(monto: number, total: number): number {
  return total === 0 ? 0 : Math.round((monto * 100) / total);
}

export function TotalesDeCaja({ datos }: { datos: DiaDeCaja }) {
  return (
    <div className={estilos.totales}>
      <section className={estilos.total} aria-labelledby="total-cobrado">
        <h2 id="total-cobrado" className={estilos.etiqueta}>
          Total cobrado
        </h2>
        <p className={estilos.monto}>{pesos.format(datos.cobrado)}</p>
        <p className={estilos.detalle}>Sin contar los anulados.</p>
      </section>
      {MEDIOS.map(([medio, nombre]) => {
        const porcentaje = parte(datos.porMedio[medio], datos.cobrado);
        return (
          <section key={medio} className={estilos.medio} aria-labelledby={`total-${medio}`}>
            <div className={estilos.fila}>
              <h2 id={`total-${medio}`} className={estilos.etiqueta}>
                {nombre}
              </h2>
              <span className={estilos.porcentaje}>{`${String(porcentaje)} %`}</span>
            </div>
            <p className={estilos.monto}>{pesos.format(datos.porMedio[medio])}</p>
            <progress
              className={estilos.barra}
              max={100}
              value={porcentaje}
              aria-label={`${nombre}: ${String(porcentaje)} % del total`}
            />
          </section>
        );
      })}
    </div>
  );
}
