import { Link } from "@tanstack/react-router";
import { Icono } from "./Iconos.tsx";
import { useSecciones, enMas } from "./secciones.ts";
import estilos from "./Navegacion.module.css";

export function Navegacion({ alElegir, angosta }: { alElegir: () => void; angosta: boolean }) {
  const secciones = useSecciones().filter((s) => !angosta || enMas(s));
  if (!secciones.length) return null;
  return (
    <nav className={estilos.navegacion} aria-label="Secciones">
      <ul className={estilos.lista} aria-label="Secciones del centro">
        {secciones.map(
          ({ primera, texto, icono, activa }) =>
            primera && (
              <li key={texto} className={icono === "ajustes" ? estilos.ajustes : undefined}>
                <Link
                  to={primera.ruta}
                  className={estilos.enlace}
                  aria-current={activa ? "page" : undefined}
                  onClick={alElegir}
                >
                  <Icono nombre={icono} />
                  {texto}
                </Link>
              </li>
            ),
        )}
      </ul>
    </nav>
  );
}

export function Vistas() {
  const grupo = useSecciones().find((s) => s.activa);
  if (!grupo || grupo.opciones.length < 2) return null;
  return (
    <nav aria-label={grupo.texto} className={estilos.vistas}>
      {grupo.opciones.map((v) => (
        <Link key={v.ruta} to={v.ruta} activeProps={{ "aria-current": "page" }}>
          {v.texto}
        </Link>
      ))}
    </nav>
  );
}
