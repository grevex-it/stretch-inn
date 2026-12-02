// La planilla de una fecha, dentro de su tarjeta: los inscriptos y los que recuperan, y un solo
// «Guardar planilla».
import type { PlanillaDeAsistencia } from "@app/contratos";
import { useEffect, useRef } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { Resultados } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { ReservarRecuperacion } from "./AccionesDeFecha.tsx";
import { AlumnoDePlanilla } from "./AlumnoDePlanilla.tsx";
import { usePlanilla } from "./consultas.ts";
import { fechaLegible } from "./fecha-legible.ts";
import type { Marcas } from "./lotes.ts";
import estilos from "./Asistencia.module.css";

/** El título está desde el principio y toma el foco: así queda a la vista lo que se pidió. */
function Titulo({ texto }: { texto: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);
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
  marcas,
}: {
  fecha: string;
  nombre: string;
  dia: string;
  marcas: Marcas;
}) {
  const { planilla, error, cargando, alIrA } = usePlanilla(fecha, marcas.clave);
  const permitido = usePermiso("asistencia.tomar");
  const datos = planilla && marcas.comoSeVe(planilla);
  return (
    <section className={estilos.planilla}>
      <Titulo texto={`Planilla de ${nombre} · ${fechaLegible(dia)}`} />
      {cargando && <p role="status">Cargando…</p>}
      {error && <Aviso tono="error">{mensajeDe(error)}</Aviso>}
      {datos && (
        <Contenido
          datos={datos}
          fecha={fecha}
          alIrA={alIrA}
          marcas={permitido && !datos.fecha.cancelada ? marcas : null}
        />
      )}
    </section>
  );
}

function Contenido({
  datos,
  fecha,
  alIrA,
  marcas,
}: {
  datos: PlanillaDeAsistencia;
  fecha: string;
  alIrA: (pagina: number) => void;
  marcas: Marcas | null;
}) {
  const { cancelada } = datos.fecha;
  return (
    <>
      <p className={estilos.detalle}>Lugares para recuperar: {datos.lugares}</p>
      {!cancelada && datos.lugares > 0 && <ReservarRecuperacion fecha={fecha} />}
      <Resultados
        datos={{
          ...datos.alumnos,
          elementos: [...datos.alumnos.elementos, ...datos.recuperan.elementos],
          total: Math.max(datos.alumnos.total, datos.recuperan.total),
        }}
        alIrA={alIrA}
        fila={(item) => (
          <AlumnoDePlanilla
            key={item.recuperacionId ?? item.alumnoId}
            item={item}
            fecha={fecha}
            cancelada={cancelada}
            marcas={marcas}
          />
        )}
      />
      {marcas && <Guardado marcas={marcas} />}
    </>
  );
}

function Guardado({ marcas }: { marcas: Marcas }) {
  return (
    <div className={estilos.guardado}>
      {marcas.error && <Aviso tono="error">{mensajeDe(marcas.error)}</Aviso>}
      {marcas.guardada && <Aviso tono="ok">Planilla guardada.</Aviso>}
      {marcas.lleno && !marcas.guardando && (
        <Aviso tono="alerta">
          Se pueden guardar hasta 100 alumnos por vez. Guardá la planilla para seguir marcando.
        </Aviso>
      )}
      <Boton
        deshabilitado={marcas.guardando || marcas.pendientes.size === 0}
        alHacerClic={marcas.guardar}
      >
        {marcas.guardando ? "Guardando…" : "Guardar planilla"}
      </Boton>
    </div>
  );
}
