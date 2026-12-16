import { Semana } from "../modulos/agenda/Semana.tsx";
import { Sedes } from "./estructura/Sedes.tsx";
import { Reportes } from "../modulos/reportes/Reportes.tsx";
// Ruteo del panel con TanStack Router. Cada módulo suma sus rutas como hijas de la raíz.
import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from "@tanstack/react-router";
import { z } from "zod";
import { Agenda } from "../modulos/agenda/Agenda.tsx";
import { Asistencia } from "../modulos/asistencia/Asistencia.tsx";
import { Hamacas } from "../modulos/asistencia/Hamacas.tsx";
import { Abonos } from "../modulos/abonos/Abonos.tsx";
import { Caja } from "../modulos/caja/Caja.tsx";
import { Gastos } from "../modulos/gastos/Gastos.tsx";
import { Equipo } from "../modulos/identidad/Equipo.tsx";
import { Roles } from "../modulos/identidad/Roles.tsx";
import { Alumnos } from "../modulos/personas/Alumnos.tsx";
import { Estructura } from "./estructura/Estructura.tsx";
import { Inicio } from "./estructura/Inicio.tsx";

const raiz = createRootRoute({ component: Estructura });
const inicio = createRoute({ getParentRoute: () => raiz, path: "/", component: Inicio });
const equipo = createRoute({ getParentRoute: () => raiz, path: "/equipo", component: Equipo });
const roles = createRoute({ getParentRoute: () => raiz, path: "/equipo/roles", component: Roles });
const alumnos = createRoute({ getParentRoute: () => raiz, path: "/alumnos", component: Alumnos });

const semana = createRoute({ getParentRoute: () => raiz, path: "/semana", component: Semana });
const sede = createRoute({ getParentRoute: () => raiz, path: "/sede", component: Sedes });
const planes = createRoute({
  getParentRoute: () => raiz,
  path: "/planes",
  component: () => <Abonos planes />,
});
const agenda = createRoute({ getParentRoute: () => raiz, path: "/agenda", component: Agenda });
const destinoDePlanilla = z.object({
  planilla: z.uuid().optional().catch(undefined),
  centro: z.uuid().optional().catch(undefined),
  sede: z.uuid().optional().catch(undefined),
});
const asistencia = createRoute({
  getParentRoute: () => raiz,
  path: "/asistencia",
  validateSearch: (busqueda) => destinoDePlanilla.parse(busqueda),
  component: Asistencia,
});
const hamacas = createRoute({ getParentRoute: () => raiz, path: "/hamacas", component: Hamacas });
const abonos = createRoute({ getParentRoute: () => raiz, path: "/abonos", component: Abonos });
const reportes = createRoute({
  getParentRoute: () => raiz,
  path: "/reportes",
  component: Reportes,
});
const caja = createRoute({ getParentRoute: () => raiz, path: "/caja", component: Caja });
const gastos = createRoute({ getParentRoute: () => raiz, path: "/gastos", component: Gastos });

/** El historial se pasa en los tests (en memoria); en el navegador, el del navegador. */
export function crearRouter(historial?: RouterHistory) {
  return createRouter({
    routeTree: raiz.addChildren([
      inicio,
      alumnos,
      equipo,
      roles,
      agenda,
      semana,
      sede,
      planes,
      asistencia,
      hamacas,
      abonos,
      caja,
      gastos,
      reportes,
    ]),
    ...(historial === undefined ? {} : { history: historial }),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof crearRouter>;
  }
}
