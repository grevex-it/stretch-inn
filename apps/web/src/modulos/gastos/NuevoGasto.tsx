// Cargar un gasto, como en el diseño (0028): el formulario está siempre a la vista, al lado de la
// lista. ¿Cuánto?, ¿En qué?, la categoría en botones, el medio (efectivo de entrada) y la fecha
// (hoy). Después de guardar queda vacío para cargar otro. La clave de idempotencia se conserva
// mientras el contenido sea el mismo: reintentar no duplica (regla 7).
import { CATEGORIAS_DE_GASTO, pedidoDeGasto } from "@app/contratos";
import { useRef, useState } from "react";
import { Aviso } from "../../base/controles/Aviso.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./NuevoGasto.module.css";
import { IconoDeCategoria, IconoDeMedio, Trazo } from "./iconos.tsx";
import { categorias, medios } from "./textos.ts";

export function NuevoGasto({ sede, zona }: { sede: string; zona: string }) {
  const permitido = usePermiso("gastos.cargar");
  const [guardados, guardar] = useState(0);
  if (!permitido) return null;
  return (
    <section className={estilos.tarjeta} role="form" aria-label="Nuevo gasto">
      {guardados > 0 && <Aviso tono="ok">Gasto guardado.</Aviso>}
      <Carga
        key={guardados}
        sede={sede}
        zona={zona}
        alGuardar={() => {
          guardar((cantidad) => cantidad + 1);
        }}
      />
    </section>
  );
}

function Carga({ sede, zona, alGuardar }: { sede: string; zona: string; alGuardar: () => void }) {
  const claves = useRef(new Map<string, string>());
  return (
    <FormularioRemoto
      ruta="/gastos"
      metodo="POST"
      etiqueta="Registrar"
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

function Categorias() {
  return (
    <fieldset className={estilos.grupo}>
      <legend className={estilos.etiqueta}>Categoría</legend>
      <div className={estilos.chips}>
        {CATEGORIAS_DE_GASTO.map((categoria) => (
          <label key={categoria} className={estilos.chip}>
            <input type="radio" name="categoria" value={categoria} required />
            <IconoDeCategoria de={categoria} />
            {categorias[categoria]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Medios() {
  return (
    <fieldset className={estilos.grupo}>
      <legend className={estilos.etiqueta}>Pagado con</legend>
      <div className={estilos.segmentos}>
        {(["efectivo", "transferencia"] as const).map((medio) => (
          <label key={medio} className={estilos.segmento}>
            <input type="radio" name="medio" value={medio} defaultChecked={medio === "efectivo"} />
            <IconoDeMedio de={medio} />
            {medios[medio]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CamposDeGasto({ zona }: { zona: string }) {
  return (
    <div className={estilos.campos}>
      <label className={estilos.grupo}>
        <span className={estilos.etiqueta}>¿Cuánto?</span>
        <span className={estilos.conPesos}>
          <input
            name="monto"
            type="number"
            inputMode="numeric"
            min="1"
            max="100000000"
            step="1"
            placeholder="0"
            required
            className={estilos.monto}
          />
        </span>
      </label>
      <label className={estilos.grupo}>
        <span className={estilos.etiqueta}>¿En qué?</span>
        <input
          name="descripcion"
          maxLength={500}
          placeholder="Ej. insumos de limpieza"
          className={estilos.texto}
        />
      </label>
      <Categorias />
      <Medios />
      <label className={estilos.fecha}>
        <Trazo d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
        <span className={estilos.oculto}>Fecha</span>
        <input name="fecha" type="date" required defaultValue={fechaLocal(zona)} />
      </label>
    </div>
  );
}
