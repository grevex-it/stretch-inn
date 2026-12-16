import { useState } from "react";
import { grillaDeHamacas, planillaDeAsistencia } from "@app/contratos";
import { consultar, type Origen } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { fechaLocal } from "../../base/controles/ListaRemota.tsx";
import { useSesion } from "../../base/sesion.ts";
import estilos from "./FichaDeAlumno.module.css";

async function marca(fecha: string, alumno: string, origen: Origen, signal: AbortSignal) {
  for (let pagina = 1; ; pagina++) {
    const ruta = `/asistencia/fechas/${fecha}?pagina=${String(pagina)}`;
    const { alumnos, recuperan } = await consultar(ruta, planillaDeAsistencia, origen, signal);
    const fila = [...alumnos.elementos, ...recuperan.elementos].find((a) => a.alumnoId === alumno);
    if (fila) return fila.estado ?? (fila.avisoId ? "Avisó ausencia" : "Sin marcar");
    if ([alumnos, recuperan].every((p) => pagina * p.porPagina >= p.total)) return "Sin registro";
  }
}

async function consultarDia(ruta: string, alumno: string, origen: Origen, signal: AbortSignal) {
  const { clases } = await consultar(ruta, grillaDeHamacas, origen, signal);
  const turnos = clases.filter((c) => c.lugares.some((l) => l.alumnoId === alumno));
  return Promise.all(
    turnos.map(async (c) => ({
      id: c.fechaId,
      nombre: c.nombre,
      hora: c.empiezaEn,
      estado: c.cancelada ? "Cancelada" : await marca(c.fechaId, alumno, origen, signal),
    })),
  );
}

export function AsistenciaDelAlumno({ alumno }: { alumno: string }) {
  const centro = useSesion().data?.centroActivo;
  const zona = centro?.zonaHoraria ?? "UTC";
  const sede = centro?.sedeActiva;
  if (!sede || sede === "todas") return <p>Elegí una sede para ver la asistencia.</p>;
  return <DelDia {...{ sede, zona, alumno }} />;
}
function DelDia({ sede, zona, alumno }: { sede: string; zona: string; alumno: string }) {
  const [dia, elegir] = useState(() => fechaLocal(zona));
  const ruta = `/asistencia/grilla?sede=${sede}&fecha=${dia}`;
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta, alumno],
    enabled: Boolean(dia),
    queryFn: (origen, ctx) => consultarDia(ruta, alumno, origen, ctx.signal),
  });

  return (
    <section className={estilos.tarjeta}>
      <label>
        Asistencia del día{" "}
        <input
          type="date"
          value={dia}
          onChange={(e) => {
            elegir(e.target.value);
          }}
        />
      </label>
      {dia && consulta.isPending && <p role="status">Consultando…</p>}
      {consulta.isError ? (
        <p role="alert">No se pudo consultar la asistencia.</p>
      ) : (
        consulta.data?.map((t) => (
          <p key={t.id}>
            {new Date(t.hora).toLocaleTimeString("es-AR", {
              timeZone: zona,
              hourCycle: "h23",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {t.nombre} · <strong>{t.estado}</strong>
          </p>
        ))
      )}
      {consulta.data?.length === 0 && <p>Sin clases registradas para este día.</p>}
    </section>
  );
}
