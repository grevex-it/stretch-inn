// Pantalla Hoy (0028): el resumen del día y las clases de hoy de la sede activa.
import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { fechaLocal, ListaRemota } from "../controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../sesion.ts";
import { ClasesDeHoy, type Destino } from "./ClasesDeHoy.tsx";
import estilos from "./Inicio.module.css";
import { ResumenDelDia } from "./ResumenDelDia.tsx";
import { AlumnosDeHoy, ParaHacerHoy, type ClasesPorFecha } from "./AlumnosDeHoy.tsx";
import { useCuotasSinPagar, useDiaDeAsistencia } from "./datos-de-hoy.ts";

export function Inicio() {
  const centro = useSesion().data?.centroActivo;
  const veAgenda = usePermiso("agenda.ver");
  const veAsistencia = usePermiso("asistencia.ver");
  const tomaAsistencia = usePermiso("asistencia.tomar");
  const veAbonos = usePermiso("abonos.ver");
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
              extras={{ sede, veAsistencia, veAbonos }}
            />
          )}
        />
      )}
    </section>
  );
}

type Extras = { sede: string; veAsistencia: boolean; veAbonos: boolean };

function DelDia({
  datos,
  alIrA,
  hoy,
  zona,
  destino,
  extras,
}: {
  datos: PaginaDeOcurrencias;
  alIrA: (pagina: number) => void;
  hoy: string;
  zona: string;
  destino: Destino | null;
  extras: Extras;
}) {
  const turnos = datos.elementos.filter((turno) => turno.fecha === hoy);
  const dia = useDiaDeAsistencia(extras.sede, hoy, extras.veAsistencia).data;
  const cuotas = useCuotasSinPagar(extras.sede, extras.veAbonos).data;
  const hora = horaEn(zona);
  const clases: ClasesPorFecha = new Map(
    turnos.map((turno) => [
      turno.id,
      { hora: hora.format(new Date(turno.empiezaEn)), nombre: turno.nombre },
    ]),
  );
  return (
    <>
      <ResumenDelDia turnos={turnos} dia={dia} />
      <div className={estilos.columnas}>
        <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
          <h2 id="clases-de-hoy">Clases de hoy</h2>
          <ClasesDeHoy datos={datos} turnos={turnos} alIrA={alIrA} zona={zona} destino={destino} />
        </section>
        {(cuotas || dia) && (
          <div className={estilos.costado}>
            {cuotas && <ParaHacerHoy cuotas={cuotas} />}
            {dia && <AlumnosDeHoy dia={dia} clases={clases} />}
          </div>
        )}
      </div>
    </>
  );
}

function horaEn(zona: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
