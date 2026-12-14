// El resumen del mes (0028): una tarjeta por tema que trae el reporte, con su número grande y un
// detalle; tocarla abre la pestaña del tema.
import type { Reporte } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import estilos from "./Reportes.module.css";
import { saldoDe } from "./Resultados.tsx";

interface Tarjeta {
  nombre: string;
  valor: string;
  detalle: string;
  pestana: string;
}

function sumar<T>(filas: T[], valor: (fila: T) => number): number {
  return filas.reduce((total, fila) => total + valor(fila), 0);
}

const cuantos = (n: number, uno: string, varios: string) =>
  `${String(n)} ${n === 1 ? uno : varios}`;

function alumnos(datos: Reporte): Tarjeta | null {
  if (!datos.alumnos) return null;
  const { activos, altas } = datos.alumnos;
  const detalle = cuantos(altas, "nuevo este mes", "nuevos este mes");
  return { nombre: "Alumnos activos", valor: String(activos), detalle, pestana: "Alumnos" };
}

/** Las impagas son al cierre (de cualquier mes): por eso no se restan de las generadas. */
function cuotas(datos: Reporte): Tarjeta | null {
  if (datos.cuotas.length === 0) return null;
  return {
    nombre: "Deudores",
    valor: String(sumar(datos.cuotas, (f) => f.alumnosConDeuda)),
    detalle: `${pesos.format(sumar(datos.cuotas, (f) => f.adeudado))} adeudado`,
    pestana: "Cobranza",
  };
}

function balance(datos: Reporte): Tarjeta | null {
  if (datos.caja.length + datos.gastos.length === 0) return null;
  const cobrado = sumar(datos.caja, (f) => f.cobrado);
  const gastado = sumar(datos.gastos, (f) => f.gastado);
  const saldo = saldoDe(datos);
  return {
    nombre: "Balance del mes",
    valor: pesos.format(saldo ?? cobrado),
    detalle: `Cobrado ${pesos.format(cobrado)} · Gastado ${pesos.format(gastado)}`,
    pestana: "Balance",
  };
}

function recuperaciones(datos: Reporte): Tarjeta | null {
  if (datos.asistencia.length === 0) return null;
  return {
    nombre: "Recuperaciones",
    valor: String(sumar(datos.asistencia, (f) => f.recuperaciones)),
    detalle: cuantos(
      sumar(datos.asistencia, (f) => f.avisos),
      "aviso de ausencia",
      "avisos de ausencia",
    ),
    pestana: "Asistencia",
  };
}

export function ResumenDeReportes({
  datos,
  irA,
}: {
  datos: Reporte;
  irA: (pestana: string) => void;
}) {
  const tarjetas = [alumnos(datos), cuotas(datos), balance(datos), recuperaciones(datos)].filter(
    (t) => t !== null,
  );
  if (tarjetas.length === 0)
    return <p>No tenés permisos para consultar datos en las sedes elegidas.</p>;
  return (
    <div className={estilos.numeros}>
      {tarjetas.map((t) => (
        <button
          key={t.nombre}
          type="button"
          className={estilos.numero}
          aria-label={`${t.nombre}: ver reporte`}
          onClick={() => {
            irA(t.pestana);
          }}
        >
          <span className={estilos.nombreDelNumero}>{t.nombre}</span>
          <span className={estilos.valor}>{t.valor}</span>
          <span className={estilos.detalleDelNumero}>{t.detalle}</span>
        </button>
      ))}
    </div>
  );
}
