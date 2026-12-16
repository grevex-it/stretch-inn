import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { paginaDeOcurrencias, type Ocurrencia } from "@app/contratos";
import { fechaLocal, ListaRemota } from "../../base/controles/ListaRemota.tsx";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { useSesion, usePermiso } from "../../base/sesion.ts";
import estilos from "./Semana.module.css";

function mover(dia: string, n: number) {
  return new Date(Date.parse(dia) + n * 86400000).toISOString().slice(0, 10);
}
function fecha(dia: string) {
  return new Date(dia).toLocaleDateString("es-AR", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
export function Semana() {
  const centro = useSesion().data?.centroActivo;
  const permiso = usePermiso("agenda.ver");
  const asistencia = usePermiso("asistencia.ver");
  const hoy = fechaLocal(centro?.zonaHoraria ?? "UTC");
  const [offset, cambiar] = useState(0);
  if (!centro || !permiso) return <p>No tenés acceso a la agenda.</p>;
  const sede = centro.sedeActiva;
  if (sede === "todas") return <p>Elegí una sede para ver la semana.</p>;
  const desde = mover(hoy, offset - ((new Date(hoy).getUTCDay() + 6) % 7));
  const ruta = `/agenda/ocurrencias?sede=${sede}&desde=${desde}`;
  return (
    <section className={estilos.semana}>
      <Cabecera {...{ offset, cambiar, desde }} />
      <ListaRemota
        key={ruta}
        ruta={ruta}
        esquema={paginaDeOcurrencias}
        mostrar={(datos, alIrA) => (
          <>
            <div className={estilos.dias}>
              {Array.from({ length: 7 }, (_, i) => mover(desde, i)).map((dia) => (
                <section key={dia}>
                  <h2 data-hoy={dia === hoy}>{fecha(dia)}</h2>
                  {datos.elementos
                    .filter((c) => c.fecha === dia)
                    .map((c) => (
                      <Turno
                        key={c.id}
                        clase={c}
                        centro={centro.id}
                        zona={centro.zonaHoraria}
                        acceso={asistencia}
                      />
                    ))}
                </section>
              ))}
            </div>
            <Paginacion pagina={datos} alIrA={alIrA} />
          </>
        )}
      />
    </section>
  );
}
function Turno({
  clase,
  centro,
  zona,
  acceso,
}: {
  clase: Ocurrencia;
  centro: string;
  zona: string;
  acceso: boolean;
}) {
  const hora = new Date(clase.empiezaEn).toLocaleTimeString("es-AR", {
    timeZone: zona,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  });
  const sede = useSesion().data?.centroActivo?.sedeActiva;
  const texto = (
    <>
      <strong>{hora}</strong>
      <span>{clase.nombre}</span>
      <small>{clase.cancelada ? "Cancelada" : clase.profe}</small>
    </>
  );
  return acceso ? (
    <Link to="/asistencia" search={{ centro, sede, planilla: clase.id }}>
      {texto}
    </Link>
  ) : (
    <div>{texto}</div>
  );
}

function Cabecera({
  offset,
  cambiar,
  desde,
}: {
  offset: number;
  cambiar: (n: number) => void;
  desde: string;
}) {
  return (
    <header>
      <h1>Clases</h1>
      <button
        type="button"
        aria-label="Semana anterior"
        onClick={() => {
          cambiar(offset - 7);
        }}
      >
        ‹
      </button>
      <strong>
        {fecha(desde)} – {fecha(mover(desde, 6))}
      </strong>
      <button
        type="button"
        aria-label="Semana siguiente"
        onClick={() => {
          cambiar(offset + 7);
        }}
      >
        ›
      </button>
      {offset !== 0 && (
        <button
          type="button"
          onClick={() => {
            cambiar(0);
          }}
        >
          Esta semana
        </button>
      )}
    </header>
  );
}
