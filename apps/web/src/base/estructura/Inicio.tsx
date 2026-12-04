import { paginaDeOcurrencias, type PaginaDeOcurrencias } from "@app/contratos";
import { Link } from "@tanstack/react-router";
import { Boton } from "../controles/Boton.tsx";
import { fechaLocal, ListaRemota } from "../controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../sesion.ts";
import estilos from "./Inicio.module.css";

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
      {veAgenda ? (
        <section className={estilos.agenda} aria-labelledby="clases-de-hoy">
          <h2 id="clases-de-hoy">Clases de hoy</h2>
          {sede === "todas" ? (
            <p>Elegí una sede para ver sus clases de hoy.</p>
          ) : (
            <ListaRemota
              key={hoy + sede}
              ruta={`/agenda/ocurrencias?sede=${sede}&desde=${hoy}`}
              esquema={paginaDeOcurrencias}
              mostrar={(datos, alIrA) => (
                <ClasesDeHoy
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
      ) : (
        <p>{centro.nombre}</p>
      )}
    </section>
  );
}

type Turno = PaginaDeOcurrencias["elementos"][number];
type Destino = { centro: string; sede: string; tomaAsistencia: boolean };

function ClasesDeHoy({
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
  const ahora = new Date().toISOString();
  const proxima = turnos.find((turno) => !turno.cancelada && turno.empiezaEn > ahora);
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const puedeSeguir =
    turnos.length === datos.porPagina && datos.pagina * datos.porPagina < datos.total;
  return (
    <>
      {turnos.length === 0 ? (
        <p>{datos.pagina === 1 ? "No hay clases para hoy." : "No hay más clases para hoy."}</p>
      ) : (
        <ul className={estilos.lista} aria-labelledby="clases-de-hoy">
          {turnos.map((turno) => (
            <ClaseDeHoy
              key={turno.id}
              turno={turno}
              hora={hora.format(new Date(turno.empiezaEn))}
              proxima={turno.id === proxima?.id}
              destino={destino}
            />
          ))}
        </ul>
      )}
      <PaginasDeHoy pagina={datos.pagina} puedeSeguir={puedeSeguir} alIrA={alIrA} />
    </>
  );
}

function PaginasDeHoy({
  pagina,
  puedeSeguir,
  alIrA,
}: {
  pagina: number;
  puedeSeguir: boolean;
  alIrA: (pagina: number) => void;
}) {
  if (pagina === 1 && !puedeSeguir) return null;
  return (
    <div className={estilos.paginas}>
      <Boton
        variante="secundario"
        deshabilitado={pagina === 1}
        alHacerClic={() => {
          alIrA(pagina - 1);
        }}
      >
        Anterior
      </Boton>
      <Boton
        variante="secundario"
        deshabilitado={!puedeSeguir}
        alHacerClic={() => {
          alIrA(pagina + 1);
        }}
      >
        Siguiente
      </Boton>
    </div>
  );
}

function ClaseDeHoy({
  turno,
  hora,
  proxima,
  destino,
}: {
  turno: Turno;
  hora: string;
  proxima: boolean;
  destino: Destino | null;
}) {
  const accion = destino?.tomaAsistencia && !turno.cancelada ? "Tomar asistencia" : "Ver planilla";
  const cantidad =
    turno.inscriptos === 1 ? "1 inscripto" : `${String(turno.inscriptos)} inscriptos`;
  return (
    <li className={proxima ? `${estilos.turno} ${estilos.proximo}` : estilos.turno}>
      <time className={estilos.hora} dateTime={turno.empiezaEn}>
        {hora}
      </time>
      <div className={estilos.clase}>
        <h3>{turno.nombre}</h3>
        {turno.cancelada && <p>Cancelada</p>}
        {proxima && <p>Próxima clase</p>}
      </div>
      <p className={estilos.cantidad}>{cantidad}</p>
      {destino && (
        <Link
          className={proxima ? `${estilos.accion} ${estilos.principal}` : estilos.accion}
          to="/asistencia"
          search={{ planilla: turno.id, centro: destino.centro, sede: destino.sede }}
          aria-label={`${accion} de ${turno.nombre} a las ${hora}`}
        >
          {accion}
        </Link>
      )}
    </li>
  );
}
