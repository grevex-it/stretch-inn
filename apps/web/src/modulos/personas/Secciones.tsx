import { usePermiso } from "../../base/sesion.ts";
import estilos from "./FichaDeAlumno.module.css";
export function Secciones({ vista, elegir }: { vista: string; elegir: (v: string) => void }) {
  const opciones = [
    "Resumen",
    usePermiso("abonos.ver") && "Abonos y pagos",
    usePermiso("asistencia.ver") && "Asistencia",
    usePermiso("personas.ver-salud") && "Salud",
    "Notas",
  ];
  return (
    <nav aria-label="Secciones de la ficha" className={estilos.secciones}>
      {opciones.map(
        (v) =>
          v && (
            <button
              key={v}
              type="button"
              aria-pressed={vista === v}
              onClick={() => {
                elegir(v);
              }}
            >
              {v}
            </button>
          ),
      )}
    </nav>
  );
}
