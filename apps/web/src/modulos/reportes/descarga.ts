// El reporte como CSV para Excel (0028): «;» como separador y BOM, para que Excel en español lo
// abra con acentos y en columnas. Una fila por dato y sede; montos en pesos enteros, sin formato.
import type { Reporte } from "@app/contratos";

type Nombres = readonly { id: string; nombre: string }[];
type Fila = readonly [string, string, string, number];

const celda = (valor: string | number) => {
  const texto = String(valor);
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

function filasDe(datos: Reporte, sede: (id: string) => string): Fila[] {
  const alumnos: Fila[] = datos.alumnos
    ? [
        ["Alumnos", "Todo el centro", "Activos", datos.alumnos.activos],
        ["Alumnos", "Todo el centro", "Altas", datos.alumnos.altas],
        ["Alumnos", "Todo el centro", "Bajas", datos.alumnos.bajas],
      ]
    : [];
  return [
    ...alumnos,
    ...datos.caja.flatMap((f): Fila[] => [
      ["Caja", sede(f.sedeId), "Cobrado", f.cobrado],
      ["Caja", sede(f.sedeId), "Pagos", f.pagos],
      ["Caja", sede(f.sedeId), "Anulados", f.anulados],
    ]),
    ...datos.gastos.flatMap((f): Fila[] => [
      ["Gastos", sede(f.sedeId), "Gastado", f.gastado],
      ["Gastos", sede(f.sedeId), "Gastos", f.gastos],
    ]),
    ...datos.cuotas.flatMap((f): Fila[] => [
      ["Cuotas", sede(f.sedeId), "Generadas", f.generadas],
      ["Cuotas", sede(f.sedeId), "Generado", f.generado],
      ["Cuotas", sede(f.sedeId), "Impagas", f.impagas],
      ["Cuotas", sede(f.sedeId), "Adeudado", f.adeudado],
      ["Cuotas", sede(f.sedeId), "Alumnos con deuda", f.alumnosConDeuda],
    ]),
    ...datos.asistencia.flatMap((f): Fila[] => [
      ["Asistencia", sede(f.sedeId), "Clases", f.fechas],
      ["Asistencia", sede(f.sedeId), "Canceladas", f.canceladas],
      ["Asistencia", sede(f.sedeId), "Presentes", f.presentes],
      ["Asistencia", sede(f.sedeId), "Ausentes", f.ausentes],
      ["Asistencia", sede(f.sedeId), "Avisos", f.avisos],
      ["Asistencia", sede(f.sedeId), "Recuperaciones", f.recuperaciones],
    ]),
  ];
}

export function csvDelReporte(datos: Reporte, nombres: Nombres): string {
  const sede = (id: string) => nombres.find((s) => s.id === id)?.nombre ?? "Otra sede";
  const filas = [["Sección", "Sede", "Dato", "Valor"], ...filasDe(datos, sede)];
  return "\uFEFF" + filas.map((fila) => fila.map(celda).join(";")).join("\r\n");
}

/** Baja el texto como archivo, con el enlace temporal de siempre. */
export function bajar(texto: string, archivo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo;
  enlace.click();
  URL.revokeObjectURL(url);
}
