import { useConsultaDelOrigen } from "../../base/origen.ts";
import { Descargar } from "./Descargar.tsx";
import { PestanasDeReportes } from "./PestanasDeReportes.tsx";
import { reporte } from "@app/contratos";
import { useState } from "react";
import { consultar } from "../../base/api.ts";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { mesDe, parametrosDelMes, periodoDelMes } from "./periodo.ts";
import estilos from "./Reportes.module.css";
import { SelectorDeMes } from "./SelectorDeMes.tsx";
import { claveDeReporte, type Alcance } from "./serie.ts";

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
  const [mes, cambiarMes] = useState(mesDe(hoy));
  const [sede, cambiarSede] = useState(centro.sedeActiva);
  const sedes = sede === "todas" ? centro.sedes.map((s) => s.id) : [sede];
  const { desde, hasta } = periodoDelMes(mes, hoy);
  const alcance: Alcance = { centro: centro.id, sedeActiva: centro.sedeActiva, sedes, hoy };
  const parametros = parametrosDelMes(mes, hoy, sedes);
  const consulta = useConsultaDelOrigen({
    queryKey: claveDeReporte(alcance, parametros),
    queryFn: (origen) => consultar(`/reportes?${parametros}`, reporte, origen),
    enabled: sedes.length > 0,
  });
  return (
    <>
      <div className={estilos.filtros}>
        <SelectorDeMes mes={mes} actual={mesDe(hoy)} alCambiar={cambiarMes} />
        <div className={estilos.acciones}>
          <ElegirSede centro={centro} sede={sede} cambiarSede={cambiarSede} />
          {consulta.data && <Descargar datos={consulta.data} nombres={centro.sedes} mes={mes} />}
        </div>
      </div>
      {sedes.length === 0 ? (
        <p>Elegí una sede.</p>
      ) : consulta.isPending ? (
        <p role="status">Cargando…</p>
      ) : consulta.isError ? (
        <p role="alert">No se pudieron cargar los reportes.</p>
      ) : (
        <PestanasDeReportes
          datos={consulta.data}
          nombres={centro.sedes}
          periodo={{ sede, desde, hasta, mes }}
          alcance={alcance}
        />
      )}
    </>
  );
}

function ElegirSede({
  centro,
  sede,
  cambiarSede,
}: {
  centro: Centro;
  sede: string;
  cambiarSede: (sede: string) => void;
}) {
  return (
    <label className={estilos.sede}>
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
  );
}
