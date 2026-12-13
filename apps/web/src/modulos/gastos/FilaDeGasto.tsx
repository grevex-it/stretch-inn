// Un gasto de la lista, como en el diseño (0028): el ícono de su categoría, en qué se gastó, la
// categoría, el medio (ícono con su nombre), el monto y «Más acciones» (anular, con gastos.anular).
import { pedidoDeAnulacion, type Gasto } from "@app/contratos";
import { useState } from "react";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./Gastos.module.css";
import { IconoDeCategoria, IconoDeMedio, Trazo } from "./iconos.tsx";
import { categorias, medios } from "./textos.ts";

export function FilaDeGasto({ gasto }: { gasto: Gasto }) {
  const anular = usePermiso("gastos.anular") && gasto.anuladoEn === null;
  const detalle = gasto.descripcion || categorias[gasto.categoria];
  return (
    <li className={gasto.anuladoEn ? `${estilos.gasto} ${estilos.anulado}` : estilos.gasto}>
      <span className={estilos.categoria} aria-hidden="true">
        <IconoDeCategoria de={gasto.categoria} />
      </span>
      <span className={estilos.textos}>
        <span className={estilos.detalle}>{detalle}</span>
        <span className={estilos.subtitulo}>
          {gasto.anuladoEn
            ? `Anulado · ${gasto.motivoAnulacion ?? ""}`
            : categorias[gasto.categoria]}
        </span>
      </span>
      <span
        role="img"
        aria-label={medios[gasto.medio]}
        title={medios[gasto.medio]}
        className={estilos[gasto.medio]}
      >
        <IconoDeMedio de={gasto.medio} />
      </span>
      <span className={estilos.monto}>
        {gasto.anuladoEn ? <s>{pesos.format(gasto.monto)}</s> : pesos.format(gasto.monto)}
      </span>
      {anular ? (
        <MasAcciones gasto={gasto} detalle={detalle} />
      ) : (
        <span className={estilos.lugar} />
      )}
    </li>
  );
}

function MasAcciones({ gasto, detalle }: { gasto: Gasto; detalle: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <span className={estilos.acciones}>
      <button
        type="button"
        className={estilos.mas}
        aria-label={`Más acciones para ${detalle}`}
        title="Más acciones"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto(!abierto);
        }}
      >
        <Trazo d="M12 5h.01M12 12h.01M12 19h.01" tamano={20} />
      </button>
      {abierto && (
        <span className={estilos.menu}>
          <AnularGasto gasto={gasto} />
        </span>
      )}
    </span>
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
