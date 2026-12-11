// El resumen del período (0028): un número grande por tema, solo los que trae el reporte.
import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import estilos from "./Reportes.module.css";
import { saldoDe } from "./Resultados.tsx";

function sumar<T>(filas: T[], valor: (fila: T) => number): number {
  return filas.reduce((total, fila) => total + valor(fila), 0);
}

function datosDelResumen(datos: Reporte): [string, string][] {
  const saldo = saldoDe(datos);
  const asistieron = sumar(datos.asistencia, (f) => f.presentes);
  return [
    ...(datos.caja.length > 0
      ? [["Cobrado", pesos.format(sumar(datos.caja, (f) => f.cobrado))] as [string, string]]
      : []),
    ...(datos.gastos.length > 0
      ? [["Gastado", pesos.format(sumar(datos.gastos, (f) => f.gastado))] as [string, string]]
      : []),
    ...(saldo === null ? [] : [["Saldo", pesos.format(saldo)] as [string, string]]),
    ...(datos.cuotas.length > 0
      ? [["Adeudado", pesos.format(sumar(datos.cuotas, (f) => f.adeudado))] as [string, string]]
      : []),
    ...(datos.asistencia.length > 0 ? [["Presentes", String(asistieron)] as [string, string]] : []),
    ...(datos.alumnos
      ? [["Alumnos activos", String(datos.alumnos.activos)] as [string, string]]
      : []),
  ];
}

export function ResumenDeReportes({ datos }: { datos: Reporte }) {
  const numeros = datosDelResumen(datos);
  if (numeros.length === 0)
    return <p>No tenés permisos para consultar datos en las sedes elegidas.</p>;
  return (
    <dl className={estilos.numeros}>
      {numeros.map(([nombre, valor]) => (
        <div key={nombre} className={estilos.numero}>
          <dt>{nombre}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
