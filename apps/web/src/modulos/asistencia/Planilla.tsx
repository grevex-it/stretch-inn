import { VistaDeClase } from "./VistaDeClase.tsx";
// Los inscriptos y quienes recuperan, con un solo guardado para toda la planilla.
import type { PlanillaDeAsistencia } from "@app/contratos";
import { useEffect, useRef } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { ReservarRecuperacion } from "./AccionesDeFecha.tsx";
import { AlumnoDePlanilla } from "./AlumnoDePlanilla.tsx";
import { usePlanilla } from "./consultas.ts";
import { fechaLegible } from "./fecha-legible.ts";
import { sinMarcar, type Marcas } from "./lotes.ts";
import estilos from "./Asistencia.module.css";
import { ResumenDePlanilla } from "./ResumenDePlanilla.tsx";

/**
 * El título está desde el principio y toma el foco: así queda a la vista lo que se pidió. Desde
 * las pestañas no lo toma: el foco queda en la pestaña, para seguir con las flechas.
 */
function Titulo({ texto, enfocar }: { texto: string; enfocar: boolean }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enfocar) titulo.current?.focus();
  }, [enfocar]);
  return (
    <h2 ref={titulo} tabIndex={-1} className={estilos.subtitulo}>
      {texto}
    </h2>
  );
}

export function Planilla({
  fecha,
  nombre,
  dia,
  sede,
  marcas,
  enfocar = true,
}: {
  fecha: string;
  nombre?: string;
  dia?: string;
  sede?: string;
  marcas: Marcas;
  enfocar?: boolean;
}) {
  const { planilla, otraSede, error, cargando, cambiandoDePagina, alIrA } = usePlanilla(
    fecha,
    marcas.clave,
    sede,
  );
  const permitido = usePermiso("asistencia.tomar");
  return (
    <section className={estilos.planilla}>
      <Titulo texto={tituloDePlanilla(planilla?.fecha, nombre, dia)} enfocar={enfocar} />
      {cargando && <p role="status">Cargando…</p>}
      {error && <Aviso tono="error">{mensajeDe(error)}</Aviso>}
      {otraSede && <Aviso tono="alerta">Esta clase es de otra sede.</Aviso>}
      {planilla && (
        <Contenido
          datos={marcas.comoSeVe(planilla)}
          fecha={fecha}
          alIrA={alIrA}
          cambiandoDePagina={cambiandoDePagina}
          marcas={permitido && !planilla.fecha.cancelada ? marcas : null}
        />
      )}
    </section>
  );
}

function tituloDePlanilla(fecha?: PlanillaDeAsistencia["fecha"], nombre?: string, dia?: string) {
  const clase = fecha?.nombre ?? nombre;
  const local = fecha?.fecha ?? dia;
  return clase && local ? `Planilla de ${clase} · ${fechaLegible(local)}` : "Planilla";
}

function Contenido({
  datos,
  fecha,
  alIrA,
  marcas,
  cambiandoDePagina,
}: {
  datos: PlanillaDeAsistencia;
  fecha: string;
  alIrA: (pagina: number) => void;
  marcas: Marcas | null;
  cambiandoDePagina: boolean;
}) {
  const { cancelada } = datos.fecha;
  const elementos = [...datos.alumnos.elementos, ...datos.recuperan.elementos];
  const pagina = paginaActual(datos);
  return (
    <>
      {marcas && elementos.length > 0 && (
        <MarcadoMasivo
          {...{
            alumnos: elementos,
            marcas,
            hayOtrasPaginas: pagina.total > pagina.porPagina,
            cambiandoDePagina,
          }}
        />
      )}
      {elementos.length > 0 && <ResumenDePlanilla alumnos={elementos} marcas={marcas} />}
      <VistaDeClase datos={datos} marcas={marcas}>
        <AlumnosDePlanilla alumnos={elementos} {...{ fecha, cancelada, marcas }} />
      </VistaDeClase>
      <Paginacion pagina={pagina} alIrA={alIrA} />
      {marcas && (
        <Guardado
          marcas={marcas}
          rapido={puedeCompletar(elementos, marcas, pagina.total <= pagina.porPagina)}
        />
      )}
      {!cancelada && datos.lugares > 0 && (
        <aside className={estilos.recuperaciones} aria-label="Recuperaciones">
          <p className={estilos.detalle}>Lugares para recuperar: {datos.lugares}</p>
          <ReservarRecuperacion fecha={fecha} />
        </aside>
      )}
    </>
  );
}

function AlumnosDePlanilla({
  alumnos,
  fecha,
  cancelada,
  marcas,
}: {
  alumnos: PlanillaDeAsistencia["alumnos"]["elementos"];
  fecha: string;
  cancelada: boolean;
  marcas: Marcas | null;
}) {
  if (alumnos.length === 0) return <p>No hay alumnos en esta página de la planilla.</p>;
  return (
    <ul className={estilos.lista} aria-label="Alumnos de la planilla">
      {alumnos.map((item) => (
        <AlumnoDePlanilla
          key={item.recuperacionId ?? item.alumnoId}
          item={item}
          fecha={fecha}
          cancelada={cancelada}
          marcas={marcas}
        />
      ))}
    </ul>
  );
}

