import { useState } from "react";
import { paginaDeImpagas, type CuotaImpaga, type Plan } from "@app/contratos";
import { ListaRemota, fechaLocal, pesos } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { Cobro } from "../caja/index.ts";
import { usePlanes, useCuotas } from "./datos-abonos.ts";
import e from "./Pendientes.module.css";

type Props = {
  sede: { id: string; nombre: string };
  hoyZona: string;
  buscar: string;
  filtrar: boolean;
};
export function Pendientes({ sede, hoyZona, buscar, filtrar }: Props) {
  const hoy = fechaLocal(hoyZona);
  const ruta = "/abonos/cuotas/impagas?sede=" + sede.id;
  const vienen = useCuotas(ruta + "&vienen=" + hoy);
  const todas = useCuotas(ruta, !filtrar && buscar.trim() !== "");
  const lista = filtrar ? vienen : todas;
  const planes = usePlanes();
  return (
    <ListaRemota
      ruta={ruta}
      esquema={paginaDeImpagas}
      mostrar={(datos, ir) => (
        <>
          <Resumen
            nombre={sede.nombre}
            datos={datos}
            vienen={vienen.data ? new Set(vienen.data.map((c) => c.alumnoId)).size : undefined}
          />
          <section className={e.tabla} aria-label="Cuotas sin pagar">
            {planes.isError && (
              <button type="button" onClick={() => void planes.refetch()}>
                Reintentar carga de planes
              </button>
            )}
            {filtrar || buscar.trim() !== "" ? (
              <Resultados
                key={String(filtrar) + buscar}
                lista={lista}
                buscar={buscar}
                planes={planes.data}
                hoy={hoy}
              />
            ) : (
              <Tabla datos={datos} ir={ir} planes={planes.data} hoy={hoy} />
            )}
          </section>
        </>
      )}
    />
  );
}

type Datos = { elementos: CuotaImpaga[]; total: number; porPagina: number; pagina: number };
function Tabla({
  datos,
  ir,
  planes,
  hoy,
}: {
  datos: Datos;
  ir: (n: number) => void;
  planes: Plan[] | undefined;
  hoy: string;
}) {
  return (
    <>
      {datos.elementos.length === 0 ? (
        <p className={e.vacio}>No hay cuotas sin pagar en esta lista.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Alumno</th>
              <th>Plan</th>
              <th>Empieza</th>
              <th>Monto</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {datos.elementos.map((c) => (
              <Fila
                key={c.id}
                cuota={c}
                hoy={hoy}
                plan={
                  planes?.find((p) => p.id === c.planId)?.nombre ??
                  String(c.clases) + (c.clases === 1 ? " clase" : " clases")
                }
              />
            ))}
          </tbody>
        </table>
      )}
      <Paginacion pagina={datos} alIrA={ir} />
    </>
  );
}

function Fila({ cuota: c, hoy, plan }: { cuota: CuotaImpaga; hoy: string; plan: string }) {
  const a = c.alumno;
  const nombre = a ? a.nombre + " " + a.apellido : "Alumno que ya no está";
  const dias = Math.round((Date.parse(hoy) - Date.parse(c.desde)) / 86400000);
  const fecha = c.desde.split("-").reverse().join("/");
  return (
    <tr>
      <td>
        <div className={e.nombre}>
          <span aria-hidden="true">
            {a ? (a.nombre.charAt(0) + a.apellido.charAt(0)).toUpperCase() : "?"}
          </span>
          {nombre}
        </div>
      </td>
      <td>{plan}</td>
      <td>
        <time dateTime={c.desde} title={fecha}>
          {fecha.slice(0, 5)}
        </time>
        <small data-atraso={dias >= 7}>
          {dias === 0
            ? "Hoy"
            : dias < 0
              ? "Próxima"
              : dias === 1
                ? "Hace 1 día"
                : "Hace " + String(dias) + " días"}
        </small>
      </td>
      <td>{pesos.format(c.monto)}</td>
      <td>
        <Acciones
          cuota={c}
          detalle={nombre + " · " + plan + " · " + fecha + " · " + pesos.format(c.monto)}
        />
      </td>
    </tr>
  );
}

function Acciones({ cuota, detalle }: { cuota: CuotaImpaga; detalle: string }) {
  const cobrar = usePermiso("caja.cobrar");
  const personas = usePermiso("personas.ver");
  const anular = usePermiso("abonos.asignar");
  return (
    <div className={e.acciones}>
      {cobrar && personas && (
        <AccionEnHoja etiqueta="Cobrar" titulo="Cobrar cuota" icono={iconoCobro}>
          {(cerrar) => (
            <>
              <p>{detalle}</p>
              <Cobro cuota={cuota} alGuardar={cerrar} />
            </>
          )}
        </AccionEnHoja>
      )}
      {anular && (
        <AccionEnHoja
          etiqueta="Anular cuota"
          icono={
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M6 6l12 12" />
            </svg>
          }
        >
          {(cerrar) => (
            <FormularioRemoto
              metodo="DELETE"
              ruta={"/abonos/cuotas/" + cuota.id}
              cuerpo={() => undefined}
              alGuardar={cerrar}
              etiqueta="Confirmar anulación"
            >
              <p>¿Querés anular esta cuota?</p>
              <strong>{detalle}</strong>
            </FormularioRemoto>
          )}
        </AccionEnHoja>
      )}
    </div>
  );
}

const iconoCobro = (
  <>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 5h20v14H2zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0" />
    </svg>
    Cobrar
  </>
);
function Resumen({
  nombre,
  datos,
  vienen,
}: {
  nombre: string;
  datos: { adeudado: number; total: number };
  vienen: number | undefined;
}) {
  return (
    <dl className={e.resumen}>
      <div>
        <dt>Adeudado en {nombre}</dt>
        <dd>{pesos.format(datos.adeudado)}</dd>
      </div>
      <div>
        <dt>Cuotas sin pagar</dt>
        <dd>{datos.total}</dd>
      </div>
      <div>
        <dt>Vienen hoy y deben</dt>
        <dd>{vienen ?? "—"}</dd>
      </div>
    </dl>
  );
}

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
function Resultados({
  lista,
  buscar,
  planes,
  hoy,
}: {
  lista: ReturnType<typeof useCuotas>;
  buscar: string;
  planes: Plan[] | undefined;
  hoy: string;
}) {
  const [pagina, ir] = useState(1);
  if (lista.isError)
    return (
      <button type="button" onClick={() => void lista.refetch()}>
        Reintentar carga de cuotas
      </button>
    );
  if (!lista.data) return <p className={e.vacio}>Buscando cuotas…</p>;
  const palabras = normalizar(buscar.trim()).split(/\s+/);
  const nombres = new Map(planes?.map((p) => [p.id, p.nombre]));
  const filas = lista.data.filter((c) => {
    const texto = normalizar(
      [c.alumno?.nombre, c.alumno?.apellido, nombres.get(c.planId)].join(" "),
    );
    return palabras.every((p) => texto.includes(p));
  });
  const porPagina = 50;
  const actual = Math.min(pagina, Math.max(1, Math.ceil(filas.length / porPagina)));
  const elementos = filas.slice((actual - 1) * porPagina, actual * porPagina);
  return (
    <Tabla
      datos={{ pagina: actual, porPagina, total: filas.length, elementos }}
      ir={ir}
      planes={planes}
      hoy={hoy}
    />
  );
}
