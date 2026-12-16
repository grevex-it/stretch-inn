import { pedidoDeAnulacion } from "@app/contratos";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./AnularPago.module.css";

export function AnularPago({ id, detalle }: { id: string; detalle?: string }) {
  const permitido = usePermiso("caja.anular");
  if (!permitido) return null;
  return (
    <AccionEnHoja
      etiqueta="Anular pago"
      icono={
        detalle ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M6 6l12 12" />
          </svg>
        ) : undefined
      }
    >
      {detalle && <strong>{detalle}</strong>}
      <FormularioRemoto
        ruta={`/caja/pagos/${id}/anulacion`}
        metodo="POST"
        etiqueta="Confirmar anulación"
        cuerpo={(datos) => pedidoDeAnulacion.parse({ motivo: datos.get("motivo") })}
      >
        <label className={estilos.motivo}>
          Motivo de la anulación
          <input name="motivo" required maxLength={500} />
        </label>
      </FormularioRemoto>
    </AccionEnHoja>
  );
}
