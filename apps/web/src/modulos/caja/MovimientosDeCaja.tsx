// Los pagos del día en una tabla (0028): hora, quién pagó, medio, importe, estado y la acción de anular. Un
// pago anulado muestra su motivo en lugar de la acción.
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

export function MovimientosDeCaja({ datos, alIrA, zona }: Props) {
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
                    <AnularPago id={pago.id} />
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
