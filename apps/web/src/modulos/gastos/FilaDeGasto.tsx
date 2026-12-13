import { pedidoDeAnulacion, type Gasto } from "@app/contratos";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { categorias, medios } from "./textos.ts";
import estilos from "./Gastos.module.css";

export function FilaDeGasto({ gasto }: { gasto: Gasto }) {
  const anular = usePermiso("gastos.anular");
  const [anio, mes, dia] = gasto.fecha.slice(0, 10).split("-");
  return (
    <li className={estilos.gasto}>
      <div className={estilos.encabezado}>
        <strong>
          {categorias[gasto.categoria]} · {medios[gasto.medio]}
        </strong>
        <strong>
          {gasto.anuladoEn ? <s>{pesos.format(gasto.monto)}</s> : pesos.format(gasto.monto)}
        </strong>
      </div>
      {gasto.descripcion && <p className={estilos.dato}>{gasto.descripcion}</p>}
      <p className={estilos.dato}>
        {dia}/{mes}/{anio}
      </p>
      {gasto.anuladoEn ? (
        <p className={estilos.dato}>Anulado · {gasto.motivoAnulacion}</p>
      ) : (
        anular && <AnularGasto gasto={gasto} />
      )}
    </li>
  );
}

function AnularGasto({ gasto }: { gasto: Gasto }) {
  return (
    <AccionEnHoja etiqueta="Anular gasto">
      <p>
        Vas a anular un gasto de {pesos.format(gasto.monto)}. Quedará en el historial y dejará de
        sumar al total.
      </p>
      <FormularioRemoto
        ruta={`/gastos/${gasto.id}/anulacion`}
        metodo="POST"
        etiqueta="Confirmar anulación"
        cuerpo={(datos) => pedidoDeAnulacion.parse({ motivo: datos.get("motivo") })}
      >
        <label>
          Motivo de la anulación
          <input name="motivo" required maxLength={500} />
        </label>
      </FormularioRemoto>
    </AccionEnHoja>
  );
}
