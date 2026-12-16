// Para pagar (0028): lo que la sede tiene que pagar, el más próximo primero, con lo que suma y cómo
// viene cada uno contra el anterior del mismo concepto. Con gastos.cargar se suma un vencimiento y
// se paga, cada cosa en una hoja; pagar carga el gasto con su categoría (regla 7: una clave).
import { CATEGORIAS_DE_GASTO, paginaParaPagar, type Vencimiento } from "@app/contratos";
import { useRef } from "react";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { comoViene, diaYMes } from "./comparar.ts";
import estilos from "./ParaPagar.module.css";
import { categorias, medios } from "./textos.ts";

export function ParaPagar({ sede, zona }: { sede: string; zona: string }) {
  const cargar = usePermiso("gastos.cargar");
  return (
    <section className={estilos.seccion} aria-labelledby="titulo-para-pagar">
      <div className={estilos.cabecera}>
        <h2 id="titulo-para-pagar" className={estilos.titulo}>
          Para pagar
        </h2>
        {cargar && (
          <AccionEnHoja etiqueta="Sumar vencimiento">
            {(cerrar) => <NuevoVencimiento sede={sede} alGuardar={cerrar} />}
          </AccionEnHoja>
        )}
      </div>
      <ListaRemota
        ruta={`/gastos/vencimientos?sede=${sede}`}
        esquema={paginaParaPagar}
        mostrar={(datos, alIrA) =>
          datos.total === 0 ? (
            <p className={estilos.mensaje}>No hay nada pendiente de pago en la sede.</p>
          ) : (
            <>
              <p className={estilos.total}>
                {datos.total === 1 ? "1 vencimiento" : `${String(datos.total)} vencimientos`}
                <strong>{pesos.format(datos.aPagar)}</strong>
              </p>
              <ul className={estilos.lista}>
                {datos.elementos.map((vencimiento) => (
                  <Fila key={vencimiento.id} vencimiento={vencimiento} pagar={cargar} zona={zona} />
                ))}
              </ul>
              <Paginacion pagina={datos} alIrA={alIrA} />
            </>
          )
        }
      />
    </section>
  );
}

function Fila({
  vencimiento,
  pagar,
  zona,
}: {
  vencimiento: Vencimiento;
  pagar: boolean;
  zona: string;
}) {
  const { concepto, monto, venceEl, anterior } = vencimiento;
  const comparacion = comoViene(monto, anterior);
  return (
    <li className={estilos.fila}>
      <span className={estilos.concepto}>
        {concepto}
        <span className={estilos.detalle}>
          {`vence ${diaYMes(venceEl)}`}
          {comparacion && ` · ${comparacion}`}
        </span>
      </span>
      {venceEl <= fechaLocal(zona) && (
        <strong className={estilos.alerta}>
          {venceEl === fechaLocal(zona) ? "Vence hoy" : "Vencido"}
        </strong>
      )}
      <span className={estilos.monto}>{pesos.format(monto)}</span>
      {pagar && (
        <AccionEnHoja etiqueta="Pagar" titulo={`Pagar ${concepto}`}>
          {(cerrar) => <Pago vencimiento={vencimiento} zona={zona} alGuardar={cerrar} />}
        </AccionEnHoja>
      )}
    </li>
  );
}

function Pago({
  vencimiento,
  zona,
  alGuardar,
}: {
  vencimiento: Vencimiento;
  zona: string;
  alGuardar: () => void;
}) {
  // Una clave por pago abierto: reintentar no carga otro gasto.
  const clave = useRef(crypto.randomUUID());
  return (
    <FormularioRemoto
      ruta={`/gastos/vencimientos/${vencimiento.id}/pago`}
      metodo="POST"
      etiqueta={`Pagar ${pesos.format(vencimiento.monto)}`}
      alGuardar={alGuardar}
      cuerpo={(datos) => ({
        fecha: fechaLocal(zona),
        medio: datos.get("medio"),
        claveIdempotencia: clave.current,
      })}
    >
      <p className={estilos.ayuda}>
        Se carga como un gasto de {categorias[vencimiento.categoria].toLowerCase()} de hoy.
      </p>
      <fieldset className={estilos.medios}>
        <legend>Pagado con</legend>
        {(["efectivo", "transferencia"] as const).map((medio) => (
          <label key={medio} className={estilos.medio}>
            <input type="radio" name="medio" value={medio} defaultChecked={medio === "efectivo"} />
            {medios[medio]}
          </label>
        ))}
      </fieldset>
    </FormularioRemoto>
  );
}

function NuevoVencimiento({ sede, alGuardar }: { sede: string; alGuardar: () => void }) {
  return (
    <FormularioRemoto
      ruta="/gastos/vencimientos"
      metodo="POST"
      alGuardar={alGuardar}
      cuerpo={(datos) => ({
        sedeId: sede,
        concepto: datos.get("concepto"),
        monto: Number(datos.get("monto")),
        venceEl: datos.get("venceEl"),
        categoria: datos.get("categoria"),
      })}
    >
      <label className={estilos.campo}>
        Qué hay que pagar
        <input name="concepto" maxLength={100} required placeholder="Ej. alquiler del salón" />
      </label>
      <label className={estilos.campo}>
        Monto
        <input name="monto" type="number" inputMode="numeric" min="1" step="1" required />
      </label>
      <label className={estilos.campo}>
        Vence el
        <input name="venceEl" type="date" required />
      </label>
      <label className={estilos.campo}>
        Categoría
        <select name="categoria" required defaultValue="servicios">
          {CATEGORIAS_DE_GASTO.map((categoria) => (
            <option key={categoria} value={categoria}>
              {categorias[categoria]}
            </option>
          ))}
        </select>
      </label>
    </FormularioRemoto>
  );
}
