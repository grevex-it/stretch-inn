import { CATEGORIAS_DE_GASTO, pedidoDeGasto } from "@app/contratos";
import { useRef, useState } from "react";
import { Aviso } from "../../base/controles/Aviso.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { categorias } from "./textos.ts";

export function NuevoGasto({ sede, zona }: { sede: string; zona: string }) {
  const permitido = usePermiso("gastos.cargar");
  const [guardados, guardar] = useState(0);
  if (!permitido) return null;
  return (
    <AccionEnHoja etiqueta="Nuevo gasto" principal>
      {guardados > 0 && <Aviso tono="ok">Gasto guardado.</Aviso>}
      <Carga
        key={guardados}
        sede={sede}
        zona={zona}
        alGuardar={() => {
          guardar((cantidad) => cantidad + 1);
        }}
      />
    </AccionEnHoja>
  );
}

function Carga({ sede, zona, alGuardar }: { sede: string; zona: string; alGuardar: () => void }) {
  const claves = useRef(new Map<string, string>());
  return (
    <FormularioRemoto
      ruta="/gastos"
      metodo="POST"
      etiqueta="Guardar gasto"
      alGuardar={alGuardar}
      cuerpo={(datos) => {
        const gasto = {
          sedeId: sede,
          fecha: datos.get("fecha"),
          monto: Number(datos.get("monto")),
          categoria: datos.get("categoria"),
          medio: datos.get("medio"),
          descripcion: datos.get("descripcion"),
        };
        // Reintentar el mismo contenido conserva la clave, incluso después de un error de red.
        const contenido = JSON.stringify(gasto);
        const claveIdempotencia = claves.current.get(contenido) ?? crypto.randomUUID();
        claves.current.set(contenido, claveIdempotencia);
        return pedidoDeGasto.parse({ ...gasto, claveIdempotencia });
      }}
    >
      <CamposDeGasto zona={zona} />
    </FormularioRemoto>
  );
}

function CamposDeGasto({ zona }: { zona: string }) {
  return (
    <>
      <label>
        Fecha
        <input name="fecha" type="date" required defaultValue={fechaLocal(zona)} />
      </label>
      <label>
        Monto en pesos
        <input name="monto" type="number" min="1" max="100000000" step="1" required />
      </label>
      <label>
        Categoría
        <select name="categoria" required defaultValue="">
          <option value="" disabled>
            Elegí la categoría
          </option>
          {CATEGORIAS_DE_GASTO.map((categoria) => (
            <option key={categoria} value={categoria}>
              {categorias[categoria]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Medio de pago
        <select name="medio" required defaultValue="">
          <option value="" disabled>
            Elegí un medio
          </option>
          <option value="efectivo">Efectivo</option>
          <option value="transferencia">Transferencia</option>
        </select>
      </label>
      <label>
        Descripción (opcional)
        <input name="descripcion" maxLength={500} />
      </label>
    </>
  );
}
