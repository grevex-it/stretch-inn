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
      <h1 className={estilos.oculto}>Reportes</h1>
      {permitido && centro ? (
        <Tablero key={centro.id + centro.sedeActiva} centro={centro} />
      ) : (
        <p>No tenés acceso a Reportes.</p>
      )}
    </section>
  );
}

type Centro = NonNullable<NonNullable<ReturnType<typeof useSesion>["data"]>["centroActivo"]>;

/** La sede es la elegida en el menú; con «Todas mis sedes», todas las del centro. */
function Tablero({ centro }: { centro: Centro }) {
  const hoy = fechaLocal(centro.zonaHoraria);
  const [mes, cambiarMes] = useState(mesDe(hoy));
  const sede = centro.sedeActiva;
  const sedes = sede === "todas" ? centro.sedes.map((s) => s.id) : [sede];
  const { desde, hasta } = periodoDelMes(mes, hoy);
  const alcance: Alcance = { centro: centro.id, sedeActiva: centro.sedeActiva, sedes, hoy };
  const parametros = parametrosDelMes(mes, hoy, sedes);
  const consulta = useConsultaDelOrigen({
    queryKey: claveDeReporte(alcance, parametros),
    queryFn: (origen) => consultar(`/reportes?${parametros}`, reporte, origen),
    enabled: sedes.length > 0,
    // Al cambiar de mes se ve el anterior hasta que llega el nuevo: la fila no se vuelve a montar.
    placeholderData: (anterior) => anterior,
  });
  const delMes = consulta.data && !consulta.isPlaceholderData ? consulta.data : null;
  const acciones = (
    <div className={estilos.acciones}>
      <SelectorDeMes mes={mes} actual={mesDe(hoy)} alCambiar={cambiarMes} />
      {delMes && <Descargar datos={delMes} nombres={centro.sedes} mes={mes} />}
    </div>
  );
  if (sedes.length === 0 || !consulta.data)
    return (
      <>
        <div className={estilos.encabezado}>{acciones}</div>
        {sedes.length === 0 ? (
          <p>Elegí una sede.</p>
        ) : consulta.isPending ? (
          <p role="status">Cargando…</p>
        ) : (
          <p role="alert">No se pudieron cargar los reportes.</p>
        )}
      </>
    );
  return (
    <PestanasDeReportes
      cargando={consulta.isPlaceholderData}
      datos={consulta.data}
      nombres={centro.sedes}
      periodo={{ sede, desde, hasta, mes }}
      alcance={alcance}
      acciones={acciones}
    />
  );
}
