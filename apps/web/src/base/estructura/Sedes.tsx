import { usePermiso, useSesion } from "../sesion.ts";
import { Ajustes } from "../../modulos/agenda/index.ts";
import { ReglasDeLaSede } from "../../modulos/asistencia/index.ts";
import estilos from "./Sedes.module.css";
export function Sedes() {
  const centro = useSesion().data?.centroActivo;
  const gestionar = usePermiso("agenda.gestionar");
  const reglas = usePermiso("asistencia.configurar");
  if (!centro || (!gestionar && !reglas))
    return <p>No tenés acceso a la configuración de sedes.</p>;
  const sede = centro.sedes.find((s) => s.id === centro.sedeActiva);
  return (
    <section className={estilos.sedes}>
      <h1>Configuración de sedes</h1>
      {!sede ? (
        <p>Elegí una sede arriba para ajustar sus opciones.</p>
      ) : (
        <div key={sede.id} className={estilos.opciones}>
          <h2>{sede.nombre}</h2>
          {gestionar && <Ajustes sede={sede.id} zona={centro.zonaHoraria} />}
          {reglas && <ReglasDeLaSede sede={sede.id} />}
        </div>
      )}
    </section>
  );
}
