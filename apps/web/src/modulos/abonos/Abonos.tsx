import { GenerarCuota } from "./GenerarCuota.tsx";
import type { EstadoDeSesion, Plan } from "@app/contratos";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { EditarPlan } from "./EditarPlan.tsx";
import { paginaDePlanes } from "@app/contratos";
import { ListaRemota, pesos, Resultados } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Abonos.module.css";

export function Abonos() {
  const gestionar = usePermiso("abonos.gestionar");
  const permitido = usePermiso("abonos.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.abonos}>
      <div className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Abonos</h1>
        {gestionar && (
          <AccionEnHoja etiqueta="Nuevo plan" principal>
            <EditarPlan />
          </AccionEnHoja>
        )}
      </div>
      {permitido ? (
        <ListaRemota
          key={centro?.id}
          ruta="/abonos/planes"
          esquema={paginaDePlanes}
          mostrar={(datos, alIrA) =>
            datos.total === 0 ? (
              <SinPlanes gestionar={gestionar} />
            ) : (
              <Resultados
                datos={datos}
                alIrA={alIrA}
                fila={(plan) => (
                  <FichaDePlan
                    key={plan.id}
                    plan={plan}
                    gestionar={gestionar}
                    sedes={centro?.sedes ?? []}
                  />
                )}
              />
            )
          }
        />
      ) : (
        <p>No tenés acceso a Abonos.</p>
      )}
    </section>
  );
}

type Sedes = NonNullable<NonNullable<EstadoDeSesion>["centroActivo"]>["sedes"];

/** Un plan: el nombre, debajo el dato (clases, precio, estado y precios por sede) y, al final,
 * «Editar plan» y «Generar cuota» en la misma fila. */
function FichaDePlan({ plan, gestionar, sedes }: { plan: Plan; gestionar: boolean; sedes: Sedes }) {
  return (
    <li className={estilos.plan}>
      <strong className={estilos.nombre}>{plan.nombre}</strong>
      <p className={estilos.detalle}>
        {plan.clases} {plan.clases === 1 ? "clase" : "clases"} · {pesos.format(plan.precio)} de
        precio general · {plan.activo ? "Activo" : "De baja"}
      </p>
      {plan.preciosDeSede.map((precio) => (
        <p key={precio.sedeId} className={estilos.detalle}>
          {sedes.find((sede) => sede.id === precio.sedeId)?.nombre ?? "Otra sede"} ·{" "}
          {pesos.format(precio.precio)}
        </p>
      ))}
      <div className={estilos.acciones}>
        {gestionar && <Edicion plan={plan} />}
        <GenerarCuota plan={plan} />
      </div>
    </li>
  );
}

function Edicion({ plan }: { plan: Plan }) {
  return (
    <AccionEnHoja etiqueta="Editar plan">
      <EditarPlan plan={plan} />
    </AccionEnHoja>
  );
}

/** Sin planes: qué hacer, en vez de «No hay resultados.». */
function SinPlanes({ gestionar }: { gestionar: boolean }) {
  return (
    <div className={estilos.vacio}>
      <p className={estilos.vacioTitulo}>Todavía no hay planes.</p>
      {gestionar && <p>Tocá «Nuevo plan» para crear el primero.</p>}
    </div>
  );
}
