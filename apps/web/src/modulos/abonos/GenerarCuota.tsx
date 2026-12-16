import { abonoDelAlumno, cuotaGenerada, pedidoDeCuota, type Plan } from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { consultar, enviarYLeer } from "../../base/api.ts";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Icono } from "../../base/estructura/Iconos.tsx";
import { BuscarAlumno } from "../../base/controles/BuscarAlumno.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { useConsultaDelOrigen, useMutacionDelOrigen } from "../../base/origen.ts";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { Cobro } from "../caja/index.ts";
import { usePlanes } from "./datos-abonos.ts";
import e from "./GenerarCuota.module.css";

type Alumno = { id: string; nombre: string };
type Props = { sede: string; zona: string; cerrar: () => void; inicial: Plan | undefined };
export function GenerarCuota({ plan }: { plan?: Plan }) {
  const asignar = usePermiso("abonos.asignar");
  const buscar = usePermiso("personas.ver");
  const centro = useSesion().data?.centroActivo;
  const sede = centro?.sedeActiva;
  if (!asignar || !buscar || plan?.activo === false || !sede) return null;
  if (sede === "todas") return <p>Elegí una sede en la barra para generar cuotas.</p>;
  return (
    <AccionEnHoja
      key={sede}
      etiqueta="Generar cuota"
      principal={!plan}
      icono={plan ? undefined : <Icono nombre="mas" />}
    >
      {(cerrar) => (
        <Generador sede={sede} zona={centro.zonaHoraria} cerrar={cerrar} inicial={plan} />
      )}
    </AccionEnHoja>
  );
}

function Generador({ sede, zona, cerrar, inicial }: Props) {
  const [alumno, elegir] = useState<Alumno>();
  const [id, seleccionar] = useState(inicial?.id);
  const planes = usePlanes();
  const activos = activosDe(planes.data);
  const plan = planElegido(activos, id);
  const generar = useGenerar(cerrar);
  if (generar.data)
    return (
      <div className={e.generar}>
        <Aviso tono="ok">
          Cuota generada para {alumno?.nombre} · {pesos.format(generar.data.monto)}
        </Aviso>
        <Cobro cuota={generar.data} alGuardar={cerrar} />
      </div>
    );
  return (
    <div className={e.generar}>
      <SeleccionAlumno {...{ alumno, elegir, generar }} />
      {planes.isPending && <p>Cargando planes…</p>}
      {planes.isError && (
        <button type="button" onClick={() => void planes.refetch()}>
          Reintentar carga de planes
        </button>
      )}
      {planes.isSuccess && activos.length === 0 && (
        <p>No hay planes activos. Creá uno en «Planes y precios».</p>
      )}
      {plan && (
        <>
          <Opciones {...{ activos, plan, sede, seleccionar, generar }} />
          {alumno ? (
            <Confirmacion key={alumno.id} {...{ alumno, plan, sede, zona, generar }} />
          ) : (
            <p>Elegí un alumno para consultar el inicio de la cuota.</p>
          )}
        </>
      )}
    </div>
  );
}
function precio(plan: Plan, sede: string) {
  return plan.preciosDeSede.find((p) => p.sedeId === sede)?.precio ?? plan.precio;
}