function hayAvisos(alumnos: PlanillaDeAsistencia["alumnos"]["elementos"], marcas: Marcas) {
  return alumnos.some((a) => a.avisoId && !a.estado && !marcas.pendientes.has(a.alumnoId));
}
function puedeCompletar(
  alumnos: PlanillaDeAsistencia["alumnos"]["elementos"],
  marcas: Marcas,
  unica: boolean,
) {
  const cantidad = sinMarcar(alumnos, marcas.pendientes).size;
  return unica && cantidad > 0 && cantidad <= marcas.espacio && !hayAvisos(alumnos, marcas);
}
function guardadoRapido(
  alumnos: PlanillaDeAsistencia["alumnos"]["elementos"],
  marcas: Marcas,
  cantidad: number,
  cambiandoDePagina: boolean,
) {
  if (hayAvisos(alumnos, marcas))
    return <div className={estilos.masivo}>Revisá las ausencias con aviso.</div>;
  if (!cantidad) return null;
  return (
    <div className={estilos.masivo}>
      <Boton
        deshabilitado={cambiandoDePagina || marcas.guardando}
        alHacerClic={() => {
          marcas.guardar(alumnos);
        }}
      >
        {cantidad === alumnos.length ? "Guardar todos presentes" : "Guardar con el resto presente"}
      </Boton>
    </div>
  );
}

function MarcadoMasivo({
  alumnos,
  marcas,
  hayOtrasPaginas,
  cambiandoDePagina,
}: {
  alumnos: PlanillaDeAsistencia["alumnos"]["elementos"];
  marcas: Marcas;
  hayOtrasPaginas: boolean;
  cambiandoDePagina: boolean;
}) {
  const cantidad = sinMarcar(alumnos, marcas.pendientes).size;
  if (!hayOtrasPaginas && cantidad <= marcas.espacio) {
    return guardadoRapido(alumnos, marcas, cantidad, cambiandoDePagina);
  }
  const noEntran = cantidad > marcas.espacio;
  return (
    <div className={estilos.masivo}>
      <Boton
        variante="secundario"
        deshabilitado={marcas.guardando || cambiandoDePagina || cantidad === 0 || noEntran}
        alHacerClic={() => {
          marcas.marcarPresentes(alumnos);
        }}
      >
        {hayOtrasPaginas ? "Marcar página como presentes" : "Marcar todos presentes"}
      </Boton>
      {marcas.marcadosEnLote.size > 0 && (
        <button
          type="button"
          className={estilos.accionSuave}
          disabled={marcas.guardando}
          onClick={marcas.deshacerLote}
        >
          Deshacer marcado en lote
        </button>
      )}
      {noEntran && !marcas.lleno && (
        <p className={estilos.detalle}>
          Guardá las marcas pendientes para completar el marcado en lote.
        </p>
      )}
    </div>
  );
}

function resumenCambios(cantidad: number) {
  return cantidad === 1 ? "1 cambio sin guardar" : String(cantidad) + " cambios sin guardar";
}
function Guardado({ marcas, rapido }: { marcas: Marcas; rapido: boolean }) {
  const cantidad = marcas.pendientes.size;
  const resumen = resumenCambios(cantidad);
  return (
    <>
      {marcas.error && <Aviso tono="error">{mensajeDe(marcas.error)}</Aviso>}
      {marcas.guardada && <Aviso tono="ok">Planilla guardada.</Aviso>}
      {marcas.lleno && !marcas.guardando && (
        <Aviso tono="alerta">
          Se pueden guardar hasta 100 alumnos por vez. Guardá la planilla para seguir marcando.
        </Aviso>
      )}
      <div className={estilos.guardado}>
        <p className={estilos.detalle} role="status">
          {marcas.guardando
            ? "Guardando las marcas"
            : cantidad > 0
              ? resumen
              : rapido
                ? "Marcá solo las faltas y confirmá arriba."
                : "Sin cambios pendientes"}
        </p>
        <Boton
          variante={rapido ? "secundario" : "principal"}
          ocupado={marcas.guardando}
          deshabilitado={cantidad === 0}
          alHacerClic={() => {
            marcas.guardar();
          }}
        >
          {marcas.guardando ? "Guardando…" : "Guardar planilla"}
        </Boton>
      </div>
    </>
  );
}

function paginaActual(datos: PlanillaDeAsistencia) {
  return {
    pagina: datos.alumnos.pagina,
    porPagina: datos.alumnos.porPagina,
    total: Math.max(datos.alumnos.total, datos.recuperan.total),
  };
}
