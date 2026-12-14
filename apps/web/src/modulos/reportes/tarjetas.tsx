// Las tarjetas del Resumen (0028): una por tema que trae el reporte, con su número grande, un
// detalle y la pestaña que abre.
import type { Reporte } from "@app/contratos";
import type { ReactNode } from "react";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { Icono, type IconoDeReportes } from "./iconos.tsx";
import { saldoDe } from "./Resultados.tsx";
import estilos from "./Reportes.module.css";

export interface Tarjeta {
  nombre: string;
  icono: IconoDeReportes;
  valor: string;
  /** Al lado del número, en rojo: lo que falta. */
  falta?: string;
  /** Una barra con la parte buena sobre el total. */
  barra?: { parte: number; total: number };
  detalle: ReactNode;
  pestana: string;
  destacada?: boolean;
}

function sumar<T>(filas: T[], valor: (fila: T) => number): number {
  return filas.reduce((total, fila) => total + valor(fila), 0);
}

const cuantos = (n: number, uno: string, varios: string) =>
  `${String(n)} ${n === 1 ? uno : varios}`;

function Flecha({ sube, texto, etiqueta }: { sube: boolean; texto: string; etiqueta?: string }) {
  return (
    <span className={sube ? estilos.sube : estilos.baja}>
      <Icono nombre={sube ? "sube" : "baja"} tamano={16} />
      {etiqueta && <span className={estilos.oculto}>{etiqueta} </span>}
      {texto}
    </span>
  );
}

function alumnos(datos: Reporte): Tarjeta | null {
  if (!datos.alumnos) return null;
  const { activos, altas } = datos.alumnos;
  return {
    nombre: "Alumnos activos",
    icono: "alumnos",
    valor: String(activos),
    detalle: <Flecha sube texto={cuantos(altas, "nuevo este mes", "nuevos este mes")} />,
    pestana: "Alumnos",
  };
}

/** Al día: los activos menos los que deben alguna cuota, de cualquier mes. */
function cuotas(datos: Reporte): Tarjeta | null {
  if (datos.cuotas.length === 0) return null;
  const deben = sumar(datos.cuotas, (f) => f.alumnosConDeuda);
  const adeudado = `${pesos.format(sumar(datos.cuotas, (f) => f.adeudado))} adeudado`;
  if (!datos.alumnos)
    return {
      nombre: "Deudores",
      icono: "cobranza",
      valor: String(deben),
      detalle: adeudado,
      pestana: "Cobranza",
    };
  const alDia = Math.max(0, datos.alumnos.activos - deben);
  return {
    nombre: "Cuotas al día",
    icono: "cobranza",
    valor: String(alDia),
    ...(deben > 0 && { falta: deben === 1 ? "1 debe" : `${String(deben)} deben` }),
    barra: { parte: alDia, total: alDia + deben },
    detalle: adeudado,
    pestana: "Cobranza",
  };
}

function balance(datos: Reporte): Tarjeta | null {
  if (datos.caja.length + datos.gastos.length === 0) return null;
  const cobrado = sumar(datos.caja, (f) => f.cobrado);
  const gastado = sumar(datos.gastos, (f) => f.gastado);
  return {
    nombre: "Balance del mes",
    icono: "balance",
    valor: pesos.format(saldoDe(datos) ?? cobrado),
    detalle: (
      <>
        <Flecha sube etiqueta="Cobrado" texto={pesos.format(cobrado)} />{" "}
        <Flecha sube={false} etiqueta="Gastado" texto={pesos.format(gastado)} />
      </>
    ),
    pestana: "Balance",
    destacada: true,
  };
}

function recuperaciones(datos: Reporte): Tarjeta | null {
  if (datos.asistencia.length === 0) return null;
  return {
    nombre: "Recuperaciones",
    icono: "recuperaciones",
    valor: String(sumar(datos.asistencia, (f) => f.recuperaciones)),
    detalle: cuantos(
      sumar(datos.asistencia, (f) => f.avisos),
      "aviso de ausencia",
      "avisos de ausencia",
    ),
    pestana: "Recuperaciones",
  };
}

export function tarjetasDe(datos: Reporte): Tarjeta[] {
  return [alumnos(datos), cuotas(datos), balance(datos), recuperaciones(datos)].filter(
    (t) => t !== null,
  );
}
