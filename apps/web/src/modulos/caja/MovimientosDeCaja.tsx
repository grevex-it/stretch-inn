// Los pagos del día en una tabla (0028): hora, quién pagó, medio, importe, estado y la acción de anular. Un
// pago anulado muestra su motivo en lugar de la acción.
import { useState } from "react";
import { useResto, filtrarPagos, type Filtro } from "./FiltrosCaja.tsx";
import type { DiaDeCaja } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { AnularPago } from "./AnularPago.tsx";
import estilos from "./MovimientosDeCaja.module.css";

const MEDIOS = { efectivo: "Efectivo", transferencia: "Transferencia" } as const;

function horaLocal(instante: string, zona: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instante));
}

interface Props {
  datos: DiaDeCaja;
  alIrA: (pagina: number) => void;
  zona: string;
}

export function MovimientosDeCaja(props: Props & { ruta: string; filtros: Filtro }) {
  const { ruta, datos, filtros, zona } = props;
  const activo = Boolean(filtros.texto.trim() || filtros.tipo);
  const resto = useResto(ruta, datos, activo);
  if (!activo || !datos.total) return <Tabla {...props} />;
  if (datos.total > datos.porPagina) {
    if (resto.isError)
      return (
        <button type="button" onClick={() => void resto.refetch()}>
          Reintentar búsqueda
        </button>
      );
    if (!resto.data) return <p role="status">Buscando movimientos…</p>;
  }
  const pagos = [...(resto.data ?? [])];
  pagos.splice((datos.pagina - 1) * datos.porPagina, 0, ...datos.elementos);
  const filas = filtrarPagos(pagos, filtros);
  if (!filas.length)
    return (
      <p role="status" className={estilos.vacio}>
        No hay movimientos que coincidan. Probá otro nombre, importe o filtro.
      </p>
    );
  return <Resultados key={JSON.stringify(filtros)} datos={datos} filas={filas} zona={zona} />;
}
function Resultados({
  datos,
  filas,
  zona,
}: {
  datos: DiaDeCaja;
  filas: DiaDeCaja["elementos"];
  zona: string;
}) {
  const [actual, ir] = useState(1);
  const pagina = Math.min(actual, Math.ceil(filas.length / datos.porPagina));
  const elementos = filas.slice((pagina - 1) * datos.porPagina, pagina * datos.porPagina);
  return (
    <Tabla datos={{ ...datos, pagina, elementos, total: filas.length }} alIrA={ir} zona={zona} />
  );
}
function Tabla({ datos, alIrA, zona }: Props) {
  if (datos.total === 0) return <p className={estilos.vacio}>No hay cobros este día.</p>;
  return (
    <>
      <div className={estilos.marco}>
        <table className={estilos.tabla} aria-label="Movimientos">
          <thead>
            <tr>
              <th scope="col">Hora</th>
              <th scope="col">Alumno</th>
              <th scope="col">Medio</th>
              <th scope="col">Importe</th>
              <th scope="col">Estado</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {datos.elementos.map((pago) => (
              <tr key={pago.id} className={pago.anuladoEn ? estilos.anuladoFila : undefined}>
                <td className={estilos.numero}>{horaLocal(pago.registradoEn, zona)}</td>
                <td className={estilos.alumno}>{pago.alumno || "—"}</td>
                <td>{MEDIOS[pago.medio]}</td>
                <td className={`${estilos.numero} ${estilos.importe}`}>
                  {pesos.format(pago.monto)}
                </td>
                <td>
                  <span className={pago.anuladoEn ? estilos.anulado : estilos.cobrado}>
                    {pago.anuladoEn ? "Anulado" : "Cobrado"}
                  </span>
                </td>
                <td>
                  {pago.anuladoEn ? (
                    <span className={estilos.motivo}>{pago.motivoAnulacion}</span>
                  ) : (
                    <AnularPago id={pago.id} detalle={detallePago(pago, zona)} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion pagina={datos} alIrA={alIrA} />
    </>
  );
}

function detallePago(pago: DiaDeCaja["elementos"][number], zona: string) {
  return [
    pago.alumno,
    horaLocal(pago.registradoEn, zona),
    MEDIOS[pago.medio],
    pesos.format(pago.monto),
  ].join(" · ");
}
