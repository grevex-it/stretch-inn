// Secciones del panel, en dos grupos: Gestión y Finanzas (0028). Cada una aparece solo si tiene el
// permiso para verla (es solo UX: la API aplica la seguridad). Un grupo sin secciones no se muestra.
import { Link } from "@tanstack/react-router";
import { useId, type ReactNode } from "react";
import { usePermiso } from "../sesion.ts";
import { Icono, type NombreDeIcono } from "./Iconos.tsx";
import estilos from "./Navegacion.module.css";

type Ruta =
  | "/"
  | "/alumnos"
  | "/equipo"
  | "/agenda"
  | "/asistencia"
  | "/hamacas"
  | "/abonos"
  | "/caja"
  | "/gastos"
  | "/reportes";

interface Seccion {
  ruta: Ruta;
  texto: string;
  icono: NombreDeIcono;
  visible: boolean;
}

interface Props {
  /** Se llama al elegir una sección: el menú plegado se cierra. */
  alElegir: () => void;
}

export function Navegacion({ alElegir }: Props) {
  const centro: Seccion[] = [
    { ruta: "/", texto: "Hoy", icono: "hoy", visible: true },
    { ruta: "/alumnos", texto: "Alumnos", icono: "alumnos", visible: usePermiso("personas.ver") },
    { ruta: "/equipo", texto: "Equipo", icono: "equipo", visible: usePermiso("usuarios.ver") },
    { ruta: "/agenda", texto: "Agenda", icono: "agenda", visible: usePermiso("agenda.ver") },
    {
      ruta: "/asistencia",
      texto: "Asistencia",
      icono: "asistencia",
      visible: usePermiso("asistencia.ver"),
    },
    {
      ruta: "/hamacas",
      texto: "Hamacas",
      icono: "hamacas",
      visible: usePermiso("asistencia.ver"),
    },
  ];
  const finanzas: Seccion[] = [
    { ruta: "/abonos", texto: "Abonos", icono: "abonos", visible: usePermiso("abonos.ver") },
    { ruta: "/caja", texto: "Caja", icono: "caja", visible: usePermiso("caja.ver") },
    { ruta: "/gastos", texto: "Gastos", icono: "gastos", visible: usePermiso("gastos.ver") },
    {
      ruta: "/reportes",
      texto: "Reportes",
      icono: "reportes",
      visible: usePermiso("reportes.ver"),
    },
  ];
  return (
    <nav className={estilos.navegacion} aria-label="Secciones">
      <Grupo titulo="Gestión" secciones={centro} alElegir={alElegir} />
      <Grupo titulo="Finanzas" secciones={finanzas} alElegir={alElegir} />
    </nav>
  );
}

function Grupo({
  titulo,
  secciones,
  alElegir,
}: {
  titulo: string;
  secciones: Seccion[];
  alElegir: () => void;
}): ReactNode {
  const id = useId();
  const visibles = secciones.filter((seccion) => seccion.visible);
  if (visibles.length === 0) return null;
  return (
    <div className={estilos.grupo}>
      <span id={id} className={estilos.titulo}>
        {titulo}
      </span>
      <ul className={estilos.lista} aria-labelledby={id}>
        {visibles.map((seccion) => (
          <li key={seccion.ruta}>
            <Link
              to={seccion.ruta}
              className={estilos.enlace}
              activeOptions={{ exact: seccion.ruta === "/" }}
              activeProps={{ "aria-current": "page" }}
              onClick={alElegir}
            >
              <Icono nombre={seccion.icono} />
              {seccion.texto}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
