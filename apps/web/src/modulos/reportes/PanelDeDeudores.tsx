// «Deudores» del Resumen (0028): los que deben hace más tiempo, con sus días y el monto, el total
// arriba y «Ver los N», que abre Cobranza. Necesita abonos.ver y una sede.
import { useId } from "react";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { Icono } from "./iconos.tsx";
import {
  diasEntre,
  etiquetaDeDias,
  inicialesDelDeudor,
  nombreDelDeudor,
  useImpagas,
  type Cuota,
} from "./impagas.ts";
import estilos from "./Paneles.module.css";

const A_LA_VISTA = 6;

function Fila({ cuota, hoy }: { cuota: Cuota; hoy: string }) {
  const dias = diasEntre(cuota.desde, hoy);
  const etiqueta = etiquetaDeDias(dias);
  return (
    <li className={estilos.fila}>
      <span className={estilos.avatar} aria-hidden="true">
        {inicialesDelDeudor(cuota)}
      </span>{" "}
      <span className={estilos.nombre}>{nombreDelDeudor(cuota)}</span>{" "}
      <span
        role="img"
        aria-label={etiqueta}
        title={etiqueta}
        className={`${estilos.dias} ${dias >= 7 ? estilos.vieja : estilos.nueva}`}
      >
        {String(dias)} d
      </span>{" "}
      <span className={estilos.monto}>{pesos.format(cuota.monto)}</span>
    </li>
  );
}

interface Propiedades {
  sede: string;
  hoy: string;
  irA: (pestana: string) => void;
}

function Encabezado({ titulo, total }: { titulo: string; total?: string }) {
  return (
    <div className={estilos.encabezado}>
      <h2 id={titulo} className={estilos.titulo}>
        <span className={estilos.iconoDeDeuda}>
          <Icono nombre="deudores" />
        </span>
        Deudores
      </h2>
      {total && <span className={estilos.total}>{total}</span>}
    </div>
  );
}

function VerTodos({ total, irA }: { total: number; irA: Propiedades["irA"] }) {
  return (
    <div className={estilos.pie}>
      <button
        type="button"
        className={estilos.ver}
        onClick={() => {
          irA("Finanzas");
        }}
      >
        Ver los {String(total)}
        <Icono nombre="ver" tamano={16} />
      </button>
    </div>
  );
}

function Contenido({ sede, hoy, irA, titulo }: Propiedades & { titulo: string }) {
  const consulta = useImpagas(sede);
  if (consulta.isPending || consulta.isError)
    return (
      <>
        <Encabezado titulo={titulo} />
        <p className={estilos.vacio} role={consulta.isPending ? "status" : "alert"}>
          {consulta.isPending ? "Cargando…" : "No se pudieron cargar los deudores."}
        </p>
      </>
    );
  const { elementos, total, adeudado } = consulta.data;
  return (
    <>
      <Encabezado titulo={titulo} total={pesos.format(adeudado)} />
      {total === 0 ? (
        <p className={estilos.vacio}>Nadie debe cuotas en esta sede.</p>
      ) : (
        <ul className={estilos.lista}>
          {elementos.slice(0, A_LA_VISTA).map((cuota) => (
            <Fila key={cuota.id} cuota={cuota} hoy={hoy} />
          ))}
        </ul>
      )}
      {total > 0 && <VerTodos total={total} irA={irA} />}
    </>
  );
}

export function PanelDeDeudores(propiedades: Propiedades) {
  const titulo = useId();
  const permitido = usePermiso("abonos.ver");
  if (!permitido || propiedades.sede === "todas") return null;
  return (
    <section aria-labelledby={titulo} className={estilos.tarjeta}>
      <Contenido {...propiedades} titulo={titulo} />
    </section>
  );
}