type Pedido = {
  alumnoId: string;
  planId: string;
  sedeId: string;
  desde: string | undefined;
  cobrar: boolean;
};
function useGenerar(cerrar: () => void) {
  const cliente = useQueryClient();
  const enviando = useRef(false);
  const accion = useMutacionDelOrigen({
    mutationFn: async ({ cobrar, ...pedido }: Pedido, origen) => {
      const cuota = await enviarYLeer(
        "POST",
        "/abonos/cuotas",
        cuotaGenerada,
        pedidoDeCuota.parse(pedido),
        origen,
      );
      return cobrar ? cuota : null;
    },
    onSuccess: async (cuota) => {
      await cliente.invalidateQueries();
      if (!cuota) cerrar();
    },
    onSettled: () => {
      enviando.current = false;
    },
  });
  return {
    ...accion,
    guardar: (pedido: Pedido) => {
      if (enviando.current) return;
      enviando.current = true;
      accion.mutate(pedido);
    },
  };
}
type Detalle = {
  alumno: Alumno;
  plan: Plan;
  sede: string;
  zona: string;
  generar: ReturnType<typeof useGenerar>;
};
function Confirmacion({ alumno, plan, sede, zona, generar }: Detalle) {
  const cobrar = usePermiso("caja.cobrar");
  const [desde, cambiar] = useState("");
  const pedido = { alumnoId: alumno.id, planId: plan.id, sedeId: sede, desde: desde || undefined };
  return (
    <>
      <fieldset disabled={generar.isPending}>
        <legend>3 · Empieza</legend>
        <Fecha {...{ alumno, plan, sede, zona, generar, desde, cambiar }} />
        <div className={e.total}>
          {plan.clases} {plan.clases === 1 ? "clase" : "clases"} · precio de la sede{" "}
          <strong>{pesos.format(precio(plan, sede))}</strong>
        </div>
        {generar.isError && <Aviso tono="error">{mensajeDe(generar.error)}</Aviso>}
        <button
          className={e.principal}
          type="button"
          onClick={() => {
            generar.guardar({ ...pedido, cobrar: false });
          }}
        >
          {generar.isPending ? "Generando…" : "Generar cuota"}
        </button>
        {cobrar && (
          <button
            type="button"
            className={e.secundario}
            onClick={() => {
              generar.guardar({ ...pedido, cobrar: true });
            }}
          >
            Generar y cobrar ahora
          </button>
        )}
      </fieldset>
    </>
  );
}

function activosDe(planes: Plan[] | undefined) {
  return planes?.filter((p) => p.activo) ?? [];
}
function SeleccionAlumno({
  alumno,
  elegir,
  generar,
}: {
  alumno: Alumno | undefined;
  elegir: (a: Alumno | undefined) => void;
  generar: Detalle["generar"];
}) {
  return (
    <fieldset disabled={generar.isPending}>
      <legend>1 · Alumno</legend>
      {alumno ? (
        <div className={e.elegido}>
          {alumno.nombre}
          <button
            type="button"
            onClick={() => {
              elegir(undefined);
              generar.reset();
            }}
          >
            Cambiar
          </button>
        </div>
      ) : (
        <BuscarAlumno alElegir={elegir} />
      )}
    </fieldset>
  );
}
function Opciones({
  activos,
  plan,
  sede,
  seleccionar,
  generar,
}: {
  activos: Plan[];
  plan: Plan;
  sede: string;
  seleccionar: (id: string) => void;
  generar: Detalle["generar"];
}) {
  return (
    <fieldset disabled={generar.isPending}>
      <legend>2 · Plan</legend>
      {activos.map((p) => (
        <label key={p.id} className={e.opcion}>
          <input
            type="radio"
            name="plan"
            checked={p.id === plan.id}
            onChange={() => {
              seleccionar(p.id);
              generar.reset();
            }}
          />
          {p.nombre}
          <strong>{pesos.format(precio(p, sede))}</strong>
        </label>
      ))}
    </fieldset>
  );
}
function Fecha({
  alumno,
  sede,
  zona,
  generar,
  desde,
  cambiar,
}: Detalle & { desde: string; cambiar: (fecha: string) => void }) {
  const [manual, editar] = useState(false);
  const ruta = "/alumnos/" + alumno.id + "/abono?sede=" + sede;
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen, { signal }) => consultar(ruta, abonoDelAlumno, origen, signal),
  });
  const fin = consulta.data?.abono?.fin;
  return (
    <div className={e.fecha}>
      {manual ? (
        <label>
          Empieza el{" "}
          <input
            type="date"
            value={desde}
            onChange={(ev) => {
              cambiar(ev.target.value);
              generar.reset();
            }}
          />
        </label>
      ) : (
        <span>{inicio(fin, zona)}</span>
      )}
      <button
        type="button"
        onClick={() => {
          editar(!manual);
          cambiar("");
          generar.reset();
        }}
      >
        {manual ? "Automático" : "Cambiar fecha"}
      </button>
    </div>
  );
}
function inicio(fin: string | null | undefined, zona: string) {
  if (!fin) return "Hoy o al terminar el abono anterior";
  const fecha = new Intl.DateTimeFormat("sv-SE", { timeZone: zona }).format(new Date(fin));
  const dia = new Date(fecha + "T00:00:00Z");
  dia.setUTCDate(dia.getUTCDate() + 1);
  return (
    "El " + dia.toISOString().slice(0, 10).split("-").reverse().join("/") + ", después de su abono"
  );
}

function planElegido(activos: Plan[], id: string | undefined) {
  return activos.find((p) => p.id === id) ?? activos[0];
}
