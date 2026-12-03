import { useConsultaDelOrigen } from "../../base/origen.ts";
import { Resultados } from "./Resultados.tsx";
import { ClasesPorProfe } from "./ClasesPorProfe.tsx";
import { reporte } from "@app/contratos";
import { useState } from "react";
import { consultar } from "../../base/api.ts";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Reportes.module.css";

export function Reportes() {
  const permitido = usePermiso("reportes.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.pagina}>
      <h1>Reportes</h1>
      {permitido && centro ? (
        <Tablero key={centro.id + centro.sedeActiva} centro={centro} />
      ) : (
        <p>No tenés acceso a Reportes.</p>
      )}
    </section>
  );
}

type Centro = NonNullable<NonNullable<ReturnType<typeof useSesion>["data"]>["centroActivo"]>;
function Tablero({ centro }: { centro: Centro }) {
  const hoy = fechaLocal(centro.zonaHoraria);
  const [desde, cambiarDesde] = useState(hoy.slice(0, 8) + "01");
  const [hasta, cambiarHasta] = useState(hoy);
  const [sede, cambiarSede] = useState(centro.sedeActiva);
  const sedes = sede === "todas" ? centro.sedes.map((s) => s.id) : [sede];
  const valido =
    desde !== "" &&
    hasta !== "" &&
    desde <= hasta &&
    (Date.parse(hasta) - Date.parse(desde)) / 86400000 < 62 &&
    sedes.length > 0;
  const params = new URLSearchParams({ desde, hasta, sedes: sedes.join(",") });
  const consulta = useConsultaDelOrigen({
    queryKey: ["reportes", centro.id, centro.sedeActiva, params.toString()],
    queryFn: (origen) => consultar(`/reportes?${params}`, reporte, origen),
    enabled: valido,
  });
  return (
    <>
      <p>
        Consultá los resultados de hasta 62 días. Cada sección incluye solo las sedes para las que
        tenés permiso.
      </p>
      <Filtros
        centro={centro}
        sede={sede}
        cambiarSede={cambiarSede}
        desde={desde}
        hasta={hasta}
        cambiarDesde={cambiarDesde}
        cambiarHasta={cambiarHasta}
      />
      {!valido ? (
        <p>Elegí un período válido de hasta 62 días.</p>
      ) : consulta.isPending ? (
        <p role="status">Cargando…</p>
      ) : consulta.isError ? (
        <p role="alert">No se pudieron cargar los reportes.</p>
      ) : (
        <>
          <Resultados datos={consulta.data} nombres={centro.sedes} />
          <ClasesPorProfe sede={sede} desde={desde} hasta={hasta} />
        </>
      )}
    </>
  );
}

function Filtros({
  centro,
  sede,
  cambiarSede,
  desde,
  hasta,
  cambiarDesde,
  cambiarHasta,
}: {
  centro: Centro;
  sede: string;
  cambiarSede: (sede: string) => void;
  desde: string;
  hasta: string;
  cambiarDesde: (dia: string) => void;
  cambiarHasta: (dia: string) => void;
}) {
  return (
    <div className={estilos.filtros}>
      <label>
        Sede
        <select
          value={sede}
          onChange={(e) => {
            cambiarSede(e.target.value);
          }}
        >
          {centro.sedeActiva === "todas" && <option value="todas">Todas mis sedes</option>}
          {centro.sedes
            .filter((s) => centro.sedeActiva === "todas" || s.id === centro.sedeActiva)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
        </select>
      </label>
      <Campo etiqueta="Desde" tipo="date" valor={desde} alCambiar={cambiarDesde} />
      <Campo etiqueta="Hasta" tipo="date" valor={hasta} alCambiar={cambiarHasta} />
    </div>
  );
}
