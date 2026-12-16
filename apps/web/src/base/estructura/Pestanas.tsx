// Pestañas abajo en pantallas angostas, como en las apps del teléfono (Instagram, Mercado Pago):
// los accesos más usados a mano del pulgar y «Más» para el resto de las secciones. Cada acceso
// aparece solo con su permiso (es UX: la API aplica la seguridad).
import { Link } from "@tanstack/react-router";
import { useSecciones, enMas } from "./secciones.ts";
import { Icono } from "./Iconos.tsx";
import estilos from "./Pestanas.module.css";

interface Props {
  /** Si el resto de las secciones está a la vista. */
  abierto: boolean;
  idPanel: string;
  alAlternar: () => void;
  alElegir: () => void;
}

export function Pestanas({ abierto, idPanel, alAlternar, alElegir }: Props) {
  const accesos = useSecciones().filter((s) => !enMas(s));
  return (
    <nav className={estilos.pestanas} aria-label="Accesos">
      <ul className={estilos.lista}>
        {accesos.map(
          (acceso) =>
            acceso.primera && (
              <li key={acceso.primera.ruta}>
                <Link
                  to={acceso.primera.ruta}
                  className={estilos.pestana}
                  aria-current={acceso.activa ? "page" : undefined}
                  onClick={alElegir}
                >
                  <Icono nombre={acceso.icono} />
                  {acceso.texto}
                </Link>
              </li>
            ),
        )}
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
