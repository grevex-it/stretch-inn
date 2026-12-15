// Pantalla Hoy (0028): las clases de hoy de la sede activa y, al costado, lo que hay que hacer y
// los alumnos del día; abajo, a todo el ancho, la ocupación del día.
import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { fechaLocal, ListaRemota } from "../controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../sesion.ts";
import { ClasesDeHoy, type Destino } from "./ClasesDeHoy.tsx";
import estilos from "./Inicio.module.css";
import { AlumnosDeHoy, type ClasesPorFecha } from "./AlumnosDeHoy.tsx";
import {
  useCobrarHoy,
  useCumpleanos,
  useDiaDeAsistencia,
  useIncompletos,
  useParaPagar,
} from "./datos-de-hoy.ts";
import { OcupacionDelDia } from "./OcupacionDelDia.tsx";
import { ParaHacerHoy } from "./ParaHacerHoy.tsx";
import { estadosDeClases } from "./estado-de-clase.ts";

export function Inicio() {
  const centro = useSesion().data?.centroActivo;
  const veAgenda = usePermiso("agenda.ver");
  const veAsistencia = usePermiso("asistencia.ver");
  const tomaAsistencia = usePermiso("asistencia.tomar");
  const veAbonos = usePermiso("abonos.ver");
  const vePersonas = usePermiso("personas.ver");
  const veGastos = usePermiso("gastos.ver");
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
              extras={{ sede, veAsistencia, veAbonos, vePersonas, veGastos }}
            />
          )}
        />
      )}
    </section>
  );
}

type Extras = {
  sede: string;
  veAsistencia: boolean;
  veAbonos: boolean;
  vePersonas: boolean;
  veGastos: boolean;
};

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
  const cuotas = useCobrarHoy(extras.sede, hoy, extras.veAbonos).data;
  const incompletos = useIncompletos(extras.vePersonas).data;
  const cumplen = useCumpleanos(hoy, extras.vePersonas).data;
  const vencimientos = useParaPagar(extras.sede, extras.veGastos).data;
  const hora = horaEn(zona);
  const clases = clasesPorId(turnos, hora);
  return (
    <>
      <div className={estilos.columnas}>
        <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
          <h2 id="clases-de-hoy">Clases de hoy</h2>
          <ClasesDeHoy datos={datos} turnos={turnos} alIrA={alIrA} zona={zona} destino={destino} />
        </section>
        {(cuotas || vencimientos || dia) && (
          <div className={estilos.costado}>
            <ParaHacerHoy cuotas={cuotas} vencimientos={vencimientos} />
            {dia && (
              <AlumnosDeHoy dia={dia} clases={clases} incompletos={incompletos} cumplen={cumplen} />
            )}
          </div>
        )}
      </div>
      <OcupacionDelDia
        turnos={turnos}
        estados={estadosDeClases(turnos, new Date().toISOString())}
        hora={(turno) => hora.format(new Date(turno.empiezaEn))}
      />
    </>
  );
}

/** Hora y nombre de cada clase de hoy, para mostrarlas junto a cada alumno. */
function clasesPorId(turnos: PaginaDeOcurrencias["elementos"], hora: Intl.DateTimeFormat) {
  const clases: ClasesPorFecha = new Map(
    turnos.map((turno) => [
      turno.id,
      { hora: hora.format(new Date(turno.empiezaEn)), nombre: turno.nombre },
    ]),
  );
  return clases;
}

function horaEn(zona: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
