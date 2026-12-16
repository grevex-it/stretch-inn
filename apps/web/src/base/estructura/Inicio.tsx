// Pantalla Hoy (0028): las clases de hoy de la sede activa y, al costado, lo que hay que hacer y
// los alumnos del día.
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
import { estadosDeClases } from "./estado-de-clase.ts";
import { CabeceraHoy } from "./CabeceraHoy.tsx";
import { Link } from "@tanstack/react-router";
import { icono, RELOJ } from "./iconos-de-hoy.tsx";
import { ParaHacerHoy } from "./ParaHacerHoy.tsx";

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
  return (
    <section className={estilos.inicio} aria-labelledby="titulo-inicio">
      {(!veAgenda || sede === "todas") && <CabeceraHoy hoy={hoy} />}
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

interface PropsDelDia {
  datos: PaginaDeOcurrencias;
  alIrA: (pagina: number) => void;
  hoy: string;
  zona: string;
  destino: Destino | null;
  extras: Extras;
}
function DelDia({ datos, alIrA, hoy, zona, destino, extras }: PropsDelDia) {
  const turnos = datos.elementos.filter((turno) => turno.fecha === hoy);
  const dia = useDiaDeAsistencia(extras.sede, hoy, extras.veAsistencia).data;
  const cuotas = useCobrarHoy(extras.sede, hoy, extras.veAbonos).data;
  const incompletos = useIncompletos(extras.vePersonas).data;
  const cumplen = useCumpleanos(hoy, extras.vePersonas).data;
  const vencimientos = useParaPagar(extras.sede, extras.veGastos).data;
  const hora = horaEn(zona);
  const clases = clasesPorId(turnos, hora);
  const estados = estadosDeClases(turnos, new Date().toISOString());
  return (
    <>
      <CabeceraHoy
        hoy={hoy}
        turnos={turnos}
        dia={dia}
        cuotas={cuotas}
        parcial={
          datos.pagina > 1 || (turnos.length === datos.porPagina && datos.total > datos.porPagina)
        }
      />
      <div className={estilos.columnas}>
        <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
          <TituloAgenda />
          <ClasesDeHoy {...{ dia, datos, turnos, alIrA, zona, destino, estados }} />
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

function TituloAgenda() {
  return (
    <div className={estilos.titulo}>
      <h2 id="clases-de-hoy">{icono(RELOJ)}Clases de hoy</h2>
      <Link to="/agenda" aria-label="Abrir agenda">
        →
      </Link>
    </div>
  );
}
