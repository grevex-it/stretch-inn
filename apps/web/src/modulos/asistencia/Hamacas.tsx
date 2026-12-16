// Hamacas (0028, «grilla horario × hamacas con estados»): reemplaza la planilla del centro. Las
// clases del día de la sede, por hora, cada una con sus hamacas numeradas hasta el cupo y, en cada
// una, quién viene, quién avisó que falta (su lugar queda libre para recuperar), quién recupera o
// «Libre». Flechas para pasar de día. Se ve con asistencia.ver.
import { grillaDeHamacas, type GrillaDeHamacas } from "@app/contratos";
import { useState } from "react";
import { consultar } from "../../base/api.ts";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { ElegirDia } from "./ElegirDia.tsx";
import { Cama } from "./Cama.tsx";
import estilos from "./Hamacas.module.css";

type Clase = GrillaDeHamacas["clases"][number];
type Lugar = Clase["lugares"][number];

const ESTADOS: Record<Lugar["estado"], string> = {
  viene: "Viene",
  aviso: "Avisó · libre",
  recupera: "Recupera",
};

export function Hamacas() {
  const permitido = usePermiso("asistencia.ver");
  const centro = useSesion().data?.centroActivo;
  return (
    <section className={estilos.hamacas} aria-labelledby="titulo-hamacas">
      <h1 id="titulo-hamacas" className={estilos.titulo}>
        Hamacas
      </h1>
      {!permitido || !centro ? (
        <p>No tenés acceso a Hamacas.</p>
      ) : centro.sedeActiva === "todas" ? (
        <p>Elegí una sede en la barra para ver sus hamacas.</p>
      ) : (
        <DiaDeHamacas
          key={centro.id + centro.sedeActiva}
          sede={centro.sedeActiva}
          zona={centro.zonaHoraria}
        />
      )}
    </section>
  );
}

function DiaDeHamacas({ sede, zona }: { sede: string; zona: string }) {
  const [dia, cambiarDia] = useState(() => fechaLocal(zona));
  const ruta = `/asistencia/grilla?sede=${sede}&fecha=${dia}`;
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    enabled: dia !== "",
    queryFn: (origen) => consultar(ruta, grillaDeHamacas, origen),
  });
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return (
    <>
      <div className={estilos.fecha}>
        <ElegirDia dia={dia} alCambiar={cambiarDia} />
      </div>
      {consulta.isError ? (
        <p role="alert">No pudimos traer las hamacas de este día. Probá de nuevo en un rato.</p>
      ) : consulta.data === undefined ? (
        <p aria-live="polite">Cargando…</p>
      ) : consulta.data.clases.length === 0 ? (
        <p className={estilos.vacio}>No hay clases este día.</p>
      ) : (
        <Sala key={dia} clases={consulta.data.clases} hora={hora} />
      )}
    </>
  );
}

function Sala({ clases, hora }: { clases: Clase[]; hora: Intl.DateTimeFormat }) {
  const [id, elegir] = useState<string>();
  const [ahora] = useState(() => Date.now());
  const activa =
    clases.find((c) => c.fechaId === id) ??
    clases.find((c) => !c.cancelada && Date.parse(c.terminaEn) > ahora) ??
    clases.find((c) => !c.cancelada) ??
    clases[0];
  if (!activa) return null;
  return (
    <>
      <nav className={estilos.turnos} aria-label="Clases del día">
        {clases.map((c) => (
          <button
            key={c.fechaId}
            type="button"
            title={c.nombre}
            aria-pressed={c === activa}
            onClick={() => {
              elegir(c.fechaId);
            }}
          >
            {hora.format(new Date(c.empiezaEn))}{" "}
            {c.cancelada && c !== activa && <span>Cancelada</span>}
          </button>
        ))}
      </nav>
      <FilaDeClase clase={activa} hora={hora.format(new Date(activa.empiezaEn))} />
    </>
  );
}

function FilaDeClase({ clase, hora }: { clase: Clase; hora: string }) {
  const ocupadas = clase.lugares.filter((l) => l.estado !== "aviso").length;
  const libres = Math.max(clase.cupo - ocupadas, 0);
  const vacias = Math.max(clase.cupo - clase.lugares.length, 0);
  const titulo = `${hora} · ${clase.nombre}`;
  return (
    <section className={estilos.clase} aria-label={titulo}>
      <header className={estilos.horario}>
        <strong>{hora}</strong>
        <span>{clase.nombre}</span>
        <span className={estilos.cuenta}>
          {clase.cancelada
            ? "Cancelada"
            : `${String(ocupadas)} de ${String(clase.cupo)} · ${libres === 1 ? "1 libre" : `${String(libres)} libres`}`}
        </span>
      </header>
      {!clase.cancelada && (
        <ol
          data-cupo={clase.cupo}
          className={estilos.grilla}
          aria-label={`Hamacas de las ${titulo}`}
        >
          {clase.lugares.map((lugar, i) => (
            <li
              key={lugar.alumnoId}
              className={`${estilos.hamaca} ${estilos[lugar.estado]}`}
              title={`${lugar.apellido}, ${lugar.nombre}`}
            >
              <Cama />
              <span className={estilos.numero}>{i + 1}</span>{" "}
              <span className={estilos.nombre}>
                {lugar.apellido}, {lugar.nombre}
              </span>{" "}
              <span className={estilos.estado}>{ESTADOS[lugar.estado]}</span>
            </li>
          ))}
          {Array.from({ length: vacias }, (_, i) => (
            <li key={`libre-${String(i)}`} className={`${estilos.hamaca} ${estilos.libre}`}>
              <Cama />
              <span className={estilos.numero}>{clase.lugares.length + i + 1}</span>{" "}
              <span className={estilos.nombre}>Libre</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
