import { pedidoDeAnulacion } from "@app/contratos";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./AnularPago.module.css";

export function AnularPago({ id }: { id: string }) {
  const permitido = usePermiso("caja.anular");
  if (!permitido) return null;
  return (
    <AccionEnHoja etiqueta="Anular pago">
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
