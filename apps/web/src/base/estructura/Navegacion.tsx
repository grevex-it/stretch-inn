// Secciones del panel. Cada una aparece solo si tiene el permiso para verla (es solo UX: la API
// aplica la seguridad).
import { Link } from "@tanstack/react-router";
import { usePermiso } from "../sesion.ts";
import estilos from "./Navegacion.module.css";

export function Navegacion() {
  const veAlumnos = usePermiso("personas.ver");
  const veEquipo = usePermiso("usuarios.ver");
  const veAgenda = usePermiso("agenda.ver");
  const veAsistencia = usePermiso("asistencia.ver");
  const veAbonos = usePermiso("abonos.ver");
  const enlace = { className: estilos.enlace, activeProps: { "aria-current": "page" as const } };
  return (
    <nav className={estilos.navegacion} aria-label="Secciones">
      <Link to="/" activeOptions={{ exact: true }} {...enlace}>
        Inicio
      </Link>
      {veAlumnos && (
        <Link to="/alumnos" {...enlace}>
          Alumnos
        </Link>
      )}
      {veEquipo && (
        <Link to="/equipo" {...enlace}>
          Equipo
        </Link>
      )}
      {veAgenda && (
        <Link to="/agenda" {...enlace}>
          Agenda
        </Link>
      )}
      {veAsistencia && (
        <Link to="/asistencia" {...enlace}>
          Asistencia
        </Link>
      )}
      {veAbonos && (
        <Link to="/abonos" {...enlace}>
          Abonos
        </Link>
      )}
      <EnlacesFinancieros />
    </nav>
  );
}

function EnlacesFinancieros() {
  const veCaja = usePermiso("caja.ver");
  const veReportes = usePermiso("reportes.ver");
  const enlace = { className: estilos.enlace, activeProps: { "aria-current": "page" as const } };
  return (
    <>
      {veCaja && (
        <Link to="/caja" {...enlace}>
          Caja
        </Link>
      )}
      <EnlaceDeGastos />
      {veReportes && (
        <Link to="/reportes" {...enlace}>
          Reportes
        </Link>
      )}
    </>
  );
}

function EnlaceDeGastos() {
  const permitido = usePermiso("gastos.ver");
  if (!permitido) return null;
  return (
    <Link to="/gastos" className={estilos.enlace} activeProps={{ "aria-current": "page" }}>
      Gastos
    </Link>
  );
}
