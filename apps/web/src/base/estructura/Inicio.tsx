// Pantalla Hoy (0028): el resumen del día y las clases de hoy de la sede activa.
import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { fechaLocal, ListaRemota } from "../controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../sesion.ts";
import { ClasesDeHoy, type Destino } from "./ClasesDeHoy.tsx";
import estilos from "./Inicio.module.css";
import { ResumenDelDia } from "./ResumenDelDia.tsx";

export function Inicio() {
  const centro = useSesion().data?.centroActivo;
  const veAgenda = usePermiso("agenda.ver");
  const veAsistencia = usePermiso("asistencia.ver");
  const tomaAsistencia = usePermiso("asistencia.tomar");
  if (!centro) return null;

  const hoy = fechaLocal(centro.zonaHoraria);
  const sede = centro.sedeActiva;
  const dia = new Intl.DateTimeFormat("es-AR", { dateStyle: "full", timeZone: "UTC" }).format(
    new Date(`${hoy}T00:00:00Z`),
  );
  return (
    <section className={estilos.inicio} aria-labelledby="titulo-inicio">
      <header className={estilos.cabecera}>
        <h1 id="titulo-inicio">Hoy</h1>
        <p>
          <time dateTime={hoy}>{dia}</time>
        </p>
      </header>
      {!veAgenda ? (
        <p>{centro.nombre}</p>
      ) : sede === "todas" ? (
        <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
          <h2 id="clases-de-hoy">Clases de hoy</h2>
          <p>Elegí una sede para ver sus clases de hoy.</p>
        </section>
      ) : (
        <ListaRemota
          key={hoy + sede}
          ruta={`/agenda/ocurrencias?sede=${sede}&desde=${hoy}`}
          esquema={paginaDeOcurrencias}
          mostrar={(datos, alIrA) => (
            <DelDia
              datos={datos}
              alIrA={alIrA}
              hoy={hoy}
              zona={centro.zonaHoraria}
              destino={veAsistencia ? { centro: centro.id, sede, tomaAsistencia } : null}
            />
          )}
        />
      )}
    </section>
  );
}

function DelDia({
  datos,
  alIrA,
  hoy,
  zona,
  destino,
}: {
  datos: PaginaDeOcurrencias;
  alIrA: (pagina: number) => void;
  hoy: string;
  zona: string;
  destino: Destino | null;
}) {
  const turnos = datos.elementos.filter((turno) => turno.fecha === hoy);
  return (
    <>
      <ResumenDelDia turnos={turnos} />
      <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
        <h2 id="clases-de-hoy">Clases de hoy</h2>
        <ClasesDeHoy datos={datos} turnos={turnos} alIrA={alIrA} zona={zona} destino={destino} />
      </section>
    </>
  );
}
