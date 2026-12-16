import { useRouterState } from "@tanstack/react-router";
import { usePermiso } from "../sesion.ts";
import type { NombreDeIcono } from "./Iconos.tsx";

type Ruta =
  | "/"
  | "/alumnos"
  | "/asistencia"
  | "/agenda"
  | "/semana"
  | "/hamacas"
  | "/caja"
  | "/abonos"
  | "/gastos"
  | "/reportes"
  | "/equipo"
  | "/planes"
  | "/sede";
type Vista = { ruta: Ruta; texto: string; visible: boolean };
function grupo(texto: string, icono: NombreDeIcono, vistas: Vista[], actual: string) {
  const opciones = vistas.filter((v) => v.visible);
  const activa = vistas.some((v) => v.ruta === actual);
  return { texto, icono, opciones, activa, primera: opciones[0] };
}

export function useSecciones() {
  const ruta = useRouterState({ select: (s) => s.location.pathname });
  const actual = ruta === "/equipo/roles" ? "/equipo" : ruta;
  const agenda = usePermiso("agenda.ver");
  const asistencia = usePermiso("asistencia.ver");
  const abonos = usePermiso("abonos.ver");
  const gestionar = usePermiso("agenda.gestionar");
  const reglas = usePermiso("asistencia.configurar");
  return [
    grupo("Hoy", "hoy", [{ ruta: "/", texto: "Hoy", visible: true }], actual),
    clasesDelCentro(agenda, asistencia, actual),
    grupo(
      "Alumnos",
      "alumnos",
      [{ ruta: "/alumnos", texto: "Alumnos", visible: usePermiso("personas.ver") }],
      actual,
    ),
    grupo(
      "Finanzas",
      "caja",
      [
        { ruta: "/abonos", texto: "Cobros", visible: abonos },
        { ruta: "/caja", texto: "Caja", visible: usePermiso("caja.ver") },
        { ruta: "/gastos", texto: "Gastos", visible: usePermiso("gastos.ver") },
      ],
      actual,
    ),
    grupo(
      "Reportes",
      "reportes",
      [{ ruta: "/reportes", texto: "Reportes", visible: usePermiso("reportes.ver") }],
      actual,
    ),
    grupo(
      "Configuración",
      "ajustes",
      [
        { ruta: "/equipo", texto: "Equipo", visible: usePermiso("usuarios.ver") },
        { ruta: "/sede", texto: "Sedes", visible: gestionar || reglas },
        { ruta: "/planes", texto: "Planes y precios", visible: abonos },
      ],
      actual,
    ),
  ].filter((s) => s.primera);
}

function clasesDelCentro(agenda: boolean, asistencia: boolean, actual: string) {
  const seccion = grupo(
    "Clases",
    "agenda",
    [
      { ruta: "/asistencia", texto: "Día", visible: asistencia && agenda },
      { ruta: "/semana", texto: "Semana", visible: agenda },
      { ruta: "/agenda", texto: "Horarios fijos", visible: agenda },
      {
        ruta: "/hamacas",
        texto: "Sala",
        visible: asistencia && (!agenda || actual === "/hamacas"),
      },
    ],
    actual,
  );
  return {
    ...seccion,
    primera:
      agenda && !asistencia ? seccion.opciones.find((v) => v.ruta === "/agenda") : seccion.primera,
  };
}

export function enMas({ icono }: { icono: NombreDeIcono }) {
  return icono === "reportes" || icono === "ajustes";
}
