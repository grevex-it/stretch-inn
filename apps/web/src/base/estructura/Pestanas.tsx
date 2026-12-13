// Pestañas abajo en pantallas angostas, como en las apps del teléfono (Instagram, Mercado Pago):
// los accesos más usados a mano del pulgar y «Más» para el resto de las secciones. Cada acceso
// aparece solo con su permiso (es UX: la API aplica la seguridad).
import { Link } from "@tanstack/react-router";
import { usePermiso } from "../sesion.ts";
import { Icono, type NombreDeIcono } from "./Iconos.tsx";
import estilos from "./Pestanas.module.css";

type Ruta = "/" | "/alumnos" | "/asistencia" | "/caja";

interface Props {
  /** Si el resto de las secciones está a la vista. */
  abierto: boolean;
  idPanel: string;
  alAlternar: () => void;
  alElegir: () => void;
}

export function Pestanas({ abierto, idPanel, alAlternar, alElegir }: Props) {
  const accesos: { ruta: Ruta; texto: string; icono: NombreDeIcono; visible: boolean }[] = [
    { ruta: "/", texto: "Hoy", icono: "hoy", visible: true },
    { ruta: "/alumnos", texto: "Alumnos", icono: "alumnos", visible: usePermiso("personas.ver") },
    {
      ruta: "/asistencia",
      texto: "Asistencia",
      icono: "asistencia",
      visible: usePermiso("asistencia.ver"),
    },
    { ruta: "/caja", texto: "Caja", icono: "caja", visible: usePermiso("caja.ver") },
  ];
  return (
    <nav className={estilos.pestanas} aria-label="Accesos">
      <ul className={estilos.lista}>
        {accesos
          .filter((acceso) => acceso.visible)
          .map((acceso) => (
            <li key={acceso.ruta}>
              <Link
                to={acceso.ruta}
                className={estilos.pestana}
                activeOptions={{ exact: acceso.ruta === "/" }}
                activeProps={{ "aria-current": "page" }}
                onClick={alElegir}
              >
                <Icono nombre={acceso.icono} />
                {acceso.texto}
              </Link>
            </li>
          ))}
      </ul>
      <button
        type="button"
        className={estilos.pestana}
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={alAlternar}
      >
        <Icono nombre={abierto ? "cerrar" : "menu"} />
        Más
      </button>
    </nav>
  );
}
